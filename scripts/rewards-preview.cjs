// Local demonstration only. Use an in-memory SQL server and block Shopify mutations.
const { PGlite } = require("@electric-sql/pglite");
const { PGLiteSocketServer } = require("@electric-sql/pglite-socket");
const { spawn } = require("node:child_process");
const { randomBytes, scryptSync } = require("node:crypto");
const { join } = require("node:path");

(async () => {
  const port = Number(process.env.REWARDS_PREVIEW_PORT || 3101);
  const db = await PGlite.create();
  const server = new PGLiteSocketServer({ db, host: "127.0.0.1", port: port + 1, maxConnections: 12 });
  await server.start();
  const salt = randomBytes(16);
  const demoPassword = process.env.REWARDS_PREVIEW_PIN || "314159";
  const env = {
    ...process.env,
    VERCEL: "", VERCEL_ENV: "", REWARDS_LOCAL_DEMO: "true",
    REWARDS_DB_ENV: "local", REWARDS_DB_SHOP: "rewards-preview-fixture.myshopify.com",
    REWARDS_MIGRATION_URL: "", REWARDS_DATA_KEY: randomBytes(32).toString("hex"),
    REWARDS_ADMIN_PASSWORD_HASH: `scrypt$${salt.toString("hex")}$${scryptSync(demoPassword,salt,64).toString("hex")}`,
    NEXT_PUBLIC_SITE_URL: `http://127.0.0.1:${port}`,
    REWARDS_SITE_URL: `http://127.0.0.1:${port}`,
    REWARDS_DATABASE_URL: `postgresql://fixture@127.0.0.1:${port + 1}/postgres?sslmode=disable`,
    REWARDS_ENABLED: "false", REWARDS_DEMO: "true", REWARDS_ADMIN: "true",
    POPORAMA_ACCESS_PIN: randomBytes(22).toString("hex"),
    POPORAMA_SESSION_SECRET: randomBytes(32).toString("hex"),
    SHOPIFY_STORE_DOMAIN: "rewards-preview-fixture.myshopify.com", SHOPIFY_SHOP: "rewards-preview-fixture",
    SHOPIFY_STOREFRONT_TOKEN: "fixture", SHOPIFY_ADMIN_ACCESS_TOKEN: "fixture",
    RESEND_API_KEY: "re_fixture_no_delivery",
    REWARDS_PREVIEW_FIXTURE: "1",
  };
  const run = script => new Promise(resolve => {
    spawn(process.execPath, [script], { env, stdio: "inherit" }).once("exit", resolve);
  });
  const migration = await run("scripts/rewards-migrate.cjs") || await run("scripts/rewards-db-check.cjs");
  if (migration !== 0) {
    await server.stop();
    await db.close();
    process.exitCode = 1;
    return;
  }
  const command = process.argv.includes("--start") ? "start" : "dev";
  const next = spawn(process.execPath, ["--require", join(__dirname, "../tests/helpers/rewards-preview-fixture.cjs"), require.resolve("next/dist/bin/next"),
    command,"--hostname","127.0.0.1","--port",String(port)], { env, stdio:"inherit" });
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => next.kill(signal));
  next.once("exit", async code => {
    await server.stop();
    await db.close();
    process.exitCode = code || 0;
  });
})().catch(() => { console.error("Avvio preview Rewards non riuscito."); process.exitCode = 1; });
