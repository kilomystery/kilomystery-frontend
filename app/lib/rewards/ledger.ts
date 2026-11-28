import type { PoolClient } from "pg";
import { digest, encrypt, lookupKey, normalizeEmail, ticketCode } from "./crypto";
import { allocation, estimate, withinWindow, type Campaign } from "./rules";
import type { Order } from "./shopify";

export async function audit(db: PoolClient, id: string, action: string, actor: string, details: object = {}) {
  await db.query("INSERT INTO rewards_audit (campaign_id,action,actor,detail) VALUES ($1,$2,$3,$4)", [id, action, actor, details]);
}

export async function advanceClock(db: PoolClient) {
  await db.query(`UPDATE rewards_campaigns SET state='active',updated_at=now()
    WHERE state='scheduled' AND opens_at<=now() AND ends_at>now()`);
  await db.query(`UPDATE rewards_campaigns SET state='verification',updated_at=now(),admission_closed_at=coalesce(admission_closed_at,ends_at)
    WHERE ((state IN ('scheduled','active') AND ends_at<=now()) OR state='goal_reached')`);
}

type PriorOrder = {
  grams: number; shopify_updated_at: Date; record_hash: string; revision: number;
  max_grams: number | null; max_tickets: number | null; paid_at: Date;
};

export async function syncOrder(db: PoolClient, eventId: string, order: Order) {
  const { rows: campaigns } = await db.query<Campaign>(`SELECT * FROM rewards_campaigns c
    WHERE authorized_at IS NOT NULL AND (state IN ('active','goal_reached','verification') OR
      EXISTS (SELECT 1 FROM rewards_orders o WHERE o.campaign_id=c.id AND o.shopify_id=$1))
    ORDER BY edition FOR UPDATE`, [order.id]);
  for (const campaign of campaigns) {

    const { rows: [prior] } = await db.query<PriorOrder>(
      "SELECT * FROM rewards_orders WHERE campaign_id=$1 AND shopify_id=$2", [campaign.id, order.id]);
    if (campaign.frozen_at) {
      if (prior && prior.shopify_updated_at < order.updatedAt) {
        const { rowCount } = await db.query(`SELECT 1 FROM rewards_audit WHERE campaign_id=$1 AND action='shopify_after_freeze'
          AND detail @> $2::jsonb LIMIT 1`, [campaign.id, { orderId: order.id, sourceUpdatedAt: order.updatedAt.toISOString() }]);
        if (!rowCount) await audit(db, campaign.id, "shopify_after_freeze", "shopify",
          { eventId, orderId: order.id, sourceUpdatedAt: order.updatedAt.toISOString(), cancelled: order.cancelled, financialStatus: order.financialStatus });
      }
      continue;
    }
    if (prior && prior.shopify_updated_at > order.updatedAt) continue;

    const retainedAfterRefund = campaign.config.refundMode !== "any_refund_revokes" || order.grossCents === order.netCents;
    const eligible = order.eligiblePayment && retainedAfterRefund && campaign.config.channels.includes(order.channel);
    const paidAt = prior?.paid_at ?? order.paidAt;
    const mega = !!campaign.config.prizeLevels;
    const goalClosed = !mega && campaign.goal_at !== null;
    if (!paidAt || (!prior && (goalClosed || !eligible || !order.allowsIncrease || !withinWindow(campaign, order.createdAt, paidAt)))) continue;

    const counted = estimate(campaign.config, eligible ? order.lines : []);
    if (!prior && counted.grams === 0) continue;
    if (counted.grams > 100_000_000 || counted.tickets > 20_000) throw new Error("Order exceeds ledger bounds");

    const key = order.email ? lookupKey(normalizeEmail(order.email)) : null;
    const hash = digest(JSON.stringify([order.name, key, order.customerId, order.grossCents, order.netCents, order.channel, !!order.returnPending, order.cancelled, order.financialStatus, counted]));
    if (prior?.record_hash === hash) {
      await db.query("UPDATE rewards_orders SET shopify_updated_at=$3 WHERE campaign_id=$1 AND shopify_id=$2",
        [campaign.id, order.id, order.updatedAt]);
      continue;
    }

    const { rows: tickets } = await db.query<{ code: string }>(`SELECT code FROM rewards_tickets
      WHERE campaign_id=$1 AND shopify_id=$2 AND status IN ('provisional','valid')
      ORDER BY assigned_at,code`, [campaign.id, order.id]);
    const remaining = campaign.config.goalGrams - campaign.grams + (prior?.grams ?? 0);
    const allotment = mega || goalClosed ? { grams: counted.grams, tickets: counted.tickets }
      : allocation(counted.grams, counted.tickets, Math.max(0, remaining), campaign.config.overflow);
    const beforeDeadline = !campaign.ends_at || order.updatedAt < campaign.ends_at;
    const allowIncrease = order.allowsIncrease && !goalClosed && (!prior || beforeDeadline);
    const grams = Math.min(allotment.grams, prior?.max_grams ?? Infinity, allowIncrease ? Infinity : prior?.grams ?? 0);
    const ticketCount = Math.min(allotment.tickets, prior?.max_tickets ?? Infinity, allowIncrease ? Infinity : tickets.length);
    const newTotal = campaign.grams + grams - (prior?.grams ?? 0);
    const reached = !mega && !goalClosed && newTotal >= campaign.config.goalGrams;
    const revision = (prior?.revision ?? 0) + 1;
    await db.query(`INSERT INTO rewards_orders
      (campaign_id,shopify_id,order_name,customer_id,email_key,email_cipher,paid_at,shopify_updated_at,record_hash,
       grams,max_grams,max_tickets,gross_cents,net_cents,boxes,revision,return_pending)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
      ON CONFLICT(campaign_id,shopify_id) DO UPDATE SET order_name=excluded.order_name,customer_id=excluded.customer_id,
      email_key=excluded.email_key,email_cipher=excluded.email_cipher,shopify_updated_at=excluded.shopify_updated_at,
      record_hash=excluded.record_hash,grams=excluded.grams,max_grams=excluded.max_grams,max_tickets=excluded.max_tickets,
      gross_cents=excluded.gross_cents,net_cents=excluded.net_cents,boxes=excluded.boxes,revision=excluded.revision,return_pending=excluded.return_pending`,
    [campaign.id, order.id, order.name, order.customerId, key, order.email ? encrypt(normalizeEmail(order.email)) : null,
      paidAt, order.updatedAt, hash, grams, prior?.max_grams ?? (reached ? grams : null),
      prior?.max_tickets ?? (reached ? ticketCount : null), order.grossCents, order.netCents, JSON.stringify(counted.boxes), revision, !!order.returnPending]);
    const revoked = tickets.slice(ticketCount).map(ticket => ticket.code);
    if (revoked.length) await db.query("UPDATE rewards_tickets SET status='revoked' WHERE code=ANY($1::text[])", [revoked]);
    const newCodes = Array.from({ length: Math.max(0, ticketCount - tickets.length) }, ticketCode);
    if (newCodes.length) await db.query(`INSERT INTO rewards_tickets (code,campaign_id,shopify_id,rule_version,status)
      SELECT code,$2,$3,$4,'provisional' FROM unnest($1::text[]) code`, [newCodes, campaign.id, order.id, campaign.config.rules.version]);
    const delta = grams - (prior?.grams ?? 0);
    const ticketDelta = ticketCount - tickets.length;
    const { rows: [event] } = await db.query("SELECT topic FROM rewards_events WHERE id=$1", [eventId]);
    await audit(db, campaign.id, "shopify_order_synced", "shopify",
      { eventId, topic: event.topic, orderId: order.id, revision, gramsDelta: delta, ticketDelta,
        sourceUpdatedAt: order.updatedAt.toISOString(), cancelled: order.cancelled, financialStatus: order.financialStatus,
        eligiblePayment: order.eligiblePayment, returnPending: !!order.returnPending,
        grossCents: order.grossCents, netCents: order.netCents });
    if (delta || ticketDelta) {
      await db.query("INSERT INTO rewards_movements (campaign_id,shopify_id,event_id,grams_delta,ticket_delta) VALUES ($1,$2,$3,$4,$5)",
        [campaign.id, order.id, eventId, delta, ticketDelta]);
      await db.query(`UPDATE rewards_campaigns SET grams=$2,updated_at=now(),
        state=CASE WHEN $3 AND state='active' THEN 'goal_reached' ELSE state END,
        goal_at=CASE WHEN $3 THEN now() ELSE goal_at END,
        admission_closed_at=CASE WHEN $3 THEN least(now(),ends_at) ELSE admission_closed_at END WHERE id=$1`,
      [campaign.id, newTotal, reached]);
      if (reached) await audit(db, campaign.id, "goal_reached", "shopify", { eventId, grams: newTotal });
      for (const threshold of new Set(campaign.config.thresholds)) {
        if (campaign.grams >= threshold || newTotal < threshold) continue;
        await db.query("INSERT INTO rewards_outbox (id,kind,payload) VALUES ($1,'threshold',$2) ON CONFLICT DO NOTHING",
          [`threshold-${campaign.id}-${threshold}`, { campaignId: campaign.id, grams: newTotal }]);
      }
    }
    if ((newCodes.length || revoked.length || prior && key && ticketCount) && key) {
      await db.query("INSERT INTO rewards_outbox (id,kind,payload) VALUES ($1,'tickets',$2)",
        [`tickets-${campaign.id}-${order.id.split("/").pop()}-${revision}`, { campaignId: campaign.id, orderId: order.id, revision }]);
    }
  }
}
