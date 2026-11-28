import { decrypt, encrypt } from "./crypto";
import { database, transaction } from "./db";
import { sampleEmail } from "./email-demo";
import { isDemo, onlinePreview } from "./environment";

export function emailTestAllowed() {
  return onlinePreview() && isDemo() && process.env.REWARDS_ENABLED === "false" &&
    process.env.VERCEL_GIT_COMMIT_REF === "feature/kilomystery-rewards";
}

function settings() {
  const key = process.env.REWARDS_RESEND_API_KEY?.trim();
  const from = process.env.REWARDS_EMAIL_FROM?.trim();
  const allowed = [...new Set((process.env.REWARDS_PREVIEW_EMAIL_ALLOWLIST || "").toLowerCase()
    .split(",").map(value => value.trim()).filter(Boolean))];
  const recipient = allowed.length === 1 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(allowed[0]) ? allowed[0] : null;
  const validSender = !!from && /^(?:[a-z0-9._+-]+@kilomystery\.com|[^<>\r\n]+ <[a-z0-9._+-]+@kilomystery\.com>)$/i.test(from);
  const host = process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL || "";
  const origin = /^[a-z0-9-]+\.vercel\.app$/i.test(host) ? `https://${host}` : null;
  return { key, from: validSender ? from : null, recipient, origin };
}

const publicFields = "id,state,attempts,error_code,created_at,updated_at";

export function testEmailSample() {
  const { origin } = settings();
  return origin && sampleEmail(origin);
}

export async function testEmailOverview() {
  const { key, from, recipient, origin } = settings();
  const { rows } = await database().query(`SELECT ${publicFields} FROM rewards_test_email ORDER BY created_at DESC LIMIT 8`);
  return { configured: { api: !!key, sender: !!from, recipient: !!recipient, origin: !!origin }, sends: rows };
}

export async function sendTestEmail(id: string) {
  const { key, from, recipient, origin } = settings();
  if (!key || !from || !recipient || !origin) return { status: 409, error: "Configura Resend e un solo indirizzo nella allowlist Preview." };
  const claim = await transaction(async db => {
    await db.query("SELECT pg_advisory_xact_lock(80806614)");
    const { rows: [previous] } = await db.query("SELECT *, now()-created_at<interval '23 hours' AS fresh, now()-updated_at>interval '30 seconds' AS stale FROM rewards_test_email WHERE id=$1 FOR UPDATE", [id]);
    if (previous) {
      if (previous.provider_id) return { status: 200 };
      if (!previous.fresh || previous.attempts >= 3 || (previous.state === "sending" && !previous.stale)) {
        return { status: 409, error: "Invio in corso o limite dei tentativi raggiunto." };
      }
      const payload = decrypt(previous.request_cipher);
      const saved = JSON.parse(payload);
      if (saved.to !== recipient || saved.from !== from) {
        return { status: 409, error: "La configurazione è cambiata. Avvia un nuovo test." };
      }
      await db.query("UPDATE rewards_test_email SET state='sending', attempts=attempts+1, updated_at=now(), error_code=NULL WHERE id=$1", [id]);
      return { payload };
    }
    const { rows: [usage] } = await db.query("SELECT count(*)::int AS total FROM rewards_test_email WHERE created_at > now()-interval '1 hour'");
    if (usage.total >= 3) return { status: 429, error: "Limite di tre nuovi invii di prova in un’ora." };
    const payload = JSON.stringify({ to: recipient, from, subject: "Prova KiloMystery Rewards · 5 kg, 10 ticket", html: sampleEmail(origin) });
    await db.query("INSERT INTO rewards_test_email (id,state,attempts,request_cipher) VALUES ($1,'sending',1,$2)", [id, encrypt(payload)]);
    return { payload };
  });
  if (!claim.payload) return claim;
  let providerId: string | null = null;
  let error = "network_or_timeout";
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST", signal: AbortSignal.timeout(9000), cache: "no-store",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": `rewards-preview-test/${id}` },
      body: claim.payload,
    });
    error = response.ok ? "invalid_provider_response" : `resend_http_${response.status}`;
    if (response.ok) {
      const { id } = await response.json();
      if (typeof id === "string" && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)) providerId = id;
    }
  } catch { /* Replaying the same ID keeps the provider request idempotent. */ }
  await database().query(`UPDATE rewards_test_email SET state=$2,provider_id=$3,error_code=$4,updated_at=now(),
    request_cipher=CASE WHEN $3::uuid IS NULL THEN request_cipher ELSE '' END WHERE id=$1`, [
    id, providerId ? "accepted" : "failed", providerId, providerId ? null : error,
  ]);
  return providerId ? { status: 200 } : { status: 502, error: `Invio non confermato da Resend (${error}).` };
}

export async function refreshTestEmail(id: string) {
  const { key } = settings();
  const { rows: [send] } = await database().query("SELECT provider_id FROM rewards_test_email WHERE id=$1", [id]);
  if (!key || !send?.provider_id) return { status: 409, error: "Resend non ha ancora accettato questo invio." };
  try {
    const response = await fetch(`https://api.resend.com/emails/${send.provider_id}`,
      { signal: AbortSignal.timeout(9000), cache: "no-store", headers: { Authorization: `Bearer ${key}` } });
    if (!response.ok) return { status: 502, error: `Stato Resend non leggibile (HTTP ${response.status}). Controlla anche la sezione Emails di Resend.` };
    const { last_event: event } = await response.json();
    if (["delivered", "bounced", "delivery_delayed", "complained"].includes(event)) {
      await database().query("UPDATE rewards_test_email SET state=$2,updated_at=now() WHERE id=$1", [id, event]);
    }
    return { status: 200 };
  } catch { return { status: 502, error: "Stato Resend temporaneamente non disponibile." }; }
}
