// app/[lang]/products/page.tsx
"use client";

/* eslint-disable react/no-unescaped-entities */

import { CANONICAL_SITE_URL } from "@/src/seo/site";
import { RETURNS_SUMMARY } from "@/app/lib/consumer-returns";
import Header from "../../components/Header";
import type { ShowroomVariant } from "@/app/components/home/types";
import { BOX_NAME } from "@/app/config/shopifyProducts";
import { useEffect, useMemo, useState, use } from "react";
import Footer from "../../components/Footer";
import { experienceCopy } from "@/app/components/experiences/copy";
import { CatalogExperiences } from "@/app/components/experiences/CatalogExperiences";
import { postalOffers } from "@/app/components/experiences/CommercialProduct";
import { MysteryPackage } from "../../components/home/MysteryPackage";
import SectionInsideBox from "../../components/SectionInsideBox";

import { Lang, normalizeLang } from "@/i18n/lang";


type CopyKey =
  | "heroTitleHighlight"
  | "heroTitleRest"
  | "heroSubtitle1"
  | "heroSubtitle2"
  | "trustShippingTitle"
  | "trustShippingText"
  | "trustPaymentsTitle"
  | "trustPaymentsText"
  | "trustSupportTitle"
  | "trustSupportText"
  | "returnTitle"
  | "returnText"
  | "returnCta"
  | "bullets1"
  | "bullets2"
  | "bullets3"
  | "bullets4"
  | "addToCart"
  | "seoCtaTitle"
  | "seoCtaText"
  | "seoCtaPrimary"
  | "seoCtaSecondary"
  | "seoCtaTertiary"
  | "lostParcelsTitle"
  | "lostParcelsText"
  | "lostParcelsPrimary"
  | "lostParcelsSecondary"
  | "lostParcelsTertiary"
  | "lostParcelsQuaternary";

type CopyPerLang = Record<CopyKey, string>;

