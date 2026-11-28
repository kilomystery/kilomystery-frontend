import 'server-only';
import { SHOPIFY_VARIANTS, type Tier, type Kg } from '@/app/config/shopifyProducts';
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
    if (item.explorer || !item.grams) return [];
    return [{ tier: item.sku?.startsWith("PRM-") ? "premium" : "standard", kg: item.grams / 1000 as Kg, id: item.id,
      title: item.title, description: "Prezzo e disponibilità dimostrativi.", price: Number(item.price.amount), currency: "EUR", available: true }];
  });
  if (onlinePreview() && !sandbox) return [];
  const domain = process.env.SHOPIFY_STORE_DOMAIN;
  const token = process.env.SHOPIFY_STOREFRONT_TOKEN;
  if (!domain || !token) throw new Error('Catalog unavailable');
  const preview = sandbox ? JSON.parse(process.env.REWARDS_PREVIEW_VARIANT_IDS || "{}") : null;
  const entries = (Object.keys(SHOPIFY_VARIANTS) as Tier[]).flatMap(tier =>
    Object.entries(SHOPIFY_VARIANTS[tier]).flatMap(([kg, productionId]) => {
      const id: unknown = sandbox ? preview?.[tier]?.[kg] : productionId;
      if (typeof id !== "string" || !/^[1-9][0-9]{0,19}$/.test(id)) return [];
      return [{tier,kg:Number(kg) as Kg,id}];
    })
  );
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
    return [{ ...entry, title: node.product.title, description: node.product.description, price, currency: 'EUR' as const, available: node.availableForSale === true }];
  });
}
