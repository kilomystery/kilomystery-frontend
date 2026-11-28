import { BOX_NAME, BOX_WEIGHTS } from "@/app/config/shopifyProducts";

export function boxCollectionJsonLd(siteUrl: string, lang: string) {
  return { "@context": "https://schema.org", "@type": "ItemList", name: BOX_NAME,
    numberOfItems: BOX_WEIGHTS.length,
    itemListElement: BOX_WEIGHTS.map((weight, index) => ({ "@type": "ListItem", position: index + 1,
      name: `${BOX_NAME} · ${weight} kg`, url: `${siteUrl}/${lang}/products#buy-${weight}` })) };
}
