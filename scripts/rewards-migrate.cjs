const { readFileSync, readdirSync } = require("node:fs");
const { resolve } = require("node:path");
const { createHash } = require("node:crypto");
const { Client } = require("pg");

async function migrate() {
  if (!process.env.REWARDS_DATABASE_URL) throw new Error("REWARDS_DATABASE_URL mancante");
  const client = new Client({ connectionString: process.env.REWARDS_DATABASE_URL });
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
    await client.query("COMMIT");
  } finally {
    await client.end();
  }
}

migrate().catch(error => {
  console.error("Migrazione Rewards non riuscita", error.code || error.message);
  process.exitCode = 1;
});
