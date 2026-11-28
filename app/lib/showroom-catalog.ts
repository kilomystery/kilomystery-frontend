import 'server-only';
import { BOX_NAME, EXPLORER_ID, EXTRA_KG_ID, SHOPIFY_VARIANTS, type Kg } from '@/app/config/shopifyProducts';
import { isDemo, isSandbox, onlinePreview } from './rewards/environment';
import { demoCatalog } from './rewards/catalog';
import type { ShowroomVariant } from '@/app/components/home/types';

type VariantNode = {
  id: string;
  availableForSale: boolean;
  price: { amount: string; currencyCode: string };
  product: { title: string; description: string };
};

// Use the same Storefront credentials and API version as the existing checkout.
// Only expose the configured Mystery Box variants; never expose the access token.
export async function getShowroomCatalog(): Promise<ShowroomVariant[]> {
  const sandbox = isSandbox();
  if (onlinePreview() && isDemo()) return demoCatalog.flatMap(item => {
    if (!item.sku?.startsWith("PRM-") || !item.grams) return [];
    return [{ tier: "premium", kg: item.grams / 1000 as Kg, id: item.id,
      title: item.title, description: "Prezzo e disponibilità dimostrativi.", price: Number(item.price.amount), currency: "EUR", available: true }];
  });
  if (onlinePreview() && !sandbox) return [];
  const domain = process.env.SHOPIFY_STORE_DOMAIN;
  const token = process.env.SHOPIFY_STOREFRONT_TOKEN;
  if (!domain || !token) throw new Error('Catalog unavailable');
  const preview = sandbox ? JSON.parse(process.env.REWARDS_PREVIEW_VARIANT_IDS || "{}") : null;
  const entries = Object.entries(SHOPIFY_VARIANTS.premium).flatMap(([kg, productionId]) => {
    const id: unknown = sandbox ? preview?.premium?.[kg] ?? preview?.standard?.[kg] : productionId;
    if (typeof id !== "string" || !/^[1-9][0-9]{0,19}$/.test(id)) return [];
    return [{tier:"premium" as const, kg:Number(kg) as Kg, id}];
  });
  if (!entries.length) return [];
  const response = await fetch(`https://${domain}/api/${process.env.SHOPIFY_API_VERSION || '2024-01'}/graphql.json`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Shopify-Storefront-Access-Token': token },
    body: JSON.stringify({
      query: `query ShowroomCatalog($ids: [ID!]!) { nodes(ids: $ids) { ... on ProductVariant { id availableForSale price { amount currencyCode } product { title description } } } }`,
      variables: { ids: entries.map(({ id }) => `gid://shopify/ProductVariant/${id}`) },
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error('Catalog unavailable');
  const data = await response.json() as { errors?: unknown[]; data?: { nodes: (VariantNode | null)[] } };
  if (data.errors?.length || !Array.isArray(data.data?.nodes)) throw new Error('Catalog unavailable');
  return entries.flatMap(entry => {
    const node = data.data!.nodes.find(node => node?.id === `gid://shopify/ProductVariant/${entry.id}`);
    const price = Number(node?.price?.amount);
    // The existing cart totals are EUR; do not silently mislabel a different currency.
    if (!node || !Number.isFinite(price) || price < 0 || node.price.currencyCode !== 'EUR') return [];
    return [{ ...entry, title: `${BOX_NAME} · ${entry.kg} kg`, description: "", price, currency: 'EUR' as const, available: node.availableForSale === true }];
  });
}

export async function getCartOffers() {
  const sandbox = isSandbox();
  const mappings = sandbox ? JSON.parse(process.env.REWARDS_PREVIEW_VARIANT_IDS || "{}") : null;
  const ids = { extra: sandbox ? mappings.extra : EXTRA_KG_ID, explorer: sandbox ? mappings.explorer : EXPLORER_ID };
  if (isDemo()) return Object.fromEntries(Object.entries(ids).flatMap(([key, id]) => {
    const variant = demoCatalog.find(item => item.id === id);
    return variant ? [[key, { id, price: Number(variant.price.amount), available: true }]] : [];
  }));
  if (onlinePreview() && !sandbox) return {};
  const selected = Object.entries(ids).filter(([, id]) => typeof id === "string" && /^[1-9]\d{0,19}$/.test(id));
  if (!selected.length) return {};
  const domain = process.env.SHOPIFY_STORE_DOMAIN, token = process.env.SHOPIFY_STOREFRONT_TOKEN;
  if (!domain || !token) throw new Error("Catalog unavailable");
  const response = await fetch(`https://${domain}/api/${process.env.SHOPIFY_API_VERSION || "2026-07"}/graphql.json`, {
    method: "POST", headers: { "Content-Type":"application/json", "X-Shopify-Storefront-Access-Token":token },
    body: JSON.stringify({ query: `query CartOffers($ids:[ID!]!){ nodes(ids:$ids){ ...on ProductVariant {
      id availableForSale price{amount currencyCode} } } }`,
      variables: { ids:selected.map(([, id])=>`gid://shopify/ProductVariant/${id}`) } }),
    cache:"no-store", signal:AbortSignal.timeout(10000),
  });
  const data = await response.json();
  if (!response.ok || data.errors?.length || !Array.isArray(data.data?.nodes)) throw new Error("Catalog unavailable");
  return Object.fromEntries(selected.flatMap(([key, id], index) => {
    const node = data.data.nodes[index];
    const price = Number(node?.price?.amount);
    return node?.id === `gid://shopify/ProductVariant/${id}` && node.price.currencyCode === "EUR" && Number.isFinite(price) && price > 0
      ? [[key, { id, price, available: node.availableForSale === true }]] : [];
  }));
}
