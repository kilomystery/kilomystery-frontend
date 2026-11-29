import type { Lang } from "@/i18n/lang";

export const returnsName = "Amazon Returns Box";
export const returnsPath = "/amazon-returns-box";

export const returnsFormats = [
  { id: "S", cents: 4990 },
  { id: "M", cents: 9990 },
  { id: "XL", cents: 19990 },
] as const;

export const returnsPreview = () => process.env.VERCEL_ENV === "preview";

export const returnsCopy = {
  it: {
    strip: "NON SOLO PACCHI. ORA ANCHE VERI RESI AMAZON.",
    discover: "Scopri le Amazon Returns Box",
    lead: "Veri resi Amazon non testati, selezionati e confezionati da KiloMystery. Apri un unico scatolone e scopri direttamente prodotti, confezioni originali ed eventuali pacchetti ancora chiusi.",
    difference: "Nelle Mystery Box postali trovi pacchi da aprire uno alla volta. Qui trovi gli articoli direttamente nello scatolone, con eventuali confezioni e pacchetti chiusi.",
    formats: "Scegli il formato", recommended: "Consigliato",
    noOrders: "Anteprima senza acquisti o pagamenti.",
  },
  en: {
    strip: "BEYOND PARCELS. NOW GENUINE AMAZON RETURNS TOO.",
    discover: "Discover the Amazon Returns Box",
    lead: "Genuine, untested Amazon returns selected and packed by KiloMystery. Open one carton to find items, original packaging and occasionally sealed parcels right inside.",
    difference: "In our postal Mystery Boxes, you unwrap parcels one by one. Here, the items are right inside the carton, sometimes in original packaging or sealed parcels.",
    formats: "Choose your format", recommended: "Recommended",
    noOrders: "Preview only. No purchases or payments.",
  },
  es: {
    strip: "MÁS QUE PAQUETES. AHORA TAMBIÉN DEVOLUCIONES REALES DE AMAZON.",
    discover: "Descubre las Amazon Returns Box",
    lead: "Devoluciones reales de Amazon sin probar, seleccionadas y empaquetadas por KiloMystery. Abre una sola caja y encuentra directamente artículos, envases originales y, en ocasiones, paquetes cerrados.",
    difference: "En las Mystery Box postales abres paquetes uno a uno. Aquí encuentras los artículos directamente en la caja, a veces en su envase original o en paquetes cerrados.",
    formats: "Elige el formato", recommended: "Recomendado",
    noOrders: "Vista previa sin compras ni pagos.",
  },
  fr: {
    strip: "PLUS QUE DES COLIS. DÉSORMAIS AUSSI DE VRAIS RETOURS AMAZON.",
    discover: "Découvrez les Amazon Returns Box",
    lead: "De vrais retours Amazon non testés, sélectionnés et emballés par KiloMystery. Ouvrez un seul carton pour y trouver directement des articles, des emballages d’origine et parfois des paquets encore fermés.",
    difference: "Dans les Mystery Boxes postales, vous ouvrez les colis un à un. Ici, les articles se trouvent directement dans le carton, parfois dans leur emballage d’origine ou un paquet fermé.",
    formats: "Choisissez votre format", recommended: "Recommandé",
    noOrders: "Aperçu sans achat ni paiement.",
  },
  de: {
    strip: "MEHR ALS PAKETE. JETZT AUCH ECHTE AMAZON-RETOUREN.",
    discover: "Entdecke die Amazon Returns Box",
    lead: "Echte, ungeprüfte Amazon-Retouren, von KiloMystery ausgewählt und verpackt. Öffne einen Karton und entdecke Artikel, Originalverpackungen und gelegentlich verschlossene Päckchen direkt darin.",
    difference: "Bei unseren Postpaket-Mystery-Boxen öffnest du die Päckchen einzeln. Hier liegen die Artikel direkt im Karton, teilweise in Originalverpackungen oder verschlossenen Päckchen.",
    formats: "Wähle dein Format", recommended: "Empfohlen",
    noOrders: "Vorschau ohne Kauf oder Zahlung.",
  },
} satisfies Record<Lang, {
  strip: string; discover: string; lead: string; difference: string; formats: string;
  recommended: string; noOrders: string;
}>;
