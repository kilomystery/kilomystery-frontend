import { Pool, type PoolClient, type QueryResultRow } from "pg";
import { flag, rewardsEnvironment, sandboxRun } from "./environment";
export { flag, isDemo, isLive } from "./environment";

const environment = rewardsEnvironment();
let pool: Pool | undefined;

function getPool() {
  const url = environment === "preview" ? process.env.REWARDS_PREVIEW_DATABASE_URL : process.env.REWARDS_DATABASE_URL;
  if (!url) throw new Error("Rewards database configuration missing");
  if (environment === "preview" && flag("SANDBOX_RUN") && !sandboxRun()) throw new Error("Rewards sandbox isolation missing");
  if (environment !== "local" && !["verify-full","verify-ca"].includes(new URL(url).searchParams.get("sslmode") ?? "")) {
    throw new Error("Rewards remote PostgreSQL requires TLS certificate verification");
  }
  if (!pool) {
    pool = new Pool({
      connectionString: url, max: 4, connectionTimeoutMillis: 4000, query_timeout: 10000,
    });
    pool.on("error", () => console.error("[Rewards] Connessione PostgreSQL inattiva interrotta."));
  }
  return pool;
}

async function verifyIdentity(client: PoolClient) {
  const result = await client.query<{ environment: string; shop: string | null }>("SELECT environment,shop FROM rewards_environment WHERE singleton");
  const expected = environment === "preview" && flag("DEMO") ? null : process.env.SHOPIFY_STORE_DOMAIN ?? null;
  if (result.rows[0]?.environment !== environment || result.rows[0].shop !== expected) {
    throw new Error("Rewards database environment mismatch");
  }
}

export function database() {
  const connection = getPool();
  return {
    async query<T extends QueryResultRow = QueryResultRow>(sql: string, values?: unknown[]) {
      const client = await connection.connect();
      try {
        await verifyIdentity(client);
        return await client.query<T>(sql, values);
      } finally { client.release(); }
    },
    end: () => connection.end(),
  };
}

export async function transaction<T>(work: (client: PoolClient) => Promise<T>, options?: { readOnlySnapshot: boolean }) {
  const client = await getPool().connect();
  try {
    await client.query(options?.readOnlySnapshot ? "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY" : "BEGIN");
    await verifyIdentity(client);
    await client.query("SET LOCAL statement_timeout = '9s'");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally { client.release(); }
}

export const noStore = { "Cache-Control": "private, no-store" };
export function site() {
  const configured = process.env.REWARDS_SITE_URL;
  if (environment === "preview") {
    const origin = new URL(configured || "about:blank");
    if (origin.protocol !== "https:" || !origin.hostname.endsWith(".vercel.app") || origin.username || origin.password ||
        origin.pathname !== "/" || origin.search || origin.hash || origin.port) throw new Error("Rewards preview needs its own Vercel origin");
    return origin.origin;
  }
  return (configured || "https://www.kilomystery.com").replace(/\/$/, "");
}
