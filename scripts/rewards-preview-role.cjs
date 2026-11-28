const { Client, escapeLiteral } = require("pg");

const sandbox = process.env.REWARDS_SANDBOX_RUN === "true";
const role = sandbox ? "rewards_sandbox_runtime" : "rewards_preview_runtime";
const databaseName = sandbox ? "rewards_shopify_sandbox" : "rewards_preview";
const expectedShop = sandbox ? process.env.REWARDS_DB_SHOP : null;
const grants = {
  SELECT: [
    "admin_sessions", "assets", "audit", "campaigns", "customer_sessions", "environment",
    "events", "magic", "migrations", "movements", "orders", "outbox", "rate",
    "results", "snapshots", "sync", "tickets", "test_email",
  ],
  INSERT: [
    "admin_sessions", "assets", "audit", "campaigns", "customer_sessions", "events",
    "magic", "movements", "orders", "outbox", "rate", "results", "snapshots", "tickets", "test_email",
  ],
  UPDATE: ["campaigns", "events", "orders", "outbox", "rate", "results", "sync", "tickets", "test_email"],
  DELETE: ["admin_sessions", "customer_sessions", "magic", "rate"],
};

async function provision() {
  if (process.env.REWARDS_DB_ENV !== "preview" || (sandbox ?
      process.env.REWARDS_ENABLED !== "false" || !/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(expectedShop || "") ||
      expectedShop === "kilomystery.myshopify.com" || expectedShop !== process.env.REWARDS_PREVIEW_SHOP_DOMAIN :
      process.env.REWARDS_DB_SHOP)) {
    throw new Error("preview_environment_required");
  }
  const connectionString = process.env.REWARDS_MIGRATION_URL;
  const url = new URL(connectionString);
  const local = ["127.0.0.1", "localhost"].includes(url.hostname);
  if (url.pathname !== "/" + databaseName || url.hostname.includes("-pooler.") ||
      (!local && url.searchParams.get("sslmode") !== "verify-full")) {
    throw new Error("direct_preview_connection_required");
  }
  const password = process.env.REWARDS_RUNTIME_PASSWORD;
  const client = new Client({ connectionString, connectionTimeoutMillis: 8000 });
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(73605291)");
    const { rows: [identity] } = await client.query(
      "SELECT environment, shop FROM public.rewards_environment WHERE singleton",
    );
    if (identity?.environment !== "preview" || identity.shop !== expectedShop) {
      throw new Error("unlinked_preview_database_required");
    }

    const { rowCount } = await client.query("SELECT 1 FROM pg_roles WHERE rolname=$1", [role]);
    if (!rowCount) {
      if (!/^[a-f0-9]{64}$/.test(password || "")) throw new Error("runtime_password_required");
      await client.query(`CREATE ROLE ${role} LOGIN PASSWORD ${escapeLiteral(password)}`);
    }
    const { rows: [privileges] } = await client.query(`
      SELECT rolcanlogin AND NOT (rolsuper OR rolcreatedb OR rolcreaterole OR rolreplication OR rolbypassrls)
        AND NOT EXISTS (SELECT 1 FROM pg_auth_members WHERE member=r.oid)
        AND NOT EXISTS (SELECT 1 FROM pg_database WHERE datname=current_database() AND datdba=r.oid)
        AS restricted
      FROM pg_roles r WHERE rolname=$1
    `, [role]);
    if (!privileges.restricted) throw new Error("unexpected_runtime_role_privileges");

    await client.query("REVOKE CREATE ON SCHEMA public FROM PUBLIC");
    await client.query(`GRANT CONNECT ON DATABASE ${databaseName} TO ${role}`);
    await client.query(`GRANT USAGE ON SCHEMA public TO ${role}`);
    await client.query(`GRANT USAGE ON SEQUENCE public.rewards_movements_id_seq, public.rewards_audit_id_seq TO ${role}`);
    for (const [privilege, tables] of Object.entries(grants)) {
      await client.query(`GRANT ${privilege} ON ${tables.map(table => `public.rewards_${table}`).join(", ")} TO ${role}`);
    }
    const { rows: [schema] } = await client.query(`
      SELECT has_schema_privilege($1, 'public', 'CREATE') OR
        has_database_privilege($1, current_database(), 'CREATE') AS can_create
    `, [role]);
    if (schema.can_create) throw new Error("unexpected_runtime_create_privileges");

    const checks = grants.SELECT.flatMap(table =>
      ["SELECT", "INSERT", "UPDATE", "DELETE", "TRUNCATE", "REFERENCES", "TRIGGER"].map(privilege => ({
        table: `public.rewards_${table}`, privilege, allowed: grants[privilege]?.includes(table) ?? false,
      })),
    );
    const { rowCount: mismatches } = await client.query(`
      SELECT 1 FROM jsonb_to_recordset($2::jsonb) AS checks("table" text, privilege text, allowed boolean)
      WHERE has_table_privilege($1, checks."table", checks.privilege) <> checks.allowed OR
        has_table_privilege($1, checks."table", checks.privilege || ' WITH GRANT OPTION')
    `, [role, JSON.stringify(checks)]);
    if (mismatches) throw new Error("unexpected_runtime_table_privileges");
    await client.query("COMMIT");
    console.log("Ruolo runtime Rewards verificato");
  } finally {
    await client.end();
  }
}

provision().catch(error => {
  const code = /^[a-z_]+$/.test(error.message) ? error.message : error.code || error.name;
  console.error("Configurazione ruolo runtime Rewards non riuscita", code);
  process.exitCode = 1;
});
