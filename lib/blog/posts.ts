import type { BlogPost } from "./types";

export const BLOG_POSTS: BlogPost[] = [
  {
    slug: "mystery-box-guida",
    date: "2026-01-07",
    featured: true,
    tags: ["mystery-box", "guides", "unboxing"],

    title: {
      it: "Mystery Box: guida completa (cos’è, come funziona, cosa aspettarti)",
      en: "Mystery Boxes: the complete guide (what they are, how they work, what to expect)",
      es: "Mystery Boxes: guía completa (qué son, cómo funcionan, qué esperar)",
      fr: "Mystery Boxes : guide complet (ce que c’est, comment ça marche, à quoi s’attendre)",
      de: "Mystery Boxen: der komplette Guide (was sie sind, wie sie funktionieren, was dich erwartet)",
    },

    description: {
      it: "Tutto quello che devi sapere sulle mystery box: sorpresa, peso, spedizioni e formati disponibili.",
      en: "Everything you need to know about mystery boxes: surprise, weight, shipping, and available box sizes.",
      es: "Todo lo que necesitas saber: sorpresa, peso, envíos y formatos disponibles.",
      fr: "Tout ce qu’il faut savoir : surprise, poids, livraison et formats disponibles.",
      de: "Alles Wichtige: Überraschung, Gewicht, Versand und verfügbare Boxgrößen.",
    },

    cover: {
      src: "/blog/covers/mystery-box.jpg",
      alt: {
        it: "KiloMystery mystery box",
        en: "KiloMystery mystery box",
        es: "KiloMystery mystery box",
        fr: "KiloMystery mystery box",
        de: "KiloMystery Mystery Box",
      },
    },

    content: {
      it: `
import Callout from "@/app/components/mdx/Callout";
import ArticleCta from "@/app/components/mdx/ArticleCta";
import ButtonLink from "@/app/components/mdx/ButtonLink";

# Mystery box: cos’è davvero (e perché piace così tanto)

Le **mystery box** sono scatole “a sorpresa”: scegli una formula (peso) e ricevi un mix di prodotti selezionati da lotti reali.<br />
Con **KiloMystery** il concetto è semplice: **mystery box al kg** (1–10 kg).

<Callout title="In breve">
- Scegli il **peso**
- Paghi in checkout Shopify
- Ricevi **tracking** e consegna
</Callout>

## Formati: differenze di peso
- **KiloMystery Box**: 1, 2, 3, 5 o 10 kg.
- **Explorer Box**: 15 kg con 1 kg omaggio.

## Quanto peso scegliere?
- **1–3 kg**: prova rapida
- **5 kg**: unboxing pieno
- **10 kg**: esperienza completa

<ButtonLink href="/it/products" variant="brand">Vai alle Mystery Box</ButtonLink>

<ArticleCta lang="it" />
      `.trim(),

      en: `
import Callout from "@/app/components/mdx/Callout";
import ArticleCta from "@/app/components/mdx/ArticleCta";
import ButtonLink from "@/app/components/mdx/ButtonLink";

# Mystery boxes: what they really are (and why people love them)

**Mystery boxes** are surprise boxes: you choose a format (weight) and receive a curated mix from real lots.<br />
With **KiloMystery**, the idea is simple: **mystery boxes by the kilo** (1–10 kg).

<Callout title="TL;DR">
- Choose the **weight**
- Pay via Shopify checkout
- Get **tracked shipping**
</Callout>

## Formats: how the weights differ
- **KiloMystery Box**: 1, 2, 3, 5 or 10 kg.
- **Explorer Box**: 15 kg plus 1 kg free.

<ButtonLink href="/en/products" variant="brand">Shop Mystery Boxes</ButtonLink>

<ArticleCta lang="en" />
      `.trim(),

      es: `
import Callout from "@/app/components/mdx/Callout";
import ArticleCta from "@/app/components/mdx/ArticleCta";
import ButtonLink from "@/app/components/mdx/ButtonLink";

# Mystery boxes: qué son (y por qué enganchan)

Las **mystery boxes** son cajas sorpresa: eliges formato (peso) y recibes un mix seleccionado.<br />
En **KiloMystery** funciona así: **mystery box por kilo** (1–10 kg).

<Callout title="Resumen">
- Elige el **peso**
- Pagas en Shopify
- Envío con **tracking**
</Callout>

<ButtonLink href="/es/products" variant="brand">Ver Mystery Boxes</ButtonLink>

<ArticleCta lang="es" />
      `.trim(),

      fr: `
import Callout from "@/app/components/mdx/Callout";
import ArticleCta from "@/app/components/mdx/ArticleCta";
import ButtonLink from "@/app/components/mdx/ButtonLink";

# Mystery boxes : c’est quoi (et pourquoi ça plaît)

Les **mystery boxes** sont des boîtes surprise : tu choisis un format (poids) et tu reçois un mix sélectionné.<br />
Avec **KiloMystery** : **mystery box au kilo** (1–10 kg).

<Callout title="En bref">
- Choisis le **poids**
- Paiement Shopify
- Livraison avec **tracking**
</Callout>

<ButtonLink href="/fr/products" variant="brand">Voir les Mystery Boxes</ButtonLink>

<ArticleCta lang="fr" />
      `.trim(),

      de: `
import Callout from "@/app/components/mdx/Callout";
import ArticleCta from "@/app/components/mdx/ArticleCta";
import ButtonLink from "@/app/components/mdx/ButtonLink";

# Mystery Boxen: was sie sind (und warum sie so beliebt sind)

**Mystery Boxen** sind Überraschungsboxen: du wählst Format (Gewicht) und bekommst einen kuratierten Mix.<br />
Bei **KiloMystery**: **Mystery Box pro Kilo** (1–10 kg).

<Callout title="Kurz gesagt">
- **Gewicht** wählen
- Shopify Checkout
- Versand mit **Tracking**
</Callout>

<ButtonLink href="/de/products" variant="brand">Mystery Boxen ansehen</ButtonLink>

<ArticleCta lang="de" />
      `.trim(),
    },
  },

  // ✅ POST 2
  {
    slug: "mystery-box-evitare-fregature",
    date: "2026-01-08",
    featured: true,
    tags: ["mystery-box", "guides", "news"],

    title: {
      it: "Mystery box: come evitare fregature (checklist completa)",
      en: "Mystery boxes: how to avoid scams (full checklist)",
      es: "Mystery boxes: cómo evitar estafas (checklist completa)",
      fr: "Mystery boxes : éviter les arnaques (checklist complète)",
      de: "Mystery Boxen: So vermeidest du Betrug (komplette Checkliste)",
    },

    description: {
      it: "Una guida pratica per riconoscere offerte sospette e scegliere mystery box affidabili: trasparenza, policy, checkout e tracking.",
      en: "A practical guide to spot suspicious offers and choose reliable mystery boxes: transparency, policies, checkout and tracking.",
      es: "Guía práctica para detectar ofertas sospechosas y elegir mystery boxes fiables: transparencia, políticas, checkout y tracking.",
      fr: "Guide pratique pour repérer les offres suspectes et choisir des mystery boxes fiables : transparence, politiques, checkout et tracking.",
      de: "Praktischer Guide, um unseriöse Angebote zu erkennen: Transparenz, Richtlinien, Checkout und Tracking.",
    },

    cover: {
      src: "/blog/covers/anti-scam.jpg",
      alt: {
        it: "Checklist per scegliere mystery box affidabili",
        en: "Checklist to choose reliable mystery boxes",
        es: "Checklist para elegir mystery boxes fiables",
        fr: "Checklist pour choisir des mystery boxes fiables",
        de: "Checkliste für seriöse Mystery Boxen",
      },
    },

    content: {
      it: `
import Callout from "@/app/components/mdx/Callout";
import ButtonLink from "@/app/components/mdx/ButtonLink";
import ArticleCta from "@/app/components/mdx/ArticleCta";

# Mystery box: come evitare fregature (senza rovinarti l’esperienza)

La mystery box deve essere **divertente**, non stressante.  
Qui trovi una checklist concreta per capire se un’offerta è seria oppure “troppo bella per essere vera”.

<Callout title="Regola d’oro">
Se qualcuno ti promette contenuti specifici e valore garantito senza prove, **diffida**.
La sorpresa va bene, le promesse “magiche” no.
</Callout>

## 1) Trasparenza: cosa viene dichiarato?
Cerca sempre:
- **peso o fascia** chiara (es. 1–10 kg)
- **policy resi** e condizioni
- **contatti reali**

## 2) Checkout e pagamenti
Meglio se c’è un checkout affidabile (Shopify/Stripe/PayPal ecc.).  
Evita link strani e pagamenti non tracciabili.

## 3) Spedizione e tracking
Un e-commerce serio:
- invia email di conferma
- fornisce **tracking**
- ha una pagina shipping chiara

<ButtonLink href="/it/mystery-box" variant="ghost">Perché KiloMystery è trasparente →</ButtonLink>
<ButtonLink href="/it/products" variant="brand">Vai alle Mystery Box →</ButtonLink>

<ArticleCta lang="it" />
      `.trim(),

      en: `
import Callout from "@/app/components/mdx/Callout";
import ButtonLink from "@/app/components/mdx/ButtonLink";
import ArticleCta from "@/app/components/mdx/ArticleCta";

# Mystery boxes: how to avoid scams (without ruining the fun)

Mystery boxes should be **fun**, not stressful.  
Here’s a practical checklist to tell trustworthy offers from “too good to be true”.

<Callout title="Golden rule">
If someone promises specific items and guaranteed value with no proof, **be careful**.
</Callout>

<ButtonLink href="/en/products" variant="brand">Shop Mystery Boxes →</ButtonLink>

<ArticleCta lang="en" />
      `.trim(),

      es: `
import Callout from "@/app/components/mdx/Callout";
import ButtonLink from "@/app/components/mdx/ButtonLink";
import ArticleCta from "@/app/components/mdx/ArticleCta";

# Mystery boxes: cómo evitar estafas (checklist)

Checklist para detectar ofertas sospechosas.

<ButtonLink href="/es/products" variant="brand">Ver Mystery Boxes →</ButtonLink>

<ArticleCta lang="es" />
      `.trim(),

      fr: `
import Callout from "@/app/components/mdx/Callout";
import ButtonLink from "@/app/components/mdx/ButtonLink";
import ArticleCta from "@/app/components/mdx/ArticleCta";

# Mystery boxes : éviter les arnaques (checklist)

Checklist simple pour repérer les offres douteuses.

<ButtonLink href="/fr/products" variant="brand">Voir les Mystery Boxes →</ButtonLink>

<ArticleCta lang="fr" />
      `.trim(),

      de: `
import Callout from "@/app/components/mdx/Callout";
import ButtonLink from "@/app/components/mdx/ButtonLink";
import ArticleCta from "@/app/components/mdx/ArticleCta";

# Mystery Boxen: So vermeidest du Betrug (Checkliste)

Kurze Checkliste, um unseriöse Angebote zu erkennen.

<ButtonLink href="/de/products" variant="brand">Mystery Boxen ansehen →</ButtonLink>

<ArticleCta lang="de" />
      `.trim(),
    },
  },

  // ✅ POST 3
  {
    slug: "standard-vs-premium",
    date: "2026-01-09",
    featured: true,
    tags: ["mystery-box", "guides", "unboxing"],
    title: {
      it: "Come scegliere il peso della KiloMystery Box",
      en: "How to choose your KiloMystery Box weight",
      es: "Cómo elegir el peso de tu KiloMystery Box",
      fr: "Comment choisir le poids de ta KiloMystery Box",
      de: "So wählst du das Gewicht deiner KiloMystery Box",
    },
    description: {
      it: "Scegli tra 1, 2, 3, 5 e 10 kg. Puoi combinare più formati nello stesso carrello, per esempio 5 kg e 2 kg per un totale di 7 kg.",
      en: "Choose 1, 2, 3, 5 or 10 kg. Combine boxes in the same cart, for example 5 kg and 2 kg for a total of 7 kg.",
      es: "Elige 1, 2, 3, 5 o 10 kg. Combina cajas en el mismo carrito, por ejemplo 5 kg y 2 kg para un total de 7 kg.",
      fr: "Choisis 1, 2, 3, 5 ou 10 kg. Combine plusieurs box dans ton panier, par exemple 5 kg et 2 kg pour un total de 7 kg.",
      de: "Wähle 1, 2, 3, 5 oder 10 kg. Kombiniere mehrere Boxen im Warenkorb, etwa 5 kg und 2 kg für insgesamt 7 kg.",
    },
    content: {
      it: `
# Come scegliere il peso della KiloMystery Box

Scegli tra 1, 2, 3, 5 e 10 kg. Puoi combinare più formati nello stesso carrello, per esempio 5 kg e 2 kg per un totale di 7 kg.

<ArticleCta lang="it" />
`.trim(),
      en: `
# How to choose your KiloMystery Box weight

Choose 1, 2, 3, 5 or 10 kg. Combine boxes in the same cart, for example 5 kg and 2 kg for a total of 7 kg.

<ArticleCta lang="en" />
`.trim(),
      es: `
# Cómo elegir el peso de tu KiloMystery Box

Elige 1, 2, 3, 5 o 10 kg. Combina cajas en el mismo carrito, por ejemplo 5 kg y 2 kg para un total de 7 kg.

<ArticleCta lang="es" />
`.trim(),
      fr: `
# Comment choisir le poids de ta KiloMystery Box

Choisis 1, 2, 3, 5 ou 10 kg. Combine plusieurs box dans ton panier, par exemple 5 kg et 2 kg pour un total de 7 kg.

<ArticleCta lang="fr" />
`.trim(),
      de: `
# So wählst du das Gewicht deiner KiloMystery Box

Wähle 1, 2, 3, 5 oder 10 kg. Kombiniere mehrere Boxen im Warenkorb, etwa 5 kg und 2 kg für insgesamt 7 kg.

<ArticleCta lang="de" />
`.trim(),
    },
  },
];
