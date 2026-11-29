// app/config/shopifyProducts.ts
export type Kg = 1 | 2 | 3 | 5 | 10;
export type Tier = "standard" | "premium";

export const SHOPIFY_DOMAIN = "https://kilomystery.myshopify.com";

export const SHOPIFY_VARIANTS: Record<Tier, Record<Kg, string>> = {
  standard: {
    1: "52045370360146",
    2: "52045370392914",
    3: "52045370425682",
    5: "52045370458450",
    10: "52045370491218",
  },
  premium: {
    1: "52045402571090",
    2: "52045402603858",
    3: "52045402636626",
    5: "52045402669394",
    10: "52045402702162",
  },
};

export const BOX_NAME = "KiloMystery Box";
export const BOX_WEIGHTS: Kg[] = [1, 2, 3, 5, 10];
export const EXPLORER_ID = "52089141363026";
// The existing extra attached to the surviving product carries this SKU in Shopify.
export const EXTRA_KG_ID = "52089042993490";
export const EXTRA_KG_SKU = "UP-STD-1KG";
export const LEGACY_EXTRA_ID = "52089042567506";
export const LEGACY_BOX_IDS = new Set<string>(Object.values(SHOPIFY_VARIANTS.standard));

export function isRetiredVariant(id: string) {
  return id === LEGACY_EXTRA_ID || LEGACY_BOX_IDS.has(id);
}

export const POSTAL_BOX_IDS = new Set<string>(Object.values(SHOPIFY_VARIANTS.premium));
export const RETURNS_PRODUCT_ID = "11389112615250";
export const EXPLORER_PRODUCT_ID = "10415275245906";
export const RETURNS_VARIANTS = {
  S: "55692128223570",
  M: "55692128256338",
  XL: "55692128289106",
} as const;
export type ReturnsFormat = keyof typeof RETURNS_VARIANTS;
export const PER_BOX_IDS = new Set<string>([EXPLORER_ID, ...Object.values(RETURNS_VARIANTS)]);

export const COMMERCIAL_BOX_IDS = new Set<string>([...POSTAL_BOX_IDS, ...PER_BOX_IDS]);
