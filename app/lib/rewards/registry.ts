import type { QueryResult, QueryResultRow } from "pg";
import { lookupKey } from "./crypto";

type IdentityRow = { shopify_id: string; customer_id: string | null; email_key: string | null; grams: number };
type Db = { query<T extends QueryResultRow = QueryResultRow>(sql: string, values?: unknown[]): Promise<QueryResult<T>> };

export async function participantIds(db: Db, campaignId: string) {
  const { rows } = await db.query<IdentityRow>(`SELECT shopify_id,customer_id,email_key,grams
    FROM rewards_orders WHERE campaign_id=$1 ORDER BY shopify_id`, [campaignId]);
  const parents = new Map<string, string>();
  function root(key: string): string {
    let top = key;
    while (parents.has(top)) top = parents.get(top)!;
    while (parents.has(key) && parents.get(key) !== top) {
      const next = parents.get(key)!;
      parents.set(key, top);
      key = next;
    }
    return top;
  }
  const signals = rows.map(row => [row,
    row.customer_id ? `customer:${row.customer_id}` : null,
    row.email_key ? `email:${row.email_key}` : null] as const);
  for (const [, customer, email] of signals) {
    if (!customer || !email) continue;
    const a = root(customer), b = root(email);
    if (a !== b) parents.set(a < b ? b : a, a < b ? a : b);
  }
  const ids = new Map(signals.map(([row, customer, email]) => {
    const linked = customer ?? email;
    return [row.shopify_id, linked ? lookupKey(`rewards-participant:v1:${campaignId}:${root(linked)}`) : null] as const;
  }));
  const included = rows.filter(row => row.grams > 0).map(row => ids.get(row.shopify_id));
  return { ids, participants: new Set(included.filter(Boolean)).size, unidentifiedOrders: included.filter(id => !id).length };
}

export async function registryIntegrity(db: Db, id: string) {
  const { rows: [totals] } = await db.query<{
    campaignGrams: number; orderGrams: number; movementGrams: number; ticketCount: number;
    movementTickets: number; mismatchedOrders: number; openReturns: number;
  }>(`WITH orders AS (
    SELECT shopify_id,grams,return_pending FROM rewards_orders WHERE campaign_id=$1
  ), movements AS (
    SELECT shopify_id,sum(grams_delta)::int AS grams,sum(ticket_delta)::int AS tickets
    FROM rewards_movements WHERE campaign_id=$1 GROUP BY shopify_id
  ), tickets AS (
    SELECT shopify_id,count(*)::int AS count FROM rewards_tickets
    WHERE campaign_id=$1 AND status IN ('valid','provisional','winning') GROUP BY shopify_id
  )
  SELECT (SELECT grams FROM rewards_campaigns WHERE id=$1) AS "campaignGrams",
    coalesce(sum(o.grams),0)::int AS "orderGrams", coalesce(sum(m.grams),0)::int AS "movementGrams",
    coalesce(sum(t.count),0)::int AS "ticketCount", coalesce(sum(m.tickets),0)::int AS "movementTickets",
    count(*) FILTER (WHERE o.grams<>coalesce(m.grams,0) OR coalesce(t.count,0)<>coalesce(m.tickets,0))::int AS "mismatchedOrders",
    count(*) FILTER (WHERE o.grams>0 AND o.return_pending)::int AS "openReturns"
  FROM orders o LEFT JOIN movements m USING (shopify_id) LEFT JOIN tickets t USING (shopify_id)`, [id]);
  const consistent = totals.campaignGrams === totals.orderGrams && totals.orderGrams === totals.movementGrams &&
    totals.ticketCount === totals.movementTickets && totals.mismatchedOrders === 0;
  return { ...totals, consistent };
}

export async function reconciliationReport(db: Db, id: string) {
  const { rows: [coverage] } = await db.query(`SELECT watermark,window_end,last_attempt_at,last_success_at,last_error,
    (SELECT count(*)::int FROM rewards_events WHERE processed_at IS NULL) AS pending,
    (SELECT count(*)::int FROM rewards_events WHERE last_error IS NOT NULL) AS errors
    FROM rewards_sync`);
  const { rows: orders } = await db.query(`SELECT o.shopify_id AS "orderId",o.shopify_updated_at AS "shopifyUpdatedAt",
    o.revision,o.grams,o.record_hash AS "sourceHash",o.return_pending AS "returnPending",
    observations.discovered_at AS "shopifyDiscoveredAt",
    CASE WHEN observations.discovered_at IS NULL THEN 'not_seen_in_scan'
      WHEN observations.discovered_at > o.shopify_updated_at THEN 'newer_source_seen'
      ELSE 'version_applied' END AS "sourceStatus",
    (SELECT max(e.processed_at) FROM rewards_events e
      WHERE e.shopify_id=o.shopify_id AND e.topic='reconciliation') AS "lastReconciledAt"
    FROM rewards_orders o LEFT JOIN LATERAL (
      SELECT max(e.triggered_at) AS discovered_at FROM rewards_events e
      WHERE e.shopify_id=o.shopify_id AND e.topic='reconciliation'
    ) observations ON true
    WHERE o.campaign_id=$1 ORDER BY o.shopify_id`, [id]);
  const { participants, unidentifiedOrders } = await participantIds(db, id);
  return { generatedAt: new Date().toISOString(), campaignId: id,
    source: "Shopify Admin API / normalized observations", coverage, participants, unidentifiedOrders,
    integrity: await registryIntegrity(db, id), orders };
}
