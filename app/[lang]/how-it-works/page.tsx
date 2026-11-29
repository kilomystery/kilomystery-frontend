/* eslint-disable react/no-unescaped-entities */
import HowItWorksScroll from "@/app/components/HowItWorksScroll";
import Header from "@/app/components/Header";
import type { Metadata } from "next";
import { getPageMetadata } from "@/src/seo/meta";
import Footer from "@/app/components/Footer";
import { Lang, normalizeLang } from "@/i18n/lang";

type CopyKey =
  | "kicker"
  | "title"
  | "subtitle"
  | "trustTitle"
  | "trustP1"
  | "trustP2"
  | "trustBullet1"
  | "trustBullet2"
  | "trustBullet3"
  | "ctaPrimary"
  | "ctaSecondary";

type CopyPerLang = Record<CopyKey, string>;

const HOW_COPY: Record<Lang, CopyPerLang> = {
  it: {
    kicker: "How it works",
    title: "Come funziona KiloMystery",
    subtitle:
      "Scegli fra KiloMystery Box, Amazon Returns Box ed Explorer Edition, poi aggiungi al carrello il formato che preferisci.",






    trustTitle: "Trasparenza, tracciabilità e sostenibilità",
    trustP1:
      "Ogni box nasce da un lotto reale: non inventiamo il contenuto, lo recuperiamo. Per questo su ogni box trovi un'etichetta con ID lotto e data di preparazione.",
    trustP2:
      "Recuperare pacchi già esistenti significa meno sprechi e meno CO₂ rispetto a produrre e spedire sempre merce nuova.",

    trustBullet1: "Per KiloMystery Box il peso netto ha una tolleranza verificata del ±3%.",
    trustBullet2:
      "Sigillo anti-manomissione e ID lotto stampato in etichetta.",
    trustBullet3:
      "Nessun prodotto illegale o vietato: i contenuti sono sempre legali.",

    ctaPrimary: "Vai ai prodotti",
    ctaSecondary: "Scopri le spedizioni",
  },

  en: {
    kicker: "How it works",
    title: "How KiloMystery works",
    subtitle:
      "Choose from KiloMystery Box, Amazon Returns Box and Explorer Edition, then add your preferred format to the cart.",






    trustTitle: "Transparency, traceability and sustainability",
    trustP1:
      "Every box starts from a real batch: we don’t invent the content, we recover it. That’s why each box has a label with batch ID and preparation date.",
    trustP2:
      "Recovering existing parcels means less waste and less CO₂ compared to constantly producing and shipping new goods.",

    trustBullet1: "KiloMystery Box has a verified net-weight tolerance of ±3%.",
    trustBullet2:
      "Tamper-evident seal and printed batch ID on each label.",
    trustBullet3:
      "No illegal or prohibited items: contents are always legal.",

    ctaPrimary: "Go to products",
    ctaSecondary: "See shipping info",
  },

  es: {
    kicker: "How it works",
    title: "Cómo funciona KiloMystery",
    subtitle:
      "Elige entre KiloMystery Box, Amazon Returns Box y Explorer Edition y añade tu formato al carrito.",






    trustTitle: "Transparencia, trazabilidad y sostenibilidad",
    trustP1:
      "Cada caja nace de un lote real: no inventamos el contenido, lo recuperamos. Por eso en cada caja verás una etiqueta con ID de lote y fecha de preparación.",
    trustP2:
      "Recuperar paquetes ya existentes significa menos residuos y menos CO₂ en comparación con producir y enviar siempre mercancía nueva.",

    trustBullet1: "KiloMystery Box tiene una tolerancia verificada del ±3 % en el peso neto.",
    trustBullet2:
      "Precinto contra manipulaciones e ID de lote impreso en la etiqueta.",
    trustBullet3:
      "Ningún producto ilegal o prohibido: el contenido siempre es legal.",

    ctaPrimary: "Ir a los productos",
    ctaSecondary: "Ver información de envío",
  },

  fr: {
    kicker: "How it works",
    title: "Comment fonctionne KiloMystery",
    subtitle:
      "Choisis entre KiloMystery Box, Amazon Returns Box et Explorer Edition, puis ajoute ton format au panier.",






    trustTitle: "Transparence, traçabilité et durabilité",
    trustP1:
      "Chaque box part d’un lot réel : nous n’inventons pas le contenu, nous le récupérons. C’est pourquoi tu trouves sur chaque box une étiquette avec ID de lot et date de préparation.",
    trustP2:
      "Récupérer des colis existants, c’est moins de gaspillage et moins de CO₂ que produire et expédier sans cesse de nouveaux produits.",

    trustBullet1:
      "Le poids net de KiloMystery Box a une tolérance vérifiée de ±3 %.",
    trustBullet2:
      "Scellé inviolable et ID de lot imprimé sur l’étiquette.",
    trustBullet3:
      "Aucun produit illégal ou interdit : le contenu reste toujours légal.",

    ctaPrimary: "Voir les produits",
    ctaSecondary: "Voir les infos livraison",
  },

  de: {
    kicker: "How it works",
    title: "So funktioniert KiloMystery",
    subtitle:
      "Wähle KiloMystery Box, Amazon Returns Box oder Explorer Edition und lege dein Format in den Warenkorb.",






    trustTitle: "Transparenz, Nachverfolgbarkeit und Nachhaltigkeit",
    trustP1:
      "Jede Box basiert auf einem echten Posten: Wir erfinden den Inhalt nicht, wir retten ihn. Deshalb findest du auf jeder Box ein Etikett mit Posten-ID und Vorbereitungsdatum.",
    trustP2:
      "Das Retten vorhandener Pakete bedeutet weniger Müll und weniger CO₂ im Vergleich zur ständigen Neuproduktion und zum Versand neuer Ware.",

    trustBullet1:
      "Für KiloMystery Box gilt eine geprüfte Nettogewichtstoleranz von ±3 %.",
    trustBullet2:
      "Manipulationssicheres Siegel und aufgedruckte Posten-ID auf dem Etikett.",
    trustBullet3:
      "Keine illegalen oder verbotenen Produkte: der Inhalt bleibt immer legal.",

    ctaPrimary: "Zu den Produkten",
    ctaSecondary: "Versandinfos ansehen",
  },
};
const BOX_CONTENTS = {
  it: ["Cosa puoi trovare dentro le box", "Articoli assortiti da pacchi smarriti, resi non reclamati e stock di magazzino. Il contenuto varia da lotto a lotto e può includere elettronica, accessori, abbigliamento o prodotti per la casa."],
  en: ["What you can find inside", "Assorted items from lost parcels, unclaimed returns and warehouse stock. Contents vary by batch and may include electronics, accessories, clothing or home goods."],
  es: ["Qué puedes encontrar dentro", "Artículos variados de paquetes perdidos, devoluciones no reclamadas y stock de almacén. El contenido cambia según el lote y puede incluir electrónica, accesorios, ropa o artículos para el hogar."],
  fr: ["Ce que tu peux trouver à l’intérieur", "Des articles assortis issus de colis perdus, de retours non réclamés et de stocks. Le contenu varie selon le lot et peut inclure de l’électronique, des accessoires, des vêtements ou des articles pour la maison."],
  de: ["Was in den Boxen stecken kann", "Gemischte Artikel aus verlorenen Paketen, nicht abgeholten Retouren und Lagerbeständen. Der Inhalt variiert je nach Posten und kann Elektronik, Zubehör, Kleidung oder Haushaltswaren umfassen."],
} satisfies Record<Lang, [string, string]>;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const resolved = await params;
  const lang: Lang = normalizeLang(resolved?.lang);
  return getPageMetadata(lang, "how");
}

