import type { PoolClient } from "pg";
import { database, flag, site, transaction } from "./db";
import { decrypt, digest, encrypt } from "./crypto";
import { advanceClock, syncOrder } from "./ledger";
import { changedOrders, readOrder } from "./shopify";
import { escapeMail as escape, mailButton, rewardsEmail } from "./mail";
import { rewardsResendKey, sandboxRecipientAllowed } from "./environment";
import type { Config } from "./rules";

export async function reconcile() {
  try {
    return await transaction(async db => {
      const { rows: [sync] } = await db.query("SELECT * FROM rewards_sync FOR UPDATE SKIP LOCKED");
      if (!sync) return false;
      const { rows: [season] } = await db.query(`SELECT min(opens_at) AS opens_at FROM rewards_campaigns
        WHERE authorized_at IS NOT NULL AND state IN ('active','scheduled','goal_reached','verification')`);
      if (!season.opens_at) return false;
      const ends = sync.window_end ?? new Date(Date.now() - 90_000);
      const from = sync.watermark ? new Date(sync.watermark.getTime() - 15 * 60000) : season.opens_at;
      if (!from || from >= ends) return false;
      const page = await changedOrders(from, ends, sync.cursor);
      for (const order of page.nodes) {
        const key = digest(`${order.id}:${order.updatedAt}`);
        await db.query(`INSERT INTO rewards_events (id,topic,shopify_id,triggered_at)
          VALUES ($1,'reconciliation',$2,$3) ON CONFLICT DO NOTHING`,
        [`reconcile:${key}`, order.id, order.updatedAt]);
      }
      const more = page.pageInfo.hasNextPage;
      await db.query(`UPDATE rewards_sync SET cursor=$1,window_end=$2,last_attempt_at=now(),last_error=NULL,
        watermark=coalesce($3,watermark),last_success_at=CASE WHEN $3::timestamptz IS NOT NULL THEN now() ELSE last_success_at END`,
      [more ? page.pageInfo.endCursor : null, more ? ends : null, more ? null : ends]);
      return true;
    });
  } catch {
    await database().query("UPDATE rewards_sync SET last_attempt_at=now(),last_error='shopify_reconcile_failed'");
    return false;
  }
}

async function processEvent() {
  return transaction(async db => {
    const { rows: [event] } = await db.query(`SELECT id,shopify_id,attempts FROM rewards_events
      WHERE processed_at IS NULL AND retry_at<=now() ORDER BY retry_at,received_at,id FOR UPDATE SKIP LOCKED LIMIT 1`);
    if (!event) return false;
    // Serializza la lettura autorevole per lo stesso ordine tra consegne concorrenti.
    const { rows: [lock] } = await db.query("SELECT pg_try_advisory_xact_lock(hashtextextended($1, 82954)) AS ok", [event.shopify_id]);
    if (!lock.ok) return false;
    await db.query("SAVEPOINT apply_shopify_event");
    try {
      const order = await readOrder(event.shopify_id);
      await syncOrder(db, event.id, order);
      await db.query("UPDATE rewards_events SET processed_at=now(),last_error=NULL WHERE id=$1", [event.id]);
    } catch {
      await db.query("ROLLBACK TO SAVEPOINT apply_shopify_event");
      await db.query(`UPDATE rewards_events SET attempts=attempts+1,last_error='shopify_order_sync_failed',
        retry_at=now()+make_interval(secs=>$2) WHERE id=$1`, [event.id, Math.min(3600, 2 ** Math.min(event.attempts, 10) * 5)]);
    }
    return true;
  });
}

const kg = (grams: number) => (grams / 1000).toLocaleString("it-IT", { maximumFractionDigits: 3 });