const PRODUCTS_COPY: Record<Lang, CopyPerLang> = {
  it: {
    heroTitleHighlight: "Pesa il mistero",
    heroTitleRest: "e spacchetta la sorpresa",
    heroSubtitle1:
      "KiloMystery Box, da 1 a 10 kg: decidi quanto intensa sarà la tua sessione di unboxing. Ogni box è selezionata, sigillata e collegata a un lotto reale.",
    heroSubtitle2:
      "Non vendiamo “valore garantito”, ma un'esperienza di sorpresa che recupera pacchi esistenti e riduce sprechi e CO₂ lungo la filiera.",

    trustShippingTitle: "Spedizione",
    trustShippingText:
      "Spediamo in tutta Europa con tracking attivo. Tempi medi 48–72h. Spedizione gratuita per ordini superiori a 100€.",
    trustPaymentsTitle: "Pagamenti sicuri",
    trustPaymentsText: "Paghi tramite provider affidabili, con riepilogo completo via email.",
    trustSupportTitle: "Assistenza",
    trustSupportText: "Supporto diretto via email: nessun call center impersonale.",

    lostParcelsTitle: "Vendita pacchi smarriti online",
    lostParcelsText:
      "Stai cercando “vendita pacchi smarriti”? Abbiamo una guida completa e la pagina di acquisto dedicata: formati 1–10 kg, KiloMystery Box, contenuto variabile (sorpresa) e processi trasparenti.",
    lostParcelsPrimary: "Vai a Vendita Pacchi Smarriti",
    lostParcelsSecondary: "Come funziona",
    lostParcelsTertiary: "Spedizioni",
    lostParcelsQuaternary: "Resi",


    returnTitle: "Politica resi",
    returnText: RETURNS_SUMMARY.it,
    returnCta: "Leggi la policy completa",


    bullets1: "Contenuto misto e misterioso da lotti reali.",
    bullets2: "Peso netto con tolleranza ±3% su ogni box.",
    bullets3: "Sigillo con ID lotto e data di preparazione.",
    bullets4: "Nessun prodotto illegale o vietato.",

    addToCart: "Aggiungi al carrello",



    seoCtaTitle: "Cerchi una Mystery Box?",
    seoCtaText:
      "Scopri la nostra guida completa: cos’è una mystery box, come funziona, cosa aspettarsi e come scegliere il peso.",
    seoCtaPrimary: "Vai alla pagina Mystery Box",
    seoCtaSecondary: "Come funziona",
    seoCtaTertiary: "FAQ",
  },

  en: {
    heroTitleHighlight: "Weigh the mystery",
    heroTitleRest: "and unbox the surprise",
    heroSubtitle1:
      "KiloMystery Box, from 1 to 10 kg: you decide how intense your unboxing session will be. Each box is selected, sealed and linked to a real batch.",
    heroSubtitle2:
      "We don’t sell “guaranteed value”, but a surprise experience that gives a second life to existing parcels and reduces waste and CO₂ in the logistics chain.",

    trustShippingTitle: "Shipping",
    trustShippingText:
      "We ship across Europe with active tracking. Average delivery time 48–72h. Free shipping on orders over €100.",
    trustPaymentsTitle: "Secure payments",
    trustPaymentsText:
      "Payments are processed via trusted providers, with a full order summary sent by email.",
    trustSupportTitle: "Support",
    trustSupportText: "Direct support via email: no anonymous call centers.",

    lostParcelsTitle: "Buy lost parcels online",
    lostParcelsText:
      "Looking for “lost parcels for sale”? Visit our dedicated page: KiloMystery Box, 1–10 kg formats, variable surprise contents, and transparent processes.",
    lostParcelsPrimary: "Open Lost Parcels page",
    lostParcelsSecondary: "How it works",
    lostParcelsTertiary: "Shipping",
    lostParcelsQuaternary: "Returns",


    returnTitle: "Return policy",
    returnText: RETURNS_SUMMARY.en,
    returnCta: "Read the full policy",


    bullets1: "Mixed and mysterious content from real lots.",
    bullets2: "Net weight with ±3% tolerance on every box.",
    bullets3: "Seal with batch ID and preparation date.",
    bullets4: "No illegal or prohibited products.",

    addToCart: "Add to cart",



    seoCtaTitle: "Looking for a Mystery Box?",
    seoCtaText:
      "Read our complete guide: what a mystery box is, how it works, what to expect, and how to choose a weight.",
    seoCtaPrimary: "Open the Mystery Box page",
    seoCtaSecondary: "How it works",
    seoCtaTertiary: "FAQ",
  },

  es: {
    heroTitleHighlight: "Pesa el misterio",
    heroTitleRest: "y abre la sorpresa",
    heroSubtitle1:
      "KiloMystery Box, de 1 a 10 kg: tú decides cuán intensa será tu sesión de unboxing. Cada caja está seleccionada, precintada y vinculada a un lote real.",
    heroSubtitle2:
      "No vendemos “valor garantizado”, sino una experiencia de sorpresa que da una segunda vida a paquetes existentes y reduce residuos y CO₂.",

    trustShippingTitle: "Envío",
    trustShippingText:
      "Enviamos a toda Europa con seguimiento activo. Plazos medios de entrega 48–72h. Envío gratis en pedidos superiores a 100€.",
    trustPaymentsTitle: "Pagos seguros",
    trustPaymentsText:
      "Pagas a través de proveedores fiables, con un resumen completo del pedido por email.",
    trustSupportTitle: "Soporte",
    trustSupportText: "Soporte directo por email: sin call centers anónimos.",

    lostParcelsTitle: "Comprar paquetes perdidos online",
    lostParcelsText:
      "¿Buscas “venta de paquetes perdidos”? Visita la página dedicada: KiloMystery Box, formatos 1–10 kg, contenido sorpresa variable y procesos transparentes.",
    lostParcelsPrimary: "Abrir Paquetes Perdidos",
    lostParcelsSecondary: "Cómo funciona",
    lostParcelsTertiary: "Envíos",
    lostParcelsQuaternary: "Devoluciones",


    returnTitle: "Política de devoluciones",
    returnText: RETURNS_SUMMARY.es,
    returnCta: "Leer la política completa",


    bullets1: "Contenido mixto y misterioso procedente de lotes reales.",
    bullets2: "Peso neto con una tolerancia de ±3%.",
    bullets3: "Precinto con ID de lote y fecha de preparación.",
    bullets4: "Ningún producto ilegal o prohibido.",

    addToCart: "Añadir al carrito",



    seoCtaTitle: "¿Buscas una Mystery Box?",
    seoCtaText:
      "Lee nuestra guía completa: qué es una mystery box, cómo funciona, qué esperar y cómo elegir el peso.",
    seoCtaPrimary: "Abrir la página Mystery Box",
    seoCtaSecondary: "Cómo funciona",
    seoCtaTertiary: "FAQ",
  },

  fr: {
    heroTitleHighlight: "Pèse le mystère",
    heroTitleRest: "et déballe la surprise",
    heroSubtitle1:
      "KiloMystery Box, de 1 à 10 kg : tu choisis l’intensité de ton unboxing. Chaque box est sélectionnée, scellée et liée à un lot réel.",
    heroSubtitle2:
      "Nous ne vendons pas une “valeur garantie”, mais une expérience de surprise qui donne une seconde vie à des colis existants et réduit les déchets et le CO₂.",

    trustShippingTitle: "Livraison",
    trustShippingText:
      "Livraison dans toute l’Europe avec suivi. Délais moyens 48–72h. Livraison gratuite dès 100€ d’achat.",
    trustPaymentsTitle: "Paiements sécurisés",
    trustPaymentsText:
      "Paiements gérés via des prestataires de confiance, avec récapitulatif complet envoyé par email.",
    trustSupportTitle: "Support",
    trustSupportText: "Support direct par email : aucun call center anonyme.",

    lostParcelsTitle: "Acheter des colis perdus en ligne",
    lostParcelsText:
      "Tu cherches “vente de colis perdus” ? Consulte la page dédiée : KiloMystery Box, formats 1–10 kg, contenu surprise variable et processus transparents.",
    lostParcelsPrimary: "Ouvrir Colis Perdus",
    lostParcelsSecondary: "Comment ça marche",
    lostParcelsTertiary: "Livraison",
    lostParcelsQuaternary: "Retours",


    returnTitle: "Politique de retours",
    returnText: RETURNS_SUMMARY.fr,
    returnCta: "Lire la politique complète",


    bullets1: "Contenu mixte issu de lots réels.",
    bullets2: "Poids net avec une tolérance de ±3%.",
    bullets3: "Scellé avec ID de lot et date.",
    bullets4: "Aucun produit illégal ou interdit.",

    addToCart: "Ajouter au panier",



    seoCtaTitle: "Tu cherches une Mystery Box ?",
    seoCtaText:
      "Découvre notre guide complet : définition, fonctionnement, attentes réalistes, et comment choisir le poids.",
    seoCtaPrimary: "Ouvrir la page Mystery Box",
    seoCtaSecondary: "Comment ça marche",
    seoCtaTertiary: "FAQ",
  },

  de: {
    heroTitleHighlight: "Wiege das Geheimnis",
    heroTitleRest: "und pack die Überraschung aus",
    heroSubtitle1:
      "KiloMystery Box, von 1 bis 10 kg: Du entscheidest, wie intensiv dein Unboxing wird. Jede Box wird ausgewählt, versiegelt und einem echten Posten zugeordnet.",
    heroSubtitle2:
      "Wir verkaufen keinen „garantierten Wert“, sondern ein Überraschungserlebnis, das bestehenden Paketen ein zweites Leben gibt und Abfall sowie CO₂ reduziert.",

    trustShippingTitle: "Versand",
    trustShippingText:
      "Versand in ganz Europa mit Sendungsverfolgung. Durchschnittliche Lieferzeit 48–72h. Kostenloser Versand ab 100€ Bestellwert.",
    trustPaymentsTitle: "Sichere Zahlungen",
    trustPaymentsText:
      "Zahlungen über vertrauenswürdige Anbieter, mit vollständiger Bestellübersicht per E-Mail.",
    trustSupportTitle: "Support",
    trustSupportText: "Direkter Support per E-Mail – kein anonymes Callcenter.",

    lostParcelsTitle: "Verlorene Pakete online kaufen",
    lostParcelsText:
      "Suchst du nach „verlorene Pakete kaufen“? Öffne die Seite: KiloMystery Box, 1–10 kg Formate, variabler Überraschungsinhalt und transparente Prozesse.",
    lostParcelsPrimary: "Verlorene Pakete öffnen",
    lostParcelsSecondary: "So funktioniert’s",
    lostParcelsTertiary: "Versand",
    lostParcelsQuaternary: "Rückgabe",


    returnTitle: "Rückgabebedingungen",
    returnText: RETURNS_SUMMARY.de,
    returnCta: "Vollständige Richtlinien lesen",


    bullets1: "Gemischter Inhalt aus echten Posten.",
    bullets2: "Nettogewicht mit ±3% Toleranz.",
    bullets3: "Siegel mit Posten-ID und Datum.",
    bullets4: "Keine illegalen oder verbotenen Produkte.",

    addToCart: "In den Warenkorb",



    seoCtaTitle: "Suchst du eine Mystery Box?",
    seoCtaText:
      "Lies unseren Guide: Was ist eine Mystery Box, wie funktioniert’s, was ist realistisch zu erwarten und wie du das Gewicht wählst.",
    seoCtaPrimary: "Zur Mystery-Box-Seite",
    seoCtaSecondary: "So funktioniert’s",
    seoCtaTertiary: "FAQ",
  },
};

