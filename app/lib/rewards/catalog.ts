import { BOX_NAME, EXTRA_KG_ID, EXTRA_KG_SKU, SHOPIFY_VARIANTS } from "../../config/shopifyProducts";

export type RewardsCatalogVariant = {
  id: string;
  title: string;
  sku: string | null;
  grams: number | null;
  price: { amount: string; currencyCode: string };
  explorer: boolean;
};

const boxSizes = [1, 2, 3, 5, 10] as const;
const prices = {
  premium: ["28.90", "54.80", "78.00", "122.50", "239.00"],
};

// Storefront catalog verified on 2026-11-28. The protected demo needs no live Shopify credentials.
export const demoCatalog: RewardsCatalogVariant[] = [
  ...boxSizes.map((kg, index) => ({
    id: SHOPIFY_VARIANTS.premium[kg], title: `${BOX_NAME} · ${kg} kg`, sku: `PRM-${kg}KG`, grams: kg * 1000,
    price: { amount: prices.premium[index], currencyCode: "EUR" }, explorer: false,
  })),
  { id: EXTRA_KG_ID, title: "Extra 1 kg · solo carrello", sku: EXTRA_KG_SKU, grams: 1000,
    price: { amount: "21.90", currencyCode: "EUR" }, explorer: false },
  { id: "52089141363026", title: "Explorer · 15 kg + 1 kg omaggio", sku: "EXP-15KG", grams: 15000,
    price: { amount: "329.90", currencyCode: "EUR" }, explorer: true },
];

export function filterCatalog(variants: RewardsCatalogVariant[], search: string) {
  const term = search.trim().toLowerCase();
  return variants.filter(variant => [variant.title, variant.sku, variant.id].some(value => value?.toLowerCase().includes(term)));
}
