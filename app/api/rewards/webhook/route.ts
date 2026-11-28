import { database, isLive } from "@/app/lib/rewards/db";
import { eventOrderId, topics } from "@/app/lib/rewards/shopify";
import { isSandbox, onlinePreview } from "@/app/lib/rewards/environment";
import { validHmac } from "@/app/lib/rewards/crypto";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isLive()) return new Response(null, { status: 404 });
  const secret = process.env.REWARDS_SHOPIFY_WEBHOOK_SECRET || (!onlinePreview() ? process.env.SHOPIFY_WEBHOOK_SECRET : undefined);
  const shop = process.env.SHOPIFY_SHOP ? `${process.env.SHOPIFY_SHOP}.myshopify.com` : "";
  if (!secret || !shop) return new Response(null, { status: 503 });
  if (request.headers.get("x-shopify-shop-domain") !== shop) return new Response(null, { status: 401 });
  if (Number(request.headers.get("content-length")) > 4_000_000) return new Response(null, { status: 413 });
  const raw = Buffer.from(await request.arrayBuffer());
  if (raw.length > 4_000_000) return new Response(null, { status: 413 });
  if (!validHmac(raw, request.headers.get("x-shopify-hmac-sha256"), secret)) return new Response(null, { status: 401 });
  if (isSandbox() && request.headers.get("x-km-rewards-probe") === "1" &&
      request.headers.get("x-shopify-event-id") === "rewards-infrastructure-probe" &&
      raw.toString("utf8") === '{"id":1}') {
    try {
      await database().query("SELECT 1");
      return new Response(null, {status:204});
    } catch { return new Response(null, {status:503}); }
  }
  const topic = request.headers.get("x-shopify-topic") ?? "";
  const eventId = request.headers.get("x-shopify-event-id") || request.headers.get("x-shopify-webhook-id") || "";
  if (!topics.has(topic) || !/^[\w-]{1,100}$/.test(eventId)) return new Response(null, { status: 400 });
  let orderId: string | null;
  try { orderId = eventOrderId(raw, topic); } catch { return new Response(null, { status: 400 }); }
  if (!orderId) return new Response(null, { status: 400 });
  const triggered = request.headers.get("x-shopify-triggered-at");
  try {
    await database().query(`INSERT INTO rewards_events (id,topic,shopify_id,triggered_at)
      VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`, [`webhook:${eventId}:${topic}`, topic, orderId,
      triggered && Number.isFinite(Date.parse(triggered)) ? new Date(triggered) : null]);
    return new Response(null, { status: 202 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
