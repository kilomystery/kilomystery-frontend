"use client";

/* eslint-disable react/no-unescaped-entities */

import Link from "next/link";
import { RETURNS_SUMMARY } from "@/app/lib/consumer-returns";
import { useMemo } from "react";
import type { Lang } from "@/i18n/lang";

type QA = { q: string; a: React.ReactNode; aText: string }; // aText serve per JSON-LD pulito

const FAQ_COPY: Record<Lang, { title: string; items: QA[] }> = {
  it: {
    title: "FAQ — Mystery Box KiloMystery",
    items: [
      {
        q: "Cos’è una mystery box?",
        a: (
          <>
            Una <b>mystery box</b> è una scatola sorpresa: scegli il formato della linea e ricevi un assortimento non
            rivelati in anticipo. Se vuoi vedere tutte le opzioni, vai alla pagina{" "}
            <Link className="underline" href="/it/products">Prodotti</Link>.
          </>
        ),
        aText:
          "Una mystery box è una scatola sorpresa: scegli il formato della linea e ricevi un assortimento non rivelati in anticipo. Opzioni su /it/products.",
      },
      {
        q: "Cosa c’è dentro le mystery box?",
        a: (
          <>
            Contenuto <b>misto</b> proveniente da lotti reali (stock / resi / recupero),
            selezionato e sigillato. Il contenuto è una sorpresa:{" "}
            <b>non possiamo garantire prodotti o categorie specifiche</b>.
          </>
        ),
        aText:
          "Contenuto misto da lotti reali (stock/resi/recupero), selezionato e sigillato. Il contenuto è una sorpresa: non garantiamo prodotti o categorie specifiche.",
      },
      {
        q: "Posso scegliere la categoria dei prodotti?",
        a: (
          <>
            No: per mantenere il prezzo competitivo e l’effetto sorpresa, la selezione è
            casuale.
          </>
        ),
        aText:
          "No: la selezione è casuale per mantenere prezzo e sorpresa.",
      },
      {
        q: "Quali sono tempi e costi di spedizione?",
        a: (
          <>
            Spediamo con tracking. In genere consegna <b>48–72h</b> (UE, variabile in base
            alla destinazione). I dettagli completi sono nella{" "}
            <Link className="underline" href="/it/policy/shipping">policy spedizioni</Link>.
          </>
        ),
        aText:
          "Spediamo con tracking. In genere 48–72h (UE, variabile). Dettagli su /it/policy/shipping.",
      },
      {
        q: "Resi e rimborsi: come funziona?",
        a: (
          <>
            {RETURNS_SUMMARY.it}{" "}
            <Link className="underline" href="/it/policy/returns">Politica resi</Link>.
          </>
        ),
        aText: RETURNS_SUMMARY.it,
      },
    ],
  },

  en: {
    title: "FAQ — KiloMystery Mystery Boxes",
    items: [
      {
        q: "What is a mystery box?",
        a: (
          <>
            A <b>mystery box</b> is a surprise box: choose your format and receive a selection of items
            revealed only when you unbox. See options on{" "}
            <Link className="underline" href="/en/products">Products</Link>.
          </>
        ),
        aText:
          "A mystery box is a surprise box: choose your format and receive items revealed at unboxing. Options on /en/products.",
      },
      {
        q: "What’s inside the boxes?",
        a: (
          <>
            A <b>mixed</b> selection from real lots (stock / returns / recovery), picked
            and sealed. It’s a surprise:{" "}
            <b>we don’t guarantee specific items or categories</b>.
          </>
        ),
        aText:
          "Mixed selection from real lots (stock/returns/recovery), picked and sealed. No guarantee of specific items or categories.",
      },
      {
        q: "Can I choose the category?",
        a: (
          <>
            No — randomness keeps pricing competitive and preserves the surprise.{" "}
          </>
        ),
        aText:
          "No — selection is random.",
      },
      {
        q: "Shipping times and costs?",
        a: (
          <>
            Tracked shipping across Europe. Typical delivery <b>48–72h</b> (varies by
            destination). Full details in the{" "}
            <Link className="underline" href="/en/policy/shipping">shipping policy</Link>.
          </>
        ),
        aText:
          "Tracked shipping across Europe. Typical 48–72h (varies). Details on /en/policy/shipping.",
      },
      {
        q: "Returns and refunds?",
        a: (
          <>
            {RETURNS_SUMMARY.en}{" "}
            <Link className="underline" href="/en/policy/returns">Returns policy</Link>.
          </>
        ),
        aText: RETURNS_SUMMARY.en,
      },
    ],
  },

  // Versioni brevi per ES/FR/DE (puoi espanderle uguale a IT/EN)
  es: {
    title: "FAQ — Mystery Boxes KiloMystery",
    items: [
      {
        q: "¿Qué es una mystery box?",
        a: (
          <>
            Una caja sorpresa: eliges el formato de la línea. Más
            info en <Link className="underline" href="/es/products">Productos</Link>.
          </>
        ),
        aText:
          "Caja sorpresa: eliges el formato de la línea. Más info en /es/products.",
      },
      {
        q: "¿Qué contiene?",
        a: (
          <>
            Contenido mixto de lotes reales, sellado. Es una sorpresa:{" "}
            <b>no garantizamos artículos específicos</b>.
          </>
        ),
        aText:
          "Contenido mixto de lotes reales, sellado. No garantizamos artículos específicos.",
      },
    ],
  },

  fr: {
    title: "FAQ — Mystery Boxes KiloMystery",
    items: [
      {
        q: "Qu’est-ce qu’une mystery box ?",
        a: (
          <>
            Une boîte surprise : choisis le format de la gamme.
            Voir <Link className="underline" href="/fr/products">Produits</Link>.
          </>
        ),
        aText:
          "Boîte surprise : choisis le format de la gamme. Voir /fr/products.",
      },
      {
        q: "Que contient-elle ?",
        a: (
          <>
            Contenu mixte de lots réels, scellé. Surprise :{" "}
            <b>aucune garantie d’articles précis</b>.
          </>
        ),
        aText:
          "Contenu mixte de lots réels, scellé. Aucune garantie d’articles précis.",
      },
    ],
  },

  de: {
    title: "FAQ — KiloMystery Mystery Boxen",
    items: [
      {
        q: "Was ist eine Mystery Box?",
        a: (
          <>
            Eine Überraschungsbox: Wähle das Format deiner Produktlinie. Mehr auf{" "}
            <Link className="underline" href="/de/products">Produkte</Link>.
          </>
        ),
        aText:
          "Überraschungsbox: Wähle das Format deiner Produktlinie. Mehr auf /de/products.",
      },
      {
        q: "Was ist drin?",
        a: (
          <>
            Gemischter Inhalt aus echten Posten, versiegelt. Überraschung:{" "}
            <b>keine Garantie für konkrete Artikel</b>.
          </>
        ),
        aText:
          "Gemischter Inhalt aus echten Posten, versiegelt. Keine Garantie für konkrete Artikel.",
      },
    ],
  },
};

export default function FAQ({
  lang = "it",
}: {
  lang?: Lang;
}) {
  const L = (FAQ_COPY[lang] ?? FAQ_COPY.it);

  // ✅ FAQPage JSON-LD
  const faqJsonLd = useMemo(() => {
    return {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: L.items.map((x) => ({
        "@type": "Question",
        name: x.q,
        acceptedAnswer: {
          "@type": "Answer",
          text: x.aText,
        },
      })),
    };
  }, [L.items]);

  return (
    <section id="faq" className="container py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      <h2 className="text-3xl md:text-4xl font-extrabold mb-4">{L.title}</h2>

      <div className="space-y-3">
        {L.items.map((item, idx) => (
          <details className="card" key={idx}>
            <summary className="cursor-pointer text-lg font-bold">
              {item.q}
            </summary>
            <div className="mt-3 text-white/80 leading-relaxed">
              {item.a}
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
