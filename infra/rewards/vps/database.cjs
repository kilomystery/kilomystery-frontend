const { readFileSync, readdirSync } = require("node:fs");
const { createHash } = require("node:crypto");
const { isDeepStrictEqual } = require("node:util");
const { resolve } = require("node:path");
const { spawnSync } = require("node:child_process");
const { Client } = require("pg");

const root = resolve(__dirname, "../../..");
const targetDb = "rewards_vps";

function environment() {
  if (process.env.REWARDS_ENABLED !== "false") throw new Error("disabled_required");
  const password = readFileSync("/run/secrets/postgres_password", "utf8").trim();
  if (!/^[0-9a-f]{64}$/.test(password)) throw new Error("unexpected_local_secret");
  const url = `postgresql://postgres:${password}@db:5432/${targetDb}?sslmode=disable`;
  return { ...process.env, REWARDS_DB_ENV: "local", REWARDS_DB_SHOP: "", REWARDS_SANDBOX_RUN: "false",
    REWARDS_MIGRATION_URL: url, REWARDS_DATABASE_URL: url };
}

function run(script, env) {
  const result = spawnSync(process.execPath, [resolve(root, "scripts", script)], { env, stdio: "inherit" });
  if (result.status !== 0) throw new Error("database_integrity_check_failed");
}

async function draft(client, environment, lock = "") {
  const { rows: [identity] } = await client.query("SELECT environment,shop FROM public.rewards_environment WHERE singleton");
  if (identity?.environment !== environment || identity.shop !== null) throw new Error("database_identity_mismatch");
  const { rows } = await client.query(`SELECT edition, config, grams, state, authorized_at, frozen_at
    FROM public.rewards_campaigns ${lock}`);
  if (rows.length !== 1 || rows[0].edition !== 1 || rows[0].grams !== 0 || rows[0].state !== "draft" ||
      rows[0].authorized_at !== null || rows[0].frozen_at !== null) throw new Error("empty_edition_001_required");
  const { rows: [data] } = await client.query(`SELECT EXISTS(SELECT FROM public.rewards_orders
    UNION ALL SELECT FROM public.rewards_tickets UNION ALL SELECT FROM public.rewards_events
    UNION ALL SELECT FROM public.rewards_results UNION ALL SELECT FROM public.rewards_snapshots
    UNION ALL SELECT FROM public.rewards_movements UNION ALL SELECT FROM public.rewards_outbox) AS historical_data`);
  if (data.historical_data) throw new Error("participation_data_detected");
  return rows[0].config;
}

async function verifySourceSchema(client) {
  const directory = resolve(root, "db/rewards");
  const { rows } = await client.query("SELECT filename,hash FROM public.rewards_migrations");
  const expected = new Map(readdirSync(directory).filter(name => name.endsWith(".sql"))
    .map(name => [name, createHash("sha256").update(readFileSync(resolve(directory, name))).digest("hex")]));
  if (rows.length !== expected.size || rows.some(row => expected.get(row.filename) !== row.hash)) {
    throw new Error("source_migration_mismatch");
  }
}

async function importDraft(env) {
  const uri = new URL(readFileSync(0, "utf8").trim());
  if (uri.protocol !== "postgresql:" || !uri.hostname.endsWith(".neon.tech") ||
      uri.hostname.includes("-pooler.") || uri.pathname !== "/rewards_preview" ||
      uri.searchParams.get("sslmode") !== "verify-full" ||
      [...uri.searchParams.keys()].some(key => !["sslmode", "channel_binding"].includes(key))) {
    throw new Error("direct_neon_preview_tls_required");
  }
  const source = new Client({ connectionString: uri.href, connectionTimeoutMillis: 8000, query_timeout: 12000 });
  const destination = new Client({ connectionString: env.REWARDS_DATABASE_URL, connectionTimeoutMillis: 8000, query_timeout: 12000 });
  try {
    await source.connect();
    await source.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    await verifySourceSchema(source);
    const config = await draft(source, "preview");
    await source.query("ROLLBACK");
    if (JSON.stringify(config).includes("/api/rewards/assets/")) throw new Error("attachment_review_required");

    // Only the draft configuration crosses environments. Keep the target identity and scheduler isolated.
    await destination.connect();
    await destination.query("BEGIN");
    await destination.query("LOCK TABLE public.rewards_campaigns IN SHARE ROW EXCLUSIVE MODE");
    const current = await draft(destination, "local", "FOR UPDATE");
    const seed = readFileSync(resolve(root, "db/rewards/002_edition_001.sql"), "utf8");
    const seededConfig = JSON.parse(seed.slice(seed.indexOf("'{") + 1, seed.lastIndexOf("}'") + 1));
    if (isDeepStrictEqual(current, config)) {
      await destination.query("COMMIT");
      console.log("Bozza già presente con la stessa configurazione.");
      return;
    }
    if (!isDeepStrictEqual(current, seededConfig)) throw new Error("destination_draft_already_configured");
    const configSha256 = createHash("sha256").update(JSON.stringify(config)).digest("hex");
    await destination.query(`WITH changed AS (
      UPDATE public.rewards_campaigns SET config=$1, updated_at=now() WHERE edition=1 RETURNING id
    )
    INSERT INTO public.rewards_audit (campaign_id, action, actor, detail)
    SELECT id, 'draft_import', 'vps-maintenance', $2 FROM changed`, [config, {
      source: "isolated-neon-preview", configSha256,
    }]);
    await destination.query("COMMIT");
    console.log("Configurazione della bozza importata. Dati partecipanti e credenziali esclusi.");
  } finally {
    await Promise.allSettled([source.end(), destination.end()]);
  }
}

(async () => {
  const env = environment();
  switch (process.argv[2]) {
    case "initialize":
      run("rewards-migrate.cjs", env);
      break;
    case "import-preview-draft":
      run("rewards-db-check.cjs", env);
      await importDraft(env);
      break;
    case "check":
      break;
    default:
      throw new Error("unsupported_database_operation");
  }
  run("rewards-db-check.cjs", env);
})().catch(error => {
  const reason = /^[a-z_]+$/.test(error.message) ? error.message : error.code || "database_operation_failed";
  console.error("Operazione PostgreSQL non riuscita", reason);
  process.exitCode = 1;
});