export default async function HowItWorks({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const resolved = await params;
  const lang: Lang = normalizeLang(resolved?.lang);
  const t = HOW_COPY[lang] ?? HOW_COPY.it;

  return (
    <>
      <Header lang={lang} />

      <main className="container py-10 space-y-10">
        {/* HERO colorato */}
        <section className="rounded-2xl border border-white/10 bg-gradient-to-b from-white/5 to-transparent p-6 md:p-8">
          <header className="text-center space-y-3 max-w-2xl mx-auto">
            <div className="section-kicker">{t.kicker}</div>
            <h1 className="text-4xl md:text-5xl font-extrabold">
              <span className="bg-gradient-to-r from-[#7A20FF] via-white to-[#20D27A] bg-clip-text text-transparent">
                {t.title}
              </span>
            </h1>
            <p className="text-white/70">{t.subtitle}</p>
          </header>
        </section>

        <HowItWorksScroll lang={lang} />

        <section className="card space-y-3">
          <h2 className="text-2xl font-extrabold">{BOX_CONTENTS[lang][0]}</h2>
          <p className="text-white/75">{BOX_CONTENTS[lang][1]}</p>
        </section>

        {/* Trasparenza & green */}
        <section className="card space-y-3">
          <h2 className="text-2xl font-extrabold flex items-center gap-2">
            <span>🌍</span>
            <span>{t.trustTitle}</span>
          </h2>
          <p className="text-white/80 text-sm md:text-base">{t.trustP1}</p>
          <p className="text-white/70 text-sm md:text-base">{t.trustP2}</p>
          <ul className="list-disc ps-5 space-y-1 text-white/70 text-sm">
            <li>{t.trustBullet1}</li>
            <li>{t.trustBullet2}</li>
            <li>{t.trustBullet3}</li>
          </ul>
        </section>

        {/* CTA finale doppia */}
        <section className="flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
          <div className="space-y-1">
            <p className="text-sm text-white/60">
              💡
              {lang === "it"
                ? " Quale box sceglierai?"
                : lang === "en"
                ? " Which box will you choose?"
                : lang === "es"
                ? " ¿Qué caja eliges?"
                : lang === "fr"
                ? " Quelle box choisiras-tu ?"
                : " Welche Box wählst du?"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href={`/${lang}/products`} className="btn btn-brand btn-lg">
              {t.ctaPrimary}
            </a>
            <a
              href={`/${lang}/policy/shipping`}
              className="btn btn-ghost btn-sm"
            >
              {t.ctaSecondary}
            </a>
          </div>
        </section>
      </main>

      <Footer lang={lang} />
    </>
  );
}
