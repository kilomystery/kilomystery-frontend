// src/seo/meta.ts
import { CANONICAL_SITE_URL } from "@/src/seo/site";
import type { Metadata } from "next";
import { Lang, SUPPORTED_LANGS } from "@/i18n/lang";

const SITE_URL =
  CANONICAL_SITE_URL;

export type PageId =
  | "home"
  | "products"
  | "how"
  | "about"
  | "events"
  | "contact"
  | "shipping"
  | "returns"
  | "terms"
  | "privacy";

const PAGE_PATH: Record<PageId, string> = {
  home: "",
  products: "products",
  how: "how-it-works",
  about: "about",
  events: "events",
  contact: "contact",
  shipping: "policy/shipping",
  returns: "policy/returns",
  terms: "policy/terms",
  privacy: "policy/privacy",
};

type MetaCopy = {
  title: string;
  description: string;
};

const PAGE_COPY: Record<PageId, Record<Lang, MetaCopy>> = {
  home: {
    it: {
      title: "Mystery box al kg",
      description:
        "Mystery box al kg da 1 a 10 kg. Scegli il peso della KiloMystery Box, ricevi pacchi sorpresa da stock reali, spedizione 48–72h tracciata in tutta Europa.",
    },
    en: {
      title: "Mystery boxes by the kilo",
      description:
        "Mystery boxes by the kilo from 1 to 10 kg. Choose the weight of your KiloMystery Box, get surprise parcels from real stock, tracked 48–72h shipping across Europe.",
    },
    es: {
      title: "Mystery box al kilo",
      description:
        "Mystery box al kilo de 1 a 10 kg. Elige el peso de tu KiloMystery Box, recibe cajas sorpresa de stock real, envío 48–72h con seguimiento por Europa.",
    },
    fr: {
      title: "Mystery box au kilo",
      description:
        "Mystery box au kilo de 1 à 10 kg. Choisis le poids de ta KiloMystery Box, reçois des colis surprises issus de stocks réels, livraison suivie 48–72h en Europe.",
    },
    de: {
      title: "Mystery Box zum Kilo-Preis",
      description:
        "Mystery Box zum Kilo-Preis von 1 bis 10 kg. Wähle das Gewicht deiner KiloMystery Box, erhalte Überraschungspakete aus echten Beständen, Versand 48–72h in ganz Europa.",
    },
  },

  products: {
    it: { title: "Prodotti – KiloMystery", description: "Scegli KiloMystery Box al kg, Amazon Returns Box nei formati S, M e XL o Explorer Edition in formato gigante." },
    en: { title: "Products – KiloMystery", description: "Choose KiloMystery Box by weight, Amazon Returns Box in S, M or XL, or the giant Explorer Edition." },
    es: { title: "Productos – KiloMystery", description: "Elige KiloMystery Box por kilo, Amazon Returns Box en S, M o XL, o Explorer Edition en formato gigante." },
    fr: { title: "Produits – KiloMystery", description: "Choisissez KiloMystery Box au kilo, Amazon Returns Box en S, M ou XL, ou Explorer Edition en format géant." },
    de: { title: "Produkte – KiloMystery", description: "Wähle KiloMystery Box nach Gewicht, Amazon Returns Box in S, M oder XL oder Explorer Edition im Riesenformat." },
  },

  how: {
    it: {
      title: "Come funziona KiloMystery",
      description:
        "Scopri come funziona KiloMystery: scegli l’esperienza e il formato, segui la spedizione e apri la tua box.",
    },
    en: {
      title: "How KiloMystery works",
      description:
        "See how KiloMystery works: choose your experience and format, track the delivery and open your box.",
    },
    es: {
      title: "Cómo funciona KiloMystery",
      description:
        "Descubre cómo funciona KiloMystery: elige la experiencia y el formato, sigue el envío y abre tu caja.",
    },
    fr: {
      title: "Comment fonctionne KiloMystery",
      description:
        "Découvre le fonctionnement de KiloMystery : choisis ton expérience et ton format, suis la livraison et ouvre ta box.",
    },
    de: {
      title: "So funktioniert KiloMystery",
      description:
        "Erfahre, wie KiloMystery funktioniert: Erlebnis und Format auswählen, Lieferung verfolgen und die Box öffnen.",
    },
  },

  about: {
    it: {
      title: "Chi siamo – KiloMystery",
      description:
        "KiloMystery recupera pacchi, resi e stock fermi e li propone in diverse esperienze di unboxing. Scopri il progetto e il team dietro le box.",
    },
    en: {
      title: "About us – KiloMystery",
      description:
        "KiloMystery recovers lost parcels, returns and idle stock and offers different ways to experience unboxing. Learn more about the project and team.",
    },
    es: {
      title: "Quiénes somos – KiloMystery",
      description:
        "KiloMystery recupera paquetes, devoluciones y stock parado y ofrece distintas experiencias de unboxing. Conoce el proyecto y el equipo.",
    },
    fr: {
      title: "À propos – KiloMystery",
      description:
        "KiloMystery récupère colis perdus, retours et stocks dormants pour proposer plusieurs expériences d’unboxing. Découvre le projet et l’équipe.",
    },
    de: {
      title: "Über uns – KiloMystery",
      description:
        "KiloMystery rettet verlorene Pakete, Retouren und ruhende Bestände und bietet verschiedene Unboxing-Erlebnisse. Erfahre mehr über das Projekt und das Team.",
    },
  },

  events: {
    it: {
      title: "Eventi pop-up – KiloMystery",
      description:
        "Scopri le date dei prossimi eventi pop-up e fiere dove trovare le mystery box KiloMystery dal vivo.",
    },
    en: {
      title: "Pop-up events – KiloMystery",
      description:
        "Discover upcoming pop-up events and fairs where you can find KiloMystery boxes in real life.",
    },
    es: {
      title: "Eventos pop-up – KiloMystery",
      description:
        "Descubre las próximas fechas de eventos pop-up y ferias donde encontrar las mystery box KiloMystery en directo.",
    },
    fr: {
      title: "Événements pop-up – KiloMystery",
      description:
        "Découvre les prochains événements pop-up et salons pour retrouver les mystery box KiloMystery en vrai.",
    },
    de: {
      title: "Pop-up-Events – KiloMystery",
      description:
        "Entdecke kommende Pop-up-Events und Messen, auf denen du die KiloMystery Boxen live findest.",
    },
  },

  contact: {
    it: {
      title: "Contatti – KiloMystery",
      description:
        "Contattaci per domande su ordini, spedizioni, partnership o eventi KiloMystery.",
    },
    en: {
      title: "Contact – KiloMystery",
      description:
        "Get in touch for questions about orders, shipping, partnerships or KiloMystery events.",
    },
    es: {
      title: "Contacto – KiloMystery",
      description:
        "Escríbenos si tienes dudas sobre pedidos, envíos, colaboraciones o eventos KiloMystery.",
    },
    fr: {
      title: "Contact – KiloMystery",
      description:
        "Contacte-nous pour toute question sur les commandes, livraisons, partenariats ou événements KiloMystery.",
    },
    de: {
      title: "Kontakt – KiloMystery",
      description:
        "Schreib uns bei Fragen zu Bestellungen, Versand, Partnerschaften oder KiloMystery-Events.",
    },
  },

  shipping: {
    it: {
      title: "Spedizioni – Mystery box al kg",
      description:
        "Tempi, costi e tracking delle spedizioni KiloMystery: spedizione 48–72h tracciata in tutta Europa.",
    },
    en: {
      title: "Shipping – Mystery boxes by the kilo",
      description:
        "Shipping times, costs and tracking for KiloMystery boxes: 48–72h tracked shipping across Europe.",
    },
    es: {
      title: "Envíos – Mystery box al kilo",
      description:
        "Plazos, costes y seguimiento de los envíos KiloMystery: envíos 48–72h con seguimiento en Europa.",
    },
    fr: {
      title: "Livraisons – Mystery box au kilo",
      description:
        "Délais, coûts et suivi des livraisons KiloMystery : livraison suivie 48–72h en Europe.",
    },
    de: {
      title: "Versand – Mystery Box zum Kilo-Preis",
      description:
        "Lieferzeiten, Kosten und Tracking für KiloMystery Boxen: Versand 48–72h in ganz Europa.",
    },
  },

  returns: {
    it: {
      title: "Resi – KiloMystery",
      description:
        "Scopri come funzionano i resi per le mystery box sigillate KiloMystery.",
    },
    en: {
      title: "Returns – KiloMystery",
      description:
        "Learn how returns work for sealed KiloMystery mystery boxes.",
    },
    es: {
      title: "Devoluciones – KiloMystery",
      description:
        "Descubre cómo funcionan las devoluciones de las mystery box KiloMystery.",
    },
    fr: {
      title: "Retours – KiloMystery",
      description:
        "Découvre le fonctionnement des retours pour les mystery box scellées KiloMystery.",
    },
    de: {
      title: "Rückgaben – KiloMystery",
      description:
        "Erfahre, wie Rückgaben für versiegelte KiloMystery Mystery Boxen funktionieren.",
    },
  },

  terms: {
    it: {
      title: "Termini e condizioni – KiloMystery",
      description:
        "Leggi termini e condizioni di utilizzo e vendita di KiloMystery.",
    },
    en: {
      title: "Terms and conditions – KiloMystery",
      description:
        "Read KiloMystery terms and conditions of use and sale.",
    },
    es: {
      title: "Términos y condiciones – KiloMystery",
      description:
        "Lee los términos y condiciones de uso y venta de KiloMystery.",
    },
    fr: {
      title: "Conditions générales – KiloMystery",
      description:
        "Lis les conditions générales d’utilisation et de vente de KiloMystery.",
    },
    de: {
      title: "AGB – KiloMystery",
      description:
        "Lies die Allgemeinen Geschäftsbedingungen (AGB) von KiloMystery.",
    },
  },

  privacy: {
    it: {
      title: "Privacy – KiloMystery",
      description:
        "Informativa privacy di KiloMystery su dati personali, cookie e tracciamenti.",
    },
    en: {
      title: "Privacy – KiloMystery",
      description:
        "KiloMystery privacy policy about personal data, cookies and tracking.",
    },
    es: {
      title: "Privacidad – KiloMystery",
      description:
        "Política de privacidad de KiloMystery sobre datos personales, cookies y tracking.",
    },
    fr: {
      title: "Confidentialité – KiloMystery",
      description:
        "Politique de confidentialité de KiloMystery sur les données personnelles, cookies et suivis.",
    },
    de: {
      title: "Datenschutz – KiloMystery",
      description:
        "Datenschutzerklärung von KiloMystery zu personenbezogenen Daten, Cookies und Tracking.",
    },
  },
};

export function getPageMetadata(lang: Lang, page: PageId): Metadata {
  const safeLang: Lang = SUPPORTED_LANGS.includes(lang) ? lang : "it";
  const copy = PAGE_COPY[page][safeLang] ?? PAGE_COPY[page].it;
  const slug = PAGE_PATH[page];
  const path = `/${safeLang}${slug ? `/${slug}` : ""}`;
  const url = new URL(path, SITE_URL).toString();

  const languages: Record<string, string> = {};
  for (const l of SUPPORTED_LANGS) {
    const p = `/${l}${slug ? `/${slug}` : ""}`;
    languages[l] = p;
  }

  return {
    title: copy.title,
    description: copy.description,
    alternates: {
      canonical: url,
      languages,
    },
    openGraph: {
      title: copy.title,
      description: copy.description,
      url,
      siteName: "KiloMystery",
      type: page === "home" ? "website" : "article",
    },
    twitter: {
      card: "summary_large_image",
      title: copy.title,
      description: copy.description,
    },
  };
}

