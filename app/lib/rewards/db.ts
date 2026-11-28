import { Pool, type PoolClient } from "pg";

let pool: Pool | undefined;
export function database() {
  if (!process.env.REWARDS_DATABASE_URL) throw new Error("Rewards database configuration missing");
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.REWARDS_DATABASE_URL,
      max: 4, connectionTimeoutMillis: 4000, statement_timeout: 10000,
      idle_in_transaction_session_timeout: 20000,
    });
    pool.on("error", () => console.error("[Rewards] Connessione PostgreSQL inattiva interrotta."));
  }
  return pool;
}

export async function transaction<T>(work: (client: PoolClient) => Promise<T>) {
  const client = await database().connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export const flag = (name: string) => process.env[`REWARDS_${name}`] === "true";
export const isDemo = () => flag("DEMO") && process.env.VERCEL_ENV !== "production";
export const isLive = () => flag("ENABLED") && !flag("DEMO") &&
  (process.env.VERCEL_ENV === "production" || flag("SHOPIFY_NONPRODUCTION"));

export const noStore = { "Cache-Control": "private, no-store" };

export const site = () => (process.env.REWARDS_SITE_URL || "https://www.kilomystery.com").replace(/\/$/, "");
