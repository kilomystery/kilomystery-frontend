import { graphql } from "../poporama-shopify";
import { flag } from "./db";
import { isDemo, isSandbox, onlinePreview } from "./environment";
import { demoCatalog, filterCatalog, type RewardsCatalogVariant } from "./catalog";
import { numericId, type Line } from "./rules";

export const topics = new Set(["orders/paid", "orders/edited", "orders/updated", "orders/cancelled", "refunds/create"]);
export const orderIdPattern = /^gid:\/\/shopify\/Order\/[1-9][0-9]{0,19}$/;

export function eventOrderId(raw: Buffer, topic: string) {
  // Wrap unquoted IDs before parsing to retain the precision of Shopify identifiers.
  const body = JSON.parse(raw.toString("utf8").replace(/("(?:id|order_id)"\s*:\s*)([0-9]+)(?=\s*[,}])/g, '$1"$2"'));
  const value = topic === "orders/edited" ? body.order_edit?.order_id
    : topic === "refunds/create" ? body.order_id : body.admin_graphql_api_id || body.id;
  if (typeof value !== "string") return null;
  const id = /^\d+$/.test(value) ? `gid://shopify/Order/${value}` : value;
  return orderIdPattern.test(id) ? id : null;
}

type MoneySet = { shopMoney: { amount: string; currencyCode: string } };
type ShopifyOrder = {
  id: string; name: string; createdAt: string; updatedAt: string; cancelledAt: string | null;
  email?: string | null; customer: { id: string } | null; sourceName: string | null;
  test: boolean; returnStatus?: string; displayFinancialStatus: string; totalReceivedSet: MoneySet; totalRefundedSet: MoneySet;
  transactions: { kind: string; status: string; processedAt: string | null; createdAt?: string }[];
  lineItems: { nodes: { variant?: { id: string } | null; sku?: string | null; currentQuantity: number }[]; pageInfo: PageInfo };
};
type PageInfo = { hasNextPage: boolean; endCursor: string | null };
export type Order = {
  id: string; name: string; createdAt: Date; updatedAt: Date; paidAt: Date | null;
  email: string | null; customerId: string | null; channel: string;
  cancelled?: boolean; financialStatus?: string;
  eligiblePayment: boolean; returnPending: boolean; allowsIncrease: boolean; grossCents: number; netCents: number; lines: Line[];
};

const linesFragment = () => `lineItems(first: 100, after: $after) {
 nodes { ${flag("SHOPIFY_VARIANT_IDS") ? "variant { id }" : ""} sku currentQuantity } pageInfo { hasNextPage endCursor }
}`;

async function adminGraphql(query: string, variables: Record<string, unknown>) {
  const preview = onlinePreview();
  const token = process.env.REWARDS_SHOPIFY_ADMIN_TOKEN || (!preview ? process.env.SHOPIFY_ADMIN_ACCESS_TOKEN : undefined);
  if (preview && !isSandbox()) throw new Error("Shopify sandbox configuration missing");
  if (!token || (!preview && process.env.REWARDS_SHOPIFY_AUTH === "client_credentials")) {
    if (preview) throw new Error("Shopify sandbox Admin token missing");
    return graphql(query, variables);
  }
  const domain = process.env.SHOPIFY_STORE_DOMAIN;
  if (!domain || domain !== `${process.env.SHOPIFY_SHOP}.myshopify.com`) throw new Error("Mismatched Shopify domains");
  const response = await fetch(`https://${domain}/admin/api/2026-07/graphql.json`, {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(9000),
    headers: { "Content-Type": "application/json", "X-Shopify-Access-Token": token },
    body: JSON.stringify({ query, variables }),
  });
  const data = await response.json();
  if (!response.ok || data.errors?.length || !data.data) throw new Error("Shopify Admin read failed");
  return data.data;
}

export async function catalogVariants(term: string) {
  if (isDemo()) return { variants: filterCatalog(demoCatalog, term), source: "snapshot" as const };
  if (onlinePreview() && !isSandbox()) throw new Error("Shopify sandbox configuration missing");
  const domain = process.env.SHOPIFY_STORE_DOMAIN;
  const token = process.env.REWARDS_SHOPIFY_STOREFRONT_TOKEN || (!onlinePreview() ? process.env.SHOPIFY_STOREFRONT_TOKEN : undefined);
  if (!domain || !token || domain !== `${process.env.SHOPIFY_SHOP}.myshopify.com` ||
      !/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(domain)) throw new Error("Storefront configuration missing");
  const variants: RewardsCatalogVariant[] = [];
  const units: Record<string, number> = { GRAMS: 1, KILOGRAMS: 1000, OUNCES: 28.349523125, POUNDS: 453.59237 };
  type Node = { id: string; title: string; sku: string | null; weight: number | null; weightUnit: string; price: RewardsCatalogVariant["price"] };
  type Product = { title: string; variants: { nodes: Node[]; pageInfo: { hasNextPage: boolean } } };
  let after: string | null = null;
  do {
    const response = await fetch(`https://${domain}/api/2026-07/graphql.json`, {
      method: "POST", cache: "no-store", signal: AbortSignal.timeout(9000),
      headers: { "Content-Type": "application/json", "X-Shopify-Storefront-Access-Token": token },
      body: JSON.stringify({
        query: `query RewardsCatalog($after: String) { products(first: 25, after: $after, query: "title:*box*") {
          nodes { title variants(first: 50) {
            nodes { id title sku weight weightUnit price { amount currencyCode } }
            pageInfo { hasNextPage }
          } }
          pageInfo { hasNextPage endCursor }
        } }`,
        variables: { after },
      }),
    });
    const payload = await response.json();
    if (!response.ok || payload.errors?.length || !payload.data?.products) throw new Error("Shopify catalog read failed");
    const page = payload.data.products as { nodes: Product[]; pageInfo: PageInfo };
    for (const product of page.nodes) {
      if (product.variants.pageInfo.hasNextPage) throw new Error("Shopify catalog product exceeds the variant limit");
      for (const variant of product.variants.nodes) {
        const id = numericId(variant.id);
        if (!id) continue;
        const weight = Math.round((variant.weight ?? 0) * (units[variant.weightUnit] ?? 0));
        variants.push({ id, title: `${product.title} · ${variant.title}`, sku: variant.sku,
          grams: weight > 0 ? weight : null, price: variant.price, explorer: /^EXP-/i.test(variant.sku ?? "") });
      }
    }
    after = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null;
  } while (after);
  return { variants: filterCatalog(variants, term), source: "shopify" as const };
}