async function makeMail(db: PoolClient, job: { kind: string; payload: Record<string, any>; created_at: Date }) {
  const p = job.payload;
  const base = site();
  const frame = rewardsEmail;
  if (job.kind === "login") {
    if (Date.now() - job.created_at.getTime() > 15 * 60_000) return null;
    const link = `${base}/it/rewards/tickets/accesso#${decrypt(p.token)}`;
    return { to: decrypt(p.email), subject: "Accedi ai tuoi ticket KiloMystery Rewards",
      html: frame("Accedi ai tuoi ticket", `<p>${mailButton("Apri le tue partecipazioni",link)}</p><p>Il link è monouso e scade dopo 20 minuti.</p>`) };
  }
  const { rows: [campaign] } = await db.query("SELECT edition,config FROM rewards_campaigns WHERE id=$1", [p.campaignId]);
  const config: Config = campaign.config;
  if (job.kind === "threshold") {
    if (!process.env.REWARDS_ALERT_TO) return null;
    const { rows: [stats] } = await db.query("SELECT count(*) AS orders FROM rewards_orders WHERE campaign_id=$1 AND grams>0", [p.campaignId]);
    return { to: process.env.REWARDS_ALERT_TO, subject: `KiloMystery Rewards #${campaign.edition} · ${kg(p.grams)} kg`,
      html: frame("Soglia raggiunta", `<p>${kg(p.grams)} kg raggiunti · ${kg(Math.max(0, config.goalGrams - p.grams))} kg mancanti · ${(p.grams * 100 / config.goalGrams).toFixed(2)}% · ${stats.orders} ordini attualmente idonei.</p>
        <p>Valuta un aggiornamento delle creatività pubblicitarie.</p>${mailButton("Apri dashboard",`${base}/it/rewards/admin`)}`) };
  }
  const { rows: [order] } = await db.query("SELECT * FROM rewards_orders WHERE campaign_id=$1 AND shopify_id=$2", [p.campaignId, p.orderId]);
  if (!order?.email_cipher || order.revision !== p.revision) return null;
  const { rows: codes } = await db.query("SELECT code,status FROM rewards_tickets WHERE campaign_id=$1 AND shopify_id=$2 AND status IN ('provisional','valid','winning') ORDER BY code", [p.campaignId, p.orderId]);
  const states: Record<string, string> = { provisional: "Provvisorio", valid: "Valido", winning: "Vincente" };
  return { to: decrypt(order.email_cipher), subject: p.revision === 1 ? "I tuoi ticket KiloMystery Rewards sono arrivati!" : "Aggiornamento dei tuoi ticket KiloMystery Rewards",
    html: frame(config.prize, `<p>Ordine ${escape(order.order_name)} · ${kg(order.grams)} kg conteggiati · ${codes.length} partecipazioni attuali.</p>
      <ul>${order.boxes.map((box: { label: string; quantity: number }) => `<li>${escape(box.label)} × ${box.quantity}</li>`).join("")}</ul>
      <ul>${codes.map(ticket => `<li>${escape(ticket.code)} · ${states[ticket.status]}</li>`).join("")}</ul>
      <p>${mailButton("I miei ticket",`${base}/it/rewards/tickets`)}</p><p><a style="color:#d0fa60" href="${escape(base)}/it/rewards">Rewards</a> ·
      <a href="${escape(new URL(config.rules.url, base).href)}">Regolamento</a></p>`) };
}

async function dispatchEmail() {
  const key = rewardsResendKey();
  const from = process.env.REWARDS_EMAIL_FROM;
  if (!flag("EMAIL") || !key || !from) return false;
  const prepared = await transaction(async db => {
    const { rows: [job] } = await db.query(`SELECT * FROM rewards_outbox WHERE sent_at IS NULL AND discarded_at IS NULL
      AND retry_at<=now() ORDER BY retry_at,created_at LIMIT 1 FOR UPDATE SKIP LOCKED`);
    if (!job) return null;
    const started = job.payload.firstAttempt as number | undefined;
    const expired = (started && started < Date.now() - 23 * 3600_000) ||
      (job.kind === "login" && Date.now() - job.created_at.getTime() > 15 * 60_000);
    let mailCipher: string | undefined = job.payload.mailCipher;
    if (!expired && !mailCipher) {
      const mail = await makeMail(db, job);
      if (mail && sandboxRecipientAllowed(mail.to)) mailCipher = encrypt(JSON.stringify({ ...mail, from }));
    }
    if (expired || !mailCipher) {
      await db.query("UPDATE rewards_outbox SET discarded_at=now(),payload='{}'::jsonb WHERE id=$1", [job.id]);
      return { discarded: true as const };
    }
    // Persist both the retry lease and the exact request before committing a provider call.
    await db.query(`UPDATE rewards_outbox SET attempts=attempts+1,payload=$2,
      retry_at=now()+make_interval(secs=>$3) WHERE id=$1`,
    [job.id, { mailCipher, firstAttempt: started ?? Date.now() }, Math.min(3600, 30 * 2 ** Math.min(job.attempts, 8))]);
    return { discarded: false as const, id: job.id as string, mailCipher };
  });
  if (!prepared) return false;
  if (prepared.discarded) return true;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST", cache: "no-store", signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": prepared.id },
      body: decrypt(prepared.mailCipher),
    });
    if (!response.ok) throw new Error("Resend delivery failed");
    await database().query("UPDATE rewards_outbox SET sent_at=now(),last_error=NULL,payload='{}'::jsonb WHERE id=$1", [prepared.id]);
  } catch {
    await database().query("UPDATE rewards_outbox SET last_error='resend_delivery_failed' WHERE id=$1 AND sent_at IS NULL", [prepared.id]);
  }
  return true;
}

export async function runWorker() {
  const deadline = Date.now() + 35_000;
  await transaction(advanceClock);
  const reconciled = await reconcile();
  let events = 0;
  let emails = 0;
  for (let i = 0; i < 25 && Date.now() < deadline; i++) {
    const processed = await processEvent();
    const sent = Date.now() < deadline && await dispatchEmail();
    events += Number(processed);
    emails += Number(sent);
    if (!processed && !sent) break;
  }
  await database().query("DELETE FROM rewards_magic WHERE expires_at<now()");
  await database().query("DELETE FROM rewards_rate WHERE expires_at<now()");
  await database().query("DELETE FROM rewards_customer_sessions WHERE expires_at<now()");
  await database().query("DELETE FROM rewards_admin_sessions WHERE expires_at<now()");
  return { reconciled, events, emails };
}