export default function ProductsPage(props: { params: Promise<{ lang: string }> }) {
  const params = use(props.params);
  const lang: Lang = normalizeLang(params?.lang);
  const t = PRODUCTS_COPY[lang] ?? PRODUCTS_COPY.it;
  const [variants, setVariants] = useState<ShowroomVariant[]>([]);
  useEffect(() => {
    let alive=true;
    void postalOffers().then(data=>{if(alive)setVariants(data);}).catch(()=>{});
    return ()=>{alive=false;};
  }, []);

  const siteUrl = CANONICAL_SITE_URL;
  const pageUrl = `${siteUrl}/${lang}/products`;
  const productJsonLd = {
    "@context": "https://schema.org", "@type": "Product", name: BOX_NAME, url: pageUrl,
    brand: { "@type": "Brand", name: "KiloMystery" },
    ...(variants.length > 0 && { offers: variants.map(variant => ({
      "@type": "Offer", url: `${pageUrl}#buy-${variant.kg}`, price: variant.price.toFixed(2), priceCurrency: "EUR",
      availability: `https://schema.org/${variant.available ? "InStock" : "OutOfStock"}`,
    })) }),
  };

  const webPageJsonLd = useMemo(
    () => ({
      "@context": "https://schema.org",
      "@type": "WebPage",
      name:
        lang === "it"
          ? "Mystery Box e Mystery Box al Kg | KiloMystery"
          : lang === "en"
          ? "Mystery Boxes & Mystery Boxes by the Kilo | KiloMystery"
          : lang === "es"
          ? "Mystery Boxes y Mystery Box por Kilo | KiloMystery"
          : lang === "fr"
          ? "Mystery Boxes et Mystery Box au Kilo | KiloMystery"
          : "Mystery Boxen & Mystery Box pro Kilo | KiloMystery",
      url: pageUrl,
      isPartOf: { "@type": "WebSite", name: "KiloMystery", url: siteUrl },
    }),
    [lang, pageUrl, siteUrl]
  );

  const breadcrumbJsonLd = useMemo(
    () => ({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "KiloMystery",
          item: `${siteUrl}/${lang}`,
        },
        {
          "@type": "ListItem",
          position: 2,
          name:
            lang === "it"
              ? "Prodotti"
              : lang === "en"
              ? "Products"
              : lang === "es"
              ? "Productos"
              : lang === "fr"
              ? "Produits"
              : "Produkte",
          item: pageUrl,
        },
      ],
    }),
    [lang, pageUrl, siteUrl]
  );

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webPageJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />
      <Header lang={lang} />

      <main className="container py-10 mb-16 space-y-10">
        <section className="km-catalog-hero">
          <header className="space-y-4">
            <p className="section-kicker">{experienceCopy[lang].collection}</p>
            <h1 className="text-3xl md:text-4xl font-extrabold">
              <span className="bg-gradient-to-r from-[#7A20FF] via-white to-[#20D27A] bg-clip-text text-transparent">
                {t.heroTitleHighlight}
              </span>{" "}
              <span className="brand-text">{t.heroTitleRest}</span>
            </h1>

            <p className="text-white/70">{t.heroSubtitle1}</p>
            <p className="text-white/70">{t.heroSubtitle2}</p>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <a href="#esperienze" className="btn btn-brand px-5 py-2">
                {experienceCopy[lang].catalog} ↗
              </a>
              <a href={`/${lang}/how-it-works`} className="btn btn-ghost px-5 py-2">
                {t.seoCtaSecondary}
              </a>
              <a href={`/${lang}/faq`} className="btn btn-ghost px-5 py-2">
                {t.seoCtaTertiary}
              </a>
            </div>
          </header>
          <div className="km-catalog-visual" aria-hidden="true"><MysteryPackage /></div>
        </section>

        <CatalogExperiences lang={lang} variants={variants}/>

        <section className="grid gap-3 md:grid-cols-3 text-sm">
          <div className="card p-3 space-y-1">
            <p className="text-xs uppercase tracking-[.16em] text-emerald-300/80">🚚 {t.trustShippingTitle}</p>
            <p className="text-white/80">{t.trustShippingText}</p>
          </div>
          <div className="card p-3 space-y-1">
            <p className="text-xs uppercase tracking-[.16em] text-emerald-300/80">💳 {t.trustPaymentsTitle}</p>
            <p className="text-white/80">{t.trustPaymentsText}</p>
          </div>
          <div className="card p-3 space-y-1">
            <p className="text-xs uppercase tracking-[.16em] text-emerald-300/80">🤝 {t.trustSupportTitle}</p>
            <p className="text-white/80">{t.trustSupportText}</p>
          </div>
        </section>

        <section className="card p-5 md:p-6 bg-gradient-to-br from-white/[0.04] via-[#111827]/60 to-white/[0.06]">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-2">
              <h2 className="text-xl md:text-2xl font-extrabold">{t.lostParcelsTitle}</h2>
              <p className="text-white/70 text-sm md:text-base max-w-2xl">{t.lostParcelsText}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a href={`/${lang}/pacchi-smarriti`} className="btn btn-brand px-5 py-2">
                {t.lostParcelsPrimary}
              </a>
              <a href={`/${lang}/how-it-works`} className="btn btn-ghost px-5 py-2">
                {t.lostParcelsSecondary}
              </a>
              <a href={`/${lang}/policy/shipping`} className="btn btn-ghost px-5 py-2">
                {t.lostParcelsTertiary}
              </a>
              <a href={`/${lang}/policy/returns`} className="btn btn-ghost px-5 py-2">
                {t.lostParcelsQuaternary}
              </a>
            </div>
          </div>
        </section>

        <section className="card p-5 md:p-6 bg-gradient-to-br from-white/[0.04] via-[#111827]/60 to-white/[0.06]">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-2">
              <h2 className="text-xl md:text-2xl font-extrabold">{t.seoCtaTitle}</h2>
              <p className="text-white/70 text-sm md:text-base max-w-2xl">{t.seoCtaText}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a href={`/${lang}/mystery-box`} className="btn btn-brand px-5 py-2">
                {t.seoCtaPrimary}
              </a>
              <a href={`/${lang}/how-it-works`} className="btn btn-ghost px-5 py-2">
                {t.seoCtaSecondary}
              </a>
            </div>
          </div>
        </section>


        <SectionInsideBox lang={lang} />

        <section id="policy" className="card">
          <h3 className="text-xl font-extrabold mb-2">{t.returnTitle}</h3>
          <p className="text-white/70 text-sm md:text-base">{t.returnText}</p>
          <a href={`/${lang}/policy/returns`} className="btn btn-ghost mt-3 inline-flex">
            {t.returnCta}
          </a>
        </section>
      </main>

      <Footer lang={lang} />
    </>
  );
}