function cents(money: MoneySet) {
  const { amount, currencyCode } = money.shopMoney;
  if (currencyCode !== "EUR" || !/^\d{1,8}(\.\d{1,2}0*)?$/.test(amount)) throw new Error("Unsupported Shopify shop money");
  const [integer, decimals = ""] = amount.split(".");
  const result = Number(integer) * 100 + Number(decimals.padEnd(2, "0").slice(0, 2));
  if (result > 2_147_483_647) throw new Error("Shopify money exceeds limit");
  return result;
}

export function normalizeOrder(order: ShopifyOrder): Order {
  const successful = order.transactions.filter(tx => tx.status === "SUCCESS" && ["SALE", "CAPTURE"].includes(tx.kind))
    .map(tx => tx.processedAt ?? tx.createdAt).filter((value): value is string => !!value).sort();
  const lastPayment = successful.at(-1);
  const paidAt = lastPayment ? new Date(lastPayment) : null;
  const grossCents = cents(order.totalReceivedSet);
  const netCents = grossCents - cents(order.totalRefundedSet);
  const eligiblePayment = order.test === isSandbox() && !order.cancelledAt && netCents > 0 &&
    ["PAID", "PARTIALLY_REFUNDED", "PARTIALLY_PAID", "PENDING"].includes(order.displayFinancialStatus);
  return {
    id: order.id, name: order.name, createdAt: new Date(order.createdAt), updatedAt: new Date(order.updatedAt),
    paidAt, email: order.email ?? null, customerId: order.customer?.id ?? null, channel: order.sourceName ?? "",
    cancelled: !!order.cancelledAt, financialStatus: order.displayFinancialStatus,
    eligiblePayment, returnPending: ["IN_PROGRESS", "RETURN_REQUESTED", "INSPECTION_COMPLETE", "RETURN_FAILED"].includes(order.returnStatus ?? ""),
    allowsIncrease: ["PAID", "PARTIALLY_REFUNDED"].includes(order.displayFinancialStatus),
    grossCents, netCents: Math.max(0, netCents),
    lines: order.lineItems.nodes.map(line => ({ variantId: line.variant?.id ?? "", sku: line.sku ?? undefined, quantity: line.currentQuantity })),
  };
}

export async function readOrder(id: string): Promise<Order> {
  const data = await adminGraphql(`query RewardsOrder($id: ID!, $after: String) {
    order(id:$id) {
      id name createdAt updatedAt cancelledAt ${flag("SHOPIFY_READ_EMAIL") ? "email" : ""} customer { id } sourceName test displayFinancialStatus returnStatus
      totalReceivedSet { shopMoney { amount currencyCode } }
      totalRefundedSet { shopMoney { amount currencyCode } }
      transactions { kind status processedAt createdAt }
      ${linesFragment()}
    }
  }`, { id, after: null });
  const order: ShopifyOrder | null = data.order;
  if (!order) throw new Error("Shopify order unavailable");
  let info = order.lineItems.pageInfo;
  while (info.hasNextPage) {
    const next = await adminGraphql(`query RewardsLines($id: ID!, $after: String) {
      order(id:$id) { updatedAt ${linesFragment()} }
    }`, { id, after: info.endCursor });
    if (next.order?.updatedAt !== order.updatedAt) throw new Error("Shopify order changed while reading");
    order.lineItems.nodes.push(...next.order.lineItems.nodes);
    info = next.order.lineItems.pageInfo;
  }
  return normalizeOrder(order);
}

export async function changedOrders(from: Date, until: Date, after: string | null) {
  const data = await adminGraphql(`query RewardsReconcile($filter: String!, $after: String) {
    orders(first:50, after:$after, query:$filter, sortKey:UPDATED_AT) {
      nodes { id updatedAt } pageInfo { hasNextPage endCursor }
    }
  }`, { after, filter: `updated_at:>='${from.toISOString()}' updated_at:<='${until.toISOString()}'` });
  return data.orders as { nodes: { id: string; updatedAt: string }[]; pageInfo: PageInfo };
}
