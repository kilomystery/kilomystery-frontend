import { scrypt, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { digest, lookupKey, randomToken } from "./crypto";
import { database, flag, noStore, transaction } from "./db";
import { localDemo } from "./environment";

export const adminCookie = "km_rewards_admin";
export const adminTtlSeconds = 8 * 3600;
const tokenFormat = /^[a-zA-Z0-9_-]{32}$/;
const hashFormat = /^scrypt\$([a-f0-9]{32})\$([a-f0-9]{128})$/;

async function passwordMatches(password: string, hash: string) {
  const parsed = hashFormat.exec(hash);
  if (!parsed) return false;
  const [, salt, expected] = parsed;
  const actual = await new Promise<Buffer>((resolve, reject) =>
    scrypt(password, Buffer.from(salt, "hex"), 64, (error, value) => error ? reject(error) : resolve(value)));
  return timingSafeEqual(actual, Buffer.from(expected, "hex"));
}

export function isLoopback(host: string) {
  return /^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host);
}

export function validAdminOrigin(request: Request) {
  const host = request.headers.get("host") ?? "";
  const origin = request.headers.get("origin");
  return request.headers.get("sec-fetch-site") !== "cross-site" &&
    (origin === `https://${host}` || (isLoopback(host) && origin === `http://${host}`));
}

export async function authenticateAdmin(password: string, host: string, ip: string) {
  const demo = localDemo() && isLoopback(host);
  const hash = process.env.REWARDS_ADMIN_PASSWORD_HASH || "";
  if (!hashFormat.test(hash)) return { status: 503 as const };
  if (!password || password.length > 256) return { status: 401 as const };
  const allowed = await transaction(async db => {
    for (const [bucket, max] of [["admin:global", 40], [`admin:${lookupKey(ip)}`, 8]] as const) {
      const { rows: [row] } = await db.query(`INSERT INTO rewards_rate (bucket,hits,expires_at) VALUES ($1,1,now()+interval '15 minutes')
        ON CONFLICT(bucket) DO UPDATE SET hits=CASE WHEN rewards_rate.expires_at<=now() THEN 1 ELSE least(rewards_rate.hits+1,10000) END,
        expires_at=CASE WHEN rewards_rate.expires_at<=now() THEN excluded.expires_at ELSE rewards_rate.expires_at END RETURNING hits`, [bucket]);
      if (row.hits > max) return false;
    }
    return true;
  });
  if (!allowed) return { status: 429 as const };
  if ((!demo && password.length < 16) || !await passwordMatches(password, hash)) return { status: 401 as const };
  const token = randomToken();
  await database().query("INSERT INTO rewards_admin_sessions VALUES ($1,now()+make_interval(secs=>$2))",
    [sessionHash(token), adminTtlSeconds]);
  return { status: 200 as const, token };
}

// The credential hash is included so rotating it immediately invalidates prior sessions.
const sessionHash = (token: string) => digest(`${process.env.REWARDS_ADMIN_PASSWORD_HASH ?? ""}:${token}`);
export async function checkAdminToken(token?: string) {
  if (!flag("ADMIN") || !token || !tokenFormat.test(token)) return false;
  const { rowCount } = await database().query("SELECT 1 FROM rewards_admin_sessions WHERE token_hash=$1 AND expires_at>now()", [sessionHash(token)]);
  return rowCount === 1;
}

export async function revokeAdmin(token?: string) {
  if (token && tokenFormat.test(token)) await database().query("DELETE FROM rewards_admin_sessions WHERE token_hash=$1", [sessionHash(token)]);
}

export async function requireRewardsAdmin() {
  if (!flag("ADMIN")) return new Response(null, { status: 404, headers: noStore });
  if ((await headers()).get("sec-fetch-site") === "cross-site") return new Response(null, { status: 403, headers: noStore });
  try {
    if (await checkAdminToken((await cookies()).get(adminCookie)?.value)) return null;
    return Response.json({ error: "Accedi alla dashboard Rewards." }, { status: 401, headers: noStore });
  } catch {
    return Response.json({ error: "Accesso Rewards temporaneamente non disponibile." }, { status: 503, headers: noStore });
  }
}
