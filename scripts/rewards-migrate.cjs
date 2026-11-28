const { readFileSync, readdirSync } = require("node:fs");
const { resolve } = require("node:path");
const { createHash } = require("node:crypto");
const { Client } = require("pg");

async function migrate() {
  const environment = process.env.REWARDS_DB_ENV;
  if (!["local","preview","production"].includes(environment)) throw new Error("Impostare REWARDS_DB_ENV a local, preview o production");
  const connectionString = process.env.REWARDS_MIGRATION_URL || (environment === "preview" ? process.env.REWARDS_PREVIEW_DATABASE_URL : process.env.REWARDS_DATABASE_URL);
  if (!connectionString) throw new Error("URL PostgreSQL mancante");
  const shop = process.env.REWARDS_DB_SHOP || null;
  if (shop && !/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(shop)) throw new Error("Dominio Shopify non valido");
  if (environment === "production" && !shop) throw new Error("Il database production richiede REWARDS_DB_SHOP");
  if (environment === "preview" && shop === "kilomystery.myshopify.com") throw new Error("La preview richiede uno shop dedicato");
  if (environment !== "local" && !["verify-full","verify-ca"].includes(new URL(connectionString).searchParams.get("sslmode"))) {
    throw new Error("La connessione remota richiede sslmode=verify-full o verify-ca");
  }
  if (process.env.REWARDS_SANDBOX_RUN === "true" &&
      (environment !== "preview" || process.env.REWARDS_ENABLED !== "false" || !shop ||
       shop !== process.env.REWARDS_PREVIEW_SHOP_DOMAIN || new URL(connectionString).pathname !== "/rewards_shopify_sandbox")) {
    throw new Error("La preview sandbox richiede il database dedicato e il relativo dev store");
  }
  const client = new Client({ connectionString, connectionTimeoutMillis:8000 });
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(73605291)");
    await client.query("CREATE TABLE IF NOT EXISTS rewards_migrations (filename text PRIMARY KEY, hash text NOT NULL)");
    const dir = resolve(__dirname, "../db/rewards");
    for (const filename of readdirSync(dir).filter(name => name.endsWith(".sql")).sort()) {
      const body = readFileSync(resolve(dir, filename), "utf8");
      const hash = createHash("sha256").update(body).digest("hex");
      const { rows } = await client.query("SELECT hash FROM rewards_migrations WHERE filename=$1", [filename]);
      if (rows[0]?.hash === hash) continue;
      if (rows.length) throw new Error("Migrazione già applicata con contenuto diverso");
      await client.query(body);
      await client.query("INSERT INTO rewards_migrations VALUES ($1,$2)", [filename, hash]);
      console.log(filename);
    }
    await client.query("INSERT INTO rewards_environment (environment,shop) VALUES ($1,$2) ON CONFLICT DO NOTHING", [environment,shop]);
    const { rows: [identity] } = await client.query("SELECT environment,shop FROM rewards_environment WHERE singleton");
    if (identity.environment !== environment || identity.shop !== shop) throw new Error("Il database appartiene a un altro ambiente o negozio");
    await client.query("COMMIT");
  } finally {
    await client.end();
  }
}

migrate().catch(error => {
  console.error("Migrazione Rewards non riuscita", error.code || (/^(Impostare|URL|Dominio|Il database|La preview|La connessione|Migrazione)/.test(error.message) ? error.message : error.name));
  process.exitCode = 1;
});
