import 'server-only';

import { BOX_NAME, BOX_WEIGHTS, EXPLORER_ID, EXPLORER_PRODUCT_ID, EXTRA_KG_ID, RETURNS_PRODUCT_ID, RETURNS_VARIANTS, SHOPIFY_VARIANTS } from '@/app/config/shopifyProducts';
import type { ShopImage, ShowroomVariant } from '@/app/components/home/types';

type VariantNode = {
  id: string;
  availableForSale: boolean;
  selectedOptions?: { name: string; value: string }[];
  price: { amount: string; currencyCode: string };
  image?: ShopImage | null;
  product: { id?: string; description: string; featuredImage?: ShopImage | null };
};

function storefrontImage(image?: ShopImage | null) {
  if (!image || !URL.canParse(image.url)) return undefined;
  const url = new URL(image.url);
  if (url.origin !== 'https://cdn.shopify.com' || !url.pathname.startsWith('/s/files/1/1016/0468/8210/')) return undefined;
  return { url: url.href, altText: image.altText };
}

async function readVariants(ids: string[]) {
  const domain = process.env.SHOPIFY_STORE_DOMAIN;
  const token = process.env.SHOPIFY_STOREFRONT_TOKEN;
  if (!domain || !token) throw new Error('Catalog unavailable');

  const gid = (id: string) => `gid://shopify/ProductVariant/${id}`;
  const response = await fetch(`https://${domain}/api/${process.env.SHOPIFY_API_VERSION || '2026-10'}/graphql.json`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Shopify-Storefront-Access-Token': token },
    body: JSON.stringify({
      query: `query CommercialCatalog($ids: [ID!]!) {
        nodes(ids: $ids) {
          ... on ProductVariant {
            id availableForSale price { amount currencyCode } image { url altText }
            selectedOptions { name value }
            product { id description featuredImage { url altText } }
          }
        }
      }`,
      variables: { ids: ids.map(gid) },
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error('Catalog unavailable');
  const data = await response.json() as { errors?: unknown[]; data?: { nodes: (VariantNode | null)[] } };
  const nodes = data.data?.nodes;
  if (data.errors?.length || !Array.isArray(nodes)) throw new Error('Catalog unavailable');

  return (id: string, expectedProduct?: string, expectedFormat?: string) => {
    const node = nodes.find(entry => entry?.id === gid(id));
    if (!node || node.price.currencyCode !== 'EUR') return undefined;
    if (expectedProduct && node.product.id !== `gid://shopify/Product/${expectedProduct}`) return undefined;
    if (expectedFormat && node.selectedOptions?.find(option => option.name === 'Formato')?.value !== expectedFormat) return undefined;
    const price = Number(node.price.amount);
    if (!Number.isFinite(price) || price <= 0) return undefined;
    return {
      id, price, available: node.availableForSale === true,
      image: storefrontImage(node.image) ?? storefrontImage(node.product.featuredImage),
      description: node.product.description,
    };
  };
}

export async function getShowroomCatalog(): Promise<ShowroomVariant[]> {
  const read = await readVariants(Object.values(SHOPIFY_VARIANTS.premium));
  return BOX_WEIGHTS.flatMap(kg => {
    const variant = read(SHOPIFY_VARIANTS.premium[kg]);
    return variant ? [{
      ...variant, tier: 'premium' as const, kg, currency: 'EUR' as const, title: `${BOX_NAME} · ${kg} kg`,
    }] : [];
  });
}

export async function getCartOffers() {
  const read = await readVariants([EXTRA_KG_ID, EXPLORER_ID, ...Object.values(RETURNS_VARIANTS)]);
  const offer = (id: string, product?: string, format?: string) => {
    const variant = read(id, product, format);
    if (!variant) return undefined;
    return { id, price: variant.price, available: variant.available, image: variant.image };
  };
  const returns = {
    S: offer(RETURNS_VARIANTS.S, RETURNS_PRODUCT_ID, "S"),
    M: offer(RETURNS_VARIANTS.M, RETURNS_PRODUCT_ID, "M"),
    XL: offer(RETURNS_VARIANTS.XL, RETURNS_PRODUCT_ID, "XL"),
  };
  return { extra: offer(EXTRA_KG_ID), explorer: offer(EXPLORER_ID, EXPLORER_PRODUCT_ID, "Gigante"), returns };
}
