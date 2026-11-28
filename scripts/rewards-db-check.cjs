const { readFileSync, readdirSync } = require("node:fs");
const { join } = require("node:path");
const { createHash } = require("node:crypto");
const { Client } = require("pg");

async function check() {
  const expected = process.env.REWARDS_DB_ENV;
  const url = expected === "preview" ? process.env.REWARDS_PREVIEW_DATABASE_URL : process.env.REWARDS_DATABASE_URL;
  if (!["preview","production","local"].includes(expected) || !url) throw new Error("configuration");
  if (expected !== "local" && !["verify-full","verify-ca"].includes(new URL(url).searchParams.get("sslmode"))) throw new Error("tls");
  const start = Date.now();
  const client = new Client({connectionString:url,connectionTimeoutMillis:8000,query_timeout:10000});
  await client.connect();
  try {
    const time = Date.now() - start;
    await client.query("BEGIN READ ONLY");
    const { rows:[identity] } = await client.query("SELECT environment,shop FROM rewards_environment WHERE singleton");
    if (identity?.environment !== expected || identity.shop !== (process.env.REWARDS_DB_SHOP || null)) throw new Error("identity");
    const names = await client.query("SELECT filename,hash FROM rewards_migrations");
    const known = new Map(names.rows.map(row => [row.filename,row.hash]));
    const root = join(__dirname,"../db/rewards");
    const files = readdirSync(root).filter(file => file.endsWith(".sql"));
    for (const file of files) {
      if (known.get(file) !== createHash("sha256").update(readFileSync(join(root,file))).digest("hex")) throw new Error("migration");
    }
    const { rows:[integrity] } = await client.query(`SELECT
      (SELECT count(*)::int FROM rewards_campaigns c WHERE c.grams<>(SELECT coalesce(sum(o.grams),0)
        FROM rewards_orders o WHERE o.campaign_id=c.id) OR c.grams<>(SELECT coalesce(sum(m.grams_delta),0)
        FROM rewards_movements m WHERE m.campaign_id=c.id)) AS discrepancies,
      (SELECT count(*)::int FROM rewards_campaigns WHERE edition=1 AND state='draft' AND grams=0) AS first_draft`);
    console.log(JSON.stringify({environment:expected,connectionMs:time,migrations:files.length,
      ledgerDiscrepancies:integrity.discrepancies,firstEditionDraft:integrity.first_draft===1}));
    if (integrity.discrepancies) process.exitCode=1;
    await client.query("ROLLBACK");
  } finally { await client.end(); }
}

check().catch(error => {
  console.error("Controllo PostgreSQL non riuscito",error.code || (["configuration","tls","identity","migration"].includes(error.message) ? error.message : error.name));
  process.exitCode=1;
});
