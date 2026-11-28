import { getPublicCampaign } from "@/app/lib/rewards/public";
import { localDemo } from "@/app/lib/rewards/environment";
import { demoCatalog } from "@/app/lib/rewards/catalog";

export const dynamic = "force-dynamic";

export async function GET() {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    const campaign = await getPublicCampaign();
    if (!campaign || campaign.state !== "active") return Response.json({ variants: [] }, { headers });
    if (campaign.simulation && !localDemo()) return Response.json({ simulation: true,
      variants: demoCatalog.filter(row => Object.hasOwn(campaign.variants, row.id))
        .map(row => ({ id: row.id, price: Number(row.price.amount), available: true })),
    }, { headers });
    const domain = process.env.SHOPIFY_STORE_DOMAIN;
    const token = process.env.SHOPIFY_STOREFRONT_TOKEN;
    const ids = Object.keys(campaign.variants).filter(id => /^\d{1,20}$/.test(id));
    if (!ids.length) return Response.json({ variants: [] }, { headers });
    if (!domain || !token || !/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(domain)) throw new Error();
    const shopify = new URL(`https://${domain}/api/${process.env.SHOPIFY_API_VERSION || "2026-07"}/graphql.json`);
    const variants = [];
    for (let offset = 0; offset < ids.length; offset += 100) {
      const result = await fetch(shopify, {
        method: "POST", cache: "no-store", signal: AbortSignal.timeout(7000),
        headers: { "Content-Type": "application/json", "X-Shopify-Storefront-Access-Token": token },
        body: JSON.stringify({
          query: `query RewardsPrices($ids: [ID!]!) { nodes(ids: $ids) { ... on ProductVariant {
            id availableForSale price { amount currencyCode } product { title description }
          } } }`,
          variables: { ids: ids.slice(offset, offset + 100).map(id => `gid://shopify/ProductVariant/${id}`) },
        }),
      });
      const data = await result.json();
      if (!result.ok || data.errors || !Array.isArray(data.data?.nodes)) throw new Error();
      for (const node of data.data.nodes) {
        const id = node?.id?.split("/").pop();
        const amount = node?.price?.amount;
        const price = typeof amount === "string" && amount.trim() ? Number(amount) : NaN;
        if (!id || !Object.hasOwn(campaign.variants, id) || node.price?.currencyCode !== "EUR" || !Number.isFinite(price) || price < 0) continue;
        variants.push({ id, price, available: node.availableForSale === true });
      }
    }
    return Response.json({ variants, simulation: !!campaign.simulation }, { headers });
  } catch {
    return Response.json({ error: "Prezzi Shopify temporaneamente non disponibili." }, { status: 503, headers });
  }
}
