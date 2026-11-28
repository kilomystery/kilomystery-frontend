import { database, flag, isLive, transaction } from "./db";
import { digest, encrypt, lookupKey, normalizeEmail, randomToken } from "./crypto";

export const customerCookie = "km_rewards_customer";
export const customerEnabled = () => isLive() && flag("TICKETS") && flag("PUBLISH");

export async function startLogin(email: string, ip: string) {
  return transaction(async db => {
    const key = lookupKey(normalizeEmail(email));
    const buckets = [
      { key: "global", max: 240 },
      { key: lookupKey(`ip:${ip}`), max: 12 },
      { key, max: 4 },
    ];
    for (const bucket of buckets) {
      const { rows: [row] } = await db.query(`INSERT INTO rewards_rate (bucket,hits,expires_at) VALUES ($1,1,now()+interval '15 minutes')
        ON CONFLICT(bucket) DO UPDATE SET hits=CASE WHEN rewards_rate.expires_at<=now() THEN 1 ELSE least(rewards_rate.hits+1,10000) END,
        expires_at=CASE WHEN rewards_rate.expires_at<=now() THEN excluded.expires_at ELSE rewards_rate.expires_at END RETURNING hits`, [bucket.key]);
      if (row.hits > bucket.max) return;
    }
    const { rows: [order] } = await db.query("SELECT email_cipher FROM rewards_orders WHERE email_key=$1 AND email_cipher IS NOT NULL LIMIT 1", [key]);
    if (!order) return;
    const token = randomToken();
    const hash = digest(token);
    await db.query("INSERT INTO rewards_magic VALUES ($1,$2,now()+interval '20 minutes')", [hash, key]);
    await db.query("INSERT INTO rewards_outbox (id,kind,payload) VALUES ($1,'login',$2)", [`login-${hash}`, { token: encrypt(token), email: order.email_cipher }]);
  });
}

export async function consumeLink(value: string) {
  return transaction(async db => {
    const { rows: [link] } = await db.query("DELETE FROM rewards_magic WHERE token_hash=$1 AND expires_at>now() RETURNING email_key", [digest(value)]);
    if (!link) return null;
    const session = randomToken();
    await db.query("INSERT INTO rewards_customer_sessions VALUES ($1,$2,now()+interval '1 day')", [digest(session), link.email_key]);
    return session;
  });
}

export async function customerTickets(session: string, after: string) {
  const { rows: [identity] } = await database().query("SELECT email_key FROM rewards_customer_sessions WHERE token_hash=$1 AND expires_at>now()", [digest(session)]);
  if (!identity) return null;
  const { rows } = await database().query(`SELECT t.code,t.status,o.order_name,c.edition,c.config->>'prize' AS prize,
    c.grams,(c.config->>'goalGrams')::int AS goal,
    (SELECT count(*)::int FROM rewards_tickets k WHERE k.campaign_id=t.campaign_id AND k.shopify_id=t.shopify_id AND k.status<>'revoked') AS order_tickets,
    r.accepted_at,r.delivered_at
    FROM rewards_orders o JOIN rewards_tickets t USING(campaign_id,shopify_id) JOIN rewards_campaigns c ON c.id=o.campaign_id
    LEFT JOIN rewards_results r ON r.campaign_id=t.campaign_id AND r.code=t.code AND r.role='winner'
    WHERE o.email_key=$1 AND t.code>$2 ORDER BY t.code LIMIT 101`, [identity.email_key, after]);
  return { tickets: rows.slice(0, 100), next: rows.length > 100 ? rows[99].code : null };
}
