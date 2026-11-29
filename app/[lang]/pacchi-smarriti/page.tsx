import { CANONICAL_SITE_URL } from "@/src/seo/site";
import { RETURNS_SUMMARY } from "@/app/lib/consumer-returns";
import Header from "../../components/Header";
import { boxCollectionJsonLd } from "@/app/lib/box-structured-data";
// app/[lang]/pacchi-smarriti/page.tsx
import type { Metadata } from "next";
import Link from "next/link";
import Footer from "../../components/Footer";
import ProductsTabs from "../../components/ProductsTabs";

type Lang = "it" | "en" | "es" | "fr" | "de";

const SITE_URL = CANONICAL_SITE_URL;

function normLang(l: string): Lang {
  const x = String(l || "it").toLowerCase();
  if (x === "en" || x === "es" || x === "fr" || x === "de") return x;
  return "it";
}

type FAQ = { q: string; a: string };

/* =========================
   SEO DATA (server-side)
========================= */
function webPageJsonLd(args: { siteUrl: string; lang: Lang; title: string; description: string }) {
  const { siteUrl, lang, title, description } = args;
  const url = `${siteUrl}/${lang}/pacchi-smarriti`;

  const aboutByLang: Record<Lang, string[]> = {
    it: ["vendita pacchi smarriti", "comprare pacchi smarriti online", "pacchi non reclamati", "resi non ritirati", "mystery box al kg"],
    en: ["lost parcels for sale", "buy lost parcels online", "unclaimed returns", "undelivered parcels", "mystery boxes by the kilo"],
    es: ["venta de paquetes perdidos", "comprar paquetes perdidos online", "devoluciones no reclamadas", "paquetes no entregados", "mystery box por kilo"],
    fr: ["vente de colis perdus", "acheter des colis perdus en ligne", "retours non réclamés", "colis non livrés", "mystery box au kilo"],
    de: ["verlorene pakete kaufen", "verlorene pakete online", "nicht abgeholte rücksendungen", "nicht zugestellte pakete", "mystery box pro kilo"],
  };

  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: title,
    description,
    url,
    inLanguage: lang,
    isPartOf: {
      "@type": "WebSite",
      name: "KiloMystery",
      url: siteUrl,
    },
    about: aboutByLang[lang].map((name) => ({ "@type": "Thing", name })),
    // ✅ Silo relations (aiuta crawl/cluster)
    isRelatedTo: [
      { "@type": "WebPage", "@id": `${siteUrl}/${lang}/pacchi-smarriti-poste` },
      { "@type": "WebPage", "@id": `${siteUrl}/${lang}/pacchi-smarriti-amazon` },
    ],
  };
}



/* =========================
   COPY (5 languages)
========================= */
type Copy = {
  title: string;
  description: string;
  seoHubLine: string;

  h1: string;
  intro: string;

  venditaTitle: string;
  venditaIntro: string;
  venditaBullets: string[];

  whyTitle: string;
  whyBullets: string[];

  ctaPrimary: string;
  ctaSecondary: string;

  section1Title: string;
  section1Body: string;
  section2Title: string;
  section2Body: string;
  section3Title: string;
  section3Body: string;
  section4Title: string;
  section4Body: string;

  // ✅ NEW: silo block
  siloTitle: string;
  siloIntro: string;
  siloHub: string;
  siloPoste: string;
  siloAmazon: string;

  shopTitle: string;
  shopIntro: string;

  linksTitle: string;
  linksBody: string;
  linkProducts: string;
  linkMysteryBox: string;
  linkHowItWorks: string;
  linkShipping: string;
  linkReturns: string;

  linksMoreTitle: string;
  linksMoreBody: string;
  linkFaq: string;
  linkBlog: string;
  linkPress: string;
  linkAbout: string;
  linkContact: string;
  linkPrivacy: string;
  linkTerms: string;

  faqTitle: string;
  faqIntro: string;
  faqs: FAQ[];

  finalTitle: string;
  finalBody: string;
  finalPrimary: string;
  finalSecondary: string;
};

const COPY: Record<Lang, Copy> = {
  it: {
    title: "Vendita Pacchi Smarriti online (al kg 1–10 kg) | KiloMystery",
    description:
      "Vendita pacchi smarriti online: scegli KiloMystery Box da 1 a 10 kg. Guida chiara su pacchi smarriti, resi non ritirati e acquisto trasparente.",
    seoHubLine: "SEO hub: vendita pacchi smarriti • keyword: comprare pacchi smarriti online",

    h1: "Vendita pacchi smarriti: cosa sono e come comprarli online",
    intro:
      "I pacchi smarriti sono spedizioni che non arrivano a destinazione oppure che non vengono ritirate dopo i tentativi di consegna. In alcuni casi, invece di essere smaltiti, vengono recuperati e rivenduti in stock. Qui trovi una spiegazione chiara e l’accesso diretto ai formati disponibili.",

    venditaTitle: "Vendita pacchi smarriti online: prezzi e formati",
    venditaIntro:
      "Su KiloMystery puoi acquistare pacchi smarriti in formato sorpresa, scegliendo peso (1–10 kg). Il contenuto è variabile: la trasparenza è nel processo, non nelle promesse.",
    venditaBullets: [
      "Il contenuto della KiloMystery Box resta a sorpresa per tutte le pezzature.",
      "Formati 1, 2, 3, 5, 10 kg con prezzi chiari (anche €/kg).",
      "Peso netto con tolleranza ±3% e sigillo con ID lotto e data.",
      "Spedizione tracciata quando disponibile (vedi policy Spedizioni).",
    ],

    whyTitle: "Perché i pacchi smarriti esistono (e perché vengono rivenduti)",
    whyBullets: [
      "Nei grandi hub logistici passano migliaia di pacchi all’ora: errori e imprevisti accadono.",
      "Molti pacchi diventano “non consegnabili” per etichette rovinate o dati incompleti.",
      "I resi non ritirati occupano spazio e generano costi di gestione.",
      "Rivendere stock è spesso più efficiente di distruggere o stoccare a lungo.",
    ],

    ctaPrimary: "Compra Pacchi Smarriti",
    ctaSecondary: "Come funziona",

    section1Title: "Come si smarriscono i pacchi",
    section1Body:
      "Un pacco può “sparire” per motivi semplici: indirizzo errato, CAP sbagliato, etichetta illeggibile o danneggiata. Nei centri di smistamento, errori di scansione o movimentazione possono deviare una spedizione. Se non è più possibile risalire a destinatario o mittente, il pacco entra in flussi di gestione speciali.",
    section2Title: "Pacchi di ritorno e resi non ritirati",
    section2Body:
      "Una quota importante nasce dai pacchi non ritirati: il corriere tenta la consegna, lascia avvisi, e dopo un periodo di giacenza il pacco torna indietro. Se anche il mittente non lo reclama (o se il rientro fallisce), la spedizione può finire in stock di magazzino.",
    section3Title: "Dal magazzino al macero (e perché alcuni vengono salvati)",
    section3Body:
      "Tenere pacchi fermi è un costo: spazio, inventario, gestione. In molti casi la soluzione è lo smaltimento oppure la liquidazione in lotti. La rivendita consente di recuperare parte del valore e ridurre sprechi: è qui che nasce il mercato dei pacchi smarriti e dei lotti di reso.",
    section4Title: "È legale comprare pacchi smarriti?",
    section4Body:
      "Sì, quando i pacchi sono ceduti tramite canali di liquidazione dopo che non sono più reclamabili o gestibili. L’importante è acquistare da realtà trasparenti e con processi chiari. Diffida da promesse “troppo belle” (valori garantiti, smartphone assicurati, ecc.): nei pacchi smarriti conta la variabilità.",

    siloTitle: "Guide dedicate: Poste e Amazon",
    siloIntro:
      "Vuoi approfondire una fonte specifica? Abbiamo creato guide dedicate ai principali flussi logistici: Poste e Amazon.",
    siloHub: "Vendita Pacchi Smarriti",
    siloPoste: "Pacchi Smarriti Poste",
    siloAmazon: "Pacchi Smarriti Amazon",

    shopTitle: "Acquista pacchi smarriti su KiloMystery",
    shopIntro: "Scegli KiloMystery Box, seleziona il peso (1–10 kg) e procedi all’ordine. Qui sotto trovi prezzi e formati disponibili.",

    linksTitle: "Link utili per approfondire",
    linksBody: "Per confrontare formati e verificare spedizioni/resi, usa questi link interni:",
    linkProducts: "Vai ai Prodotti",
    linkMysteryBox: "Guida Mystery Box",
    linkHowItWorks: "Come funziona",
    linkShipping: "Spedizioni",
    linkReturns: "Resi",

    linksMoreTitle: "Risorse e pagine correlate",
    linksMoreBody: "Se stai valutando l’acquisto, ecco altre pagine utili (FAQ, blog, press e policy):",
    linkFaq: "FAQ",
    linkBlog: "Blog",
    linkPress: "Press",
    linkAbout: "Chi siamo",
    linkContact: "Contatti",
    linkPrivacy: "Privacy",
    linkTerms: "Termini",

    faqTitle: "FAQ – Pacchi Smarriti",
    faqIntro: "Risposte rapide alle domande più comuni su pacchi smarriti, resi non ritirati e acquisto online.",
    faqs: [
      {
        q: "Cosa sono i pacchi smarriti?",
        a: "Sono spedizioni non consegnate o non ritirate che, dopo i tentativi di consegna e le procedure di rientro, possono finire in stock di liquidazione in alcuni casi.",
      },
      {
        q: "Come si smarriscono i pacchi?",
        a: "Per errori di indirizzo, etichette danneggiate/illeggibili, problemi di scansione nei centri di smistamento, oppure perché il destinatario non ritira il pacco e il rientro non va a buon fine.",
      },
      {
        q: "I pacchi non ritirati finiscono sempre al macero?",
        a: "Non sempre. In alcuni casi vengono smaltiti, in altri vengono liquidati in lotti per recuperare valore e liberare spazio nei magazzini.",
      },
      {
        q: "È legale comprare pacchi smarriti?",
        a: "Sì, quando provengono da processi di liquidazione e non sono più reclamabili/gestibili come spedizioni standard. Conta acquistare da venditori trasparenti.",
      },
      {
        q: "Cosa posso trovare dentro?",
        a: "Contenuti variabili: elettronica, accessori, abbigliamento, prodotti casa e altro. Non esiste una lista garantita: la variabilità è parte del formato.",
      },
      {
        q: "Posso fare reso?",
        a: RETURNS_SUMMARY.it,
      },
      {
        q: "Spedite con tracking?",
        a: "Sì, la spedizione è tracciata quando disponibile. I dettagli sono nella pagina Spedizioni.",
      },
    ],

    finalTitle: "Vuoi provare l’esperienza dei pacchi smarriti?",
    finalBody:
      "Se cercavi “vendita pacchi smarriti”, qui trovi una guida chiara e l’accesso diretto ai prodotti. Scegli il formato e inizia l’unboxing.",
    finalPrimary: "Acquista ora",
    finalSecondary: "Contattaci",
  },

  en: {
    title: "Lost Parcels for sale (1–10 kg) | KiloMystery",
    description:
      "Lost parcels for sale online: choose KiloMystery Box from 1 to 10 kg. Clear guide on lost parcels, unclaimed returns, and transparent purchasing.",
    seoHubLine: "SEO hub: lost parcels for sale • keyword: buy lost parcels online",

    h1: "Lost parcels for sale: what they are and how to buy online",
    intro:
      "Lost parcels are shipments that never reach the recipient or aren’t collected after delivery attempts. In some cases, instead of being destroyed, they’re recovered and sold as liquidation stock. Here you’ll find a clear explanation and direct access to available formats.",

    venditaTitle: "Buy lost parcels online: pricing and formats",
    venditaIntro:
      "On KiloMystery you can buy lost parcels in a surprise format by choosing weight (1–10 kg). Contents vary: transparency is in the process, not in unrealistic guarantees.",
    venditaBullets: [
      "The KiloMystery Box contents are a surprise at every weight.",
      "1, 2, 3, 5, 10 kg options with clear prices (€/kg included).",
      "Net weight with ±3% tolerance and a seal with batch ID and date.",
      "Tracked shipping when available (see Shipping policy).",
    ],

    whyTitle: "Why lost parcels exist (and why they get resold)",
    whyBullets: [
      "Large sorting hubs process thousands of parcels per hour—exceptions happen.",
      "Damaged labels or incomplete data can make parcels undeliverable.",
      "Unclaimed returns take up space and increase handling costs.",
      "Liquidating stock is often more efficient than long-term storage or destruction.",
    ],

    ctaPrimary: "Shop Lost Parcels",
    ctaSecondary: "How it works",

    section1Title: "How parcels get lost",
    section1Body:
      "Parcels can go missing due to simple issues: wrong address, incorrect ZIP code, unreadable/damaged labels. In sorting centers, scanning or handling errors can reroute shipments. When it’s no longer possible to identify the recipient or sender, parcels may enter special handling flows.",
    section2Title: "Returns and unclaimed parcels",
    section2Body:
      "A major source is unclaimed returns: delivery attempts fail, parcels sit in pickup points, and then get returned. If the sender doesn’t reclaim them (or the return process fails), parcels can become warehouse stock.",
    section3Title: "From warehouse to destruction (and why some are saved)",
    section3Body:
      "Keeping parcels in storage is expensive: space, inventory management, and labor. Some end up destroyed, while others are liquidated in lots to recover value and free space. That’s how the lost-parcel liquidation market exists.",
    section4Title: "Is it legal to buy lost parcels?",
    section4Body:
      "Yes—when parcels are sold through liquidation channels after they’re no longer reclaimable/processable as standard deliveries. Choose transparent sellers and avoid unrealistic guarantees (e.g., “guaranteed smartphone”). Variability is part of the format.",

    siloTitle: "Dedicated guides: Poste & Amazon",
    siloIntro: "Want to go deeper? Explore dedicated guides for major logistic streams.",
    siloHub: "Lost Parcels for sale",
    siloPoste: "Lost Parcels Poste",
    siloAmazon: "Lost Parcels Amazon",

    shopTitle: "Buy lost parcels on KiloMystery",
    shopIntro: "Choose KiloMystery Box, select weight (1–10 kg) and place your order. Prices and formats are listed below.",

    linksTitle: "Helpful internal links",
    linksBody: "Compare formats and check shipping/returns:",
    linkProducts: "Go to Products",
    linkMysteryBox: "Mystery Box guide",
    linkHowItWorks: "How it works",
    linkShipping: "Shipping",
    linkReturns: "Returns",

    linksMoreTitle: "Resources & related pages",
    linksMoreBody: "More useful pages while you decide (FAQ, blog, press and policies):",
    linkFaq: "FAQ",
    linkBlog: "Blog",
    linkPress: "Press",
    linkAbout: "About us",
    linkContact: "Contact",
    linkPrivacy: "Privacy",
    linkTerms: "Terms",

    faqTitle: "FAQ – Lost Parcels",
    faqIntro: "Quick answers about lost parcels, unclaimed returns, and buying online.",
    faqs: [
      {
        q: "What are lost parcels?",
        a: "They are undelivered or unclaimed shipments that, after delivery/return procedures, can become liquidation stock in some cases.",
      },
      {
        q: "How do parcels get lost?",
        a: "Wrong/incomplete address, damaged labels, scanning errors in sorting centers, or unclaimed pickup/return processes.",
      },
      {
        q: "Do unclaimed parcels always get destroyed?",
        a: "Not always. Some are destroyed, others are liquidated in lots to recover value and free warehouse space.",
      },
      {
        q: "Is it legal to buy lost parcels?",
        a: "Yes, when sourced via liquidation and no longer reclaimable/processable as standard deliveries. Transparency matters.",
      },
      {
        q: "What can be inside?",
        a: "Variable contents: electronics, accessories, clothing, home items, and more. No guaranteed list—variability is the point.",
      },
      {
        q: "Can I return it?",
        a: RETURNS_SUMMARY.en,
      },
      {
        q: "Do you ship with tracking?",
        a: "Yes, tracking is provided when available. See the Shipping page for details.",
      },
    ],

    finalTitle: "Ready to try lost parcels?",
    finalBody: "If you searched for “lost parcels for sale”, this page gives you clarity and direct access to products. Choose a format and start the unboxing.",
    finalPrimary: "Shop now",
    finalSecondary: "Contact us",
  },

  es: {
    title: "Venta de paquetes perdidos (1–10 kg) | KiloMystery",
    description:
      "Venta de paquetes perdidos online: elige KiloMystery Box de 1 a 10 kg. Guía clara sobre paquetes perdidos, devoluciones no reclamadas y compra transparente.",
    seoHubLine: "SEO hub: venta de paquetes perdidos • keyword: comprar paquetes perdidos online",

    h1: "Venta de paquetes perdidos: qué son y cómo comprarlos online",
    intro:
      "Los paquetes perdidos son envíos que no llegan al destinatario o no se recogen tras varios intentos. En algunos casos, en lugar de destruirse, se recuperan y se venden en lotes de liquidación. Aquí tienes una explicación clara y acceso directo a los formatos disponibles.",

    venditaTitle: "Comprar paquetes perdidos online: precios y formatos",
    venditaIntro:
      "En KiloMystery puedes comprar paquetes perdidos en formato sorpresa eligiendo peso (1–10 kg). El contenido es variable: la transparencia está en el proceso, no en promesas irreales.",
    venditaBullets: [
      "El contenido de KiloMystery Box es sorpresa en todos los pesos.",
      "Formatos 1, 2, 3, 5, 10 kg con precios claros (incluye €/kg).",
      "Peso neto con tolerancia ±3% y precinto con ID de lote y fecha.",
      "Envío con seguimiento cuando esté disponible (ver política de Envíos).",
    ],

    whyTitle: "Por qué existen (y por qué se revenden)",
    whyBullets: [
      "Los grandes centros logísticos procesan miles de paquetes por hora: hay incidencias.",
      "Etiquetas dañadas o datos incompletos pueden hacer el envío imposible de entregar.",
      "Las devoluciones no recogidas ocupan espacio y generan costes.",
      "Liquidar lotes suele ser más eficiente que almacenar o destruir.",
    ],

    ctaPrimary: "Comprar Paquetes Perdidos",
    ctaSecondary: "Cómo funciona",

    section1Title: "Cómo se pierden los paquetes",
    section1Body:
      "Pueden perderse por dirección errónea, código postal incorrecto, etiqueta ilegible o dañada. En centros de clasificación, errores de escaneo o manipulación pueden desviar el envío. Si no se puede identificar al destinatario o remitente, pasa a gestión especial.",
    section2Title: "Devoluciones y paquetes no recogidos",
    section2Body:
      "Una fuente importante son los paquetes no recogidos: fallan intentos de entrega, quedan en punto de recogida y luego vuelven. Si el remitente no los reclama (o falla el proceso), pueden convertirse en stock de almacén.",
    section3Title: "Del almacén a la destrucción (y por qué algunos se salvan)",
    section3Body:
      "Guardar paquetes cuesta dinero (espacio y gestión). Algunos se destruyen, otros se liquidan en lotes para recuperar valor y liberar espacio. Así existe el mercado de liquidación de paquetes perdidos.",
    section4Title: "¿Es legal comprar paquetes perdidos?",
    section4Body:
      "Sí, cuando provienen de canales de liquidación tras no ser reclamables/gestionables como entregas estándar. Elige vendedores transparentes y evita garantías irreales: la variabilidad forma parte del formato.",

    siloTitle: "Guías dedicadas: Poste y Amazon",
    siloIntro: "Explora guías específicas sobre las principales fuentes logísticas.",
    siloHub: "Venta de paquetes perdidos",
    siloPoste: "Paquetes perdidos Poste",
    siloAmazon: "Paquetes perdidos Amazon",

    shopTitle: "Compra paquetes perdidos en KiloMystery",
    shopIntro: "Elige KiloMystery Box, selecciona el peso (1–10 kg) y realiza el pedido. Abajo tienes precios y formatos.",

    linksTitle: "Enlaces internos útiles",
    linksBody: "Compara formatos y revisa envíos/devoluciones:",
    linkProducts: "Ver Productos",
    linkMysteryBox: "Guía Mystery Box",
    linkHowItWorks: "Cómo funciona",
    linkShipping: "Envíos",
    linkReturns: "Devoluciones",

    linksMoreTitle: "Recursos y páginas relacionadas",
    linksMoreBody: "Otras páginas útiles mientras decides (FAQ, blog, prensa y políticas):",
    linkFaq: "FAQ",
    linkBlog: "Blog",
    linkPress: "Prensa",
    linkAbout: "Quiénes somos",
    linkContact: "Contacto",
    linkPrivacy: "Privacidad",
    linkTerms: "Términos",

    faqTitle: "FAQ – Paquetes perdidos",
    faqIntro: "Respuestas rápidas sobre paquetes perdidos y compras online.",
    faqs: [
      {
        q: "¿Qué son los paquetes perdidos?",
        a: "Envíos no entregados o no recogidos que, tras procesos de devolución/gestión, pueden acabar en lotes de liquidación en algunos casos.",
      },
      {
        q: "¿Cómo se pierden?",
        a: "Dirección incorrecta/incompleta, etiquetas dañadas, errores de escaneo o devoluciones no recogidas.",
      },
      {
        q: "¿Siempre se destruyen?",
        a: "No siempre. Algunos se destruyen y otros se liquidan en lotes para recuperar valor y liberar espacio.",
      },
      {
        q: "¿Es legal comprarlos?",
        a: "Sí, si provienen de liquidación y ya no son reclamables/gestionables como entregas estándar. La transparencia importa.",
      },
      {
        q: "¿Qué puede haber dentro?",
        a: "Contenido variable: electrónica, accesorios, ropa, hogar, etc. No hay lista garantizada.",
      },
      {
        q: "¿Se puede devolver?",
        a: RETURNS_SUMMARY.es,
      },
      {
        q: "¿Envío con tracking?",
        a: "Sí, con seguimiento cuando esté disponible. Mira la página de envíos.",
      },
    ],

    finalTitle: "¿Listo para probar paquetes perdidos?",
    finalBody: "Si buscabas “venta de paquetes perdidos”, aquí tienes una guía clara y acceso directo a productos. Elige un formato y empieza el unboxing.",
    finalPrimary: "Comprar ahora",
    finalSecondary: "Contactar",
  },

  fr: {
    title: "Vente de colis perdus (1–10 kg) | KiloMystery",
    description:
      "Vente de colis perdus en ligne : choisissez KiloMystery Box de 1 à 10 kg. Guide clair sur colis perdus, retours non réclamés et achat transparent.",
    seoHubLine: "SEO hub: vente de colis perdus • keyword: acheter des colis perdus en ligne",

    h1: "Vente de colis perdus : définition et achat en ligne",
    intro:
      "Les colis perdus sont des envois non livrés ou non récupérés après plusieurs tentatives. Dans certains cas, au lieu d’être détruits, ils sont récupérés et vendus en lots de liquidation. Ici, tu trouves une explication claire et l’accès direct aux formats disponibles.",

    venditaTitle: "Acheter des colis perdus en ligne : prix et formats",
    venditaIntro:
      "Sur KiloMystery, tu peux acheter des colis perdus en format surprise en choisissant le poids (1–10 kg). Le contenu est variable : la transparence est dans le processus, pas dans des promesses irréalistes.",
    venditaBullets: [
      "Le contenu de la KiloMystery Box reste une surprise quel que soit le poids.",
      "Formats 1, 2, 3, 5, 10 kg avec prix clairs (€/kg inclus).",
      "Poids net ±3 % et scellé avec ID de lot et date.",
      "Livraison avec suivi quand disponible (voir politique Livraison).",
    ],

    whyTitle: "Pourquoi les colis perdus existent (et pourquoi ils sont revendus)",
    whyBullets: [
      "Les hubs de tri traitent des milliers de colis/heure : des incidents arrivent.",
      "Étiquettes abîmées ou données incomplètes : colis non livrables.",
      "Les retours non récupérés prennent de la place et coûtent cher.",
      "La liquidation de lots est souvent plus efficace que le stockage ou la destruction.",
    ],

    ctaPrimary: "Acheter des Colis Perdus",
    ctaSecondary: "Comment ça marche",

    section1Title: "Comment un colis devient “perdu”",
    section1Body:
      "Adresse incorrecte, code postal erroné, étiquette illisible/abîmée : des causes simples peuvent suffire. Dans les centres de tri, des erreurs de scan ou de manutention peuvent dévier un colis. Si l’identification expéditeur/destinataire échoue, le colis passe en gestion spéciale.",
    section2Title: "Retours et colis non récupérés",
    section2Body:
      "Une source majeure : les colis non récupérés. Après échecs de livraison, le colis reste en point relais puis repart. Si l’expéditeur ne le réclame pas (ou si le retour échoue), il peut devenir du stock d’entrepôt.",
    section3Title: "Entrepôt, destruction… ou liquidation",
    section3Body:
      "Stocker coûte cher : espace, gestion, main-d’œuvre. Certains colis sont détruits, d’autres sont liquidés en lots pour récupérer de la valeur et libérer de l’espace. C’est le principe du marché des colis perdus.",
    section4Title: "Est-ce légal d’acheter des colis perdus ?",
    section4Body:
      "Oui, quand ils proviennent de canaux de liquidation après ne plus être réclamables/traitables comme livraisons standard. Choisis des vendeurs transparents et évite les promesses irréalistes : la variabilité fait partie du format.",

    siloTitle: "Guides dédiés : Poste et Amazon",
    siloIntro: "Approfondis avec des guides sur les principaux flux logistiques.",
    siloHub: "Vente de colis perdus",
    siloPoste: "Colis perdus Poste",
    siloAmazon: "Colis perdus Amazon",

    shopTitle: "Acheter sur KiloMystery",
    shopIntro: "Choisis KiloMystery Box, sélectionne le poids (1–10 kg) et commande. Prix et formats ci-dessous.",

    linksTitle: "Liens internes utiles",
    linksBody: "Comparer les formats et consulter livraison/retours :",
    linkProducts: "Voir les Produits",
    linkMysteryBox: "Guide Mystery Box",
    linkHowItWorks: "Comment ça marche",
    linkShipping: "Livraison",
    linkReturns: "Retours",

    linksMoreTitle: "Ressources & pages associées",
    linksMoreBody: "D’autres pages utiles pendant ta décision (FAQ, blog, presse, politiques) :",
    linkFaq: "FAQ",
    linkBlog: "Blog",
    linkPress: "Presse",
    linkAbout: "À propos",
    linkContact: "Contact",
    linkPrivacy: "Confidentialité",
    linkTerms: "Conditions",

    faqTitle: "FAQ – Colis perdus",
    faqIntro: "Réponses rapides sur les colis perdus et l’achat en ligne.",
    faqs: [
      {
        q: "Qu’est-ce qu’un colis perdu ?",
        a: "Un envoi non livré ou non récupéré qui, après procédures, peut finir en lot de liquidation dans certains cas.",
      },
      {
        q: "Comment les colis se perdent-ils ?",
        a: "Adresse incomplète, étiquette abîmée, erreurs de scan/manutention, retours non récupérés.",
      },
      {
        q: "Sont-ils toujours détruits ?",
        a: "Non. Certains sont détruits, d’autres liquidés en lots pour récupérer de la valeur.",
      },
      {
        q: "Est-ce légal d’en acheter ?",
        a: "Oui, si la source est une liquidation et que le colis n’est plus réclamable/traitable comme livraison standard.",
      },
      {
        q: "Que peut-on trouver dedans ?",
        a: "Contenu variable : électronique, accessoires, vêtements, maison… aucune liste garantie.",
      },
      {
        q: "Peut-on retourner ?",
        a: RETURNS_SUMMARY.fr,
      },
      {
        q: "Livraison avec suivi ?",
        a: "Oui, avec tracking quand disponible. Voir la page Livraison.",
      },
    ],

    finalTitle: "Prêt à tester les colis perdus ?",
    finalBody: "Si tu cherchais “vente de colis perdus”, cette page explique clairement et te permet d’acheter directement. Choisis un format et lance l’unboxing.",
    finalPrimary: "Acheter maintenant",
    finalSecondary: "Nous contacter",
  },

  de: {
    title: "Verlorene Pakete kaufen (1–10 kg) | KiloMystery",
    description:
      "Verlorene Pakete online kaufen: KiloMystery Box von 1 bis 10 kg. Klare Erklärung zu verlorenen Paketen, nicht abgeholten Rücksendungen und transparentem Kauf.",
    seoHubLine: "SEO hub: verlorene pakete kaufen • keyword: verlorene pakete online",

    h1: "Verlorene Pakete kaufen: was sie sind und wie der Online-Kauf funktioniert",
    intro:
      "Verlorene Pakete sind Sendungen, die nicht zugestellt werden oder nach Zustellversuchen nicht abgeholt werden. In manchen Fällen werden sie nicht zerstört, sondern als Liquidationsware weiterverkauft. Hier findest du eine klare Erklärung und direkten Zugang zu den verfügbaren Formaten.",

    venditaTitle: "Verlorene Pakete online kaufen: Preise und Formate",
    venditaIntro:
      "Bei KiloMystery kannst du verlorene Pakete im Überraschungsformat kaufen: wähle Gewicht (1–10 kg). Der Inhalt ist variabel: Transparenz steckt im Prozess, nicht in unrealistischen Versprechen.",
    venditaBullets: [
      "Der Inhalt der KiloMystery Box bleibt bei jedem Gewicht eine Überraschung.",
      "1, 2, 3, 5, 10 kg Formate mit klaren Preisen (inkl. €/kg).",
      "Nettogewicht ±3 % und Siegel mit Posten-ID und Datum.",
      "Versand mit Tracking, wenn verfügbar (siehe Versand-Policy).",
    ],

    whyTitle: "Warum verlorene Pakete existieren (und warum sie verkauft werden)",
    whyBullets: [
      "Große Sortierzentren verarbeiten tausende Pakete pro Stunde – Ausnahmen passieren.",
      "Beschädigte Labels oder unvollständige Daten machen Pakete unzustellbar.",
      "Nicht abgeholte Rücksendungen kosten Lagerfläche und Handling.",
      "Liquidation ist oft effizienter als lange Lagerung oder Zerstörung.",
    ],

    ctaPrimary: "Verlorene Pakete kaufen",
    ctaSecondary: "So funktioniert’s",

    section1Title: "Wie Pakete verloren gehen",
    section1Body:
      "Falsche Adresse, falsche PLZ, unleserliche/beschädigte Labels: schon kleine Ursachen reichen. In Sortierzentren können Scan- oder Handlingfehler Sendungen umleiten. Wenn Absender/Empfänger nicht mehr eindeutig identifizierbar sind, landen Pakete in Sonderprozessen.",
    section2Title: "Rückläufer & nicht abgeholte Sendungen",
    section2Body:
      "Eine wichtige Quelle sind nicht abgeholte Sendungen: Zustellung scheitert, Paket liegt im Abholpunkt und wird zurückgesendet. Wenn der Absender es nicht zurücknimmt (oder der Prozess scheitert), wird es zum Lagerbestand/Lot.",
    section3Title: "Vom Lager zur Zerstörung (oder Liquidation)",
    section3Body:
      "Lagerung kostet: Platz, Verwaltung, Arbeit. Einige Pakete werden zerstört, andere als Lots liquidiert, um Wert zurückzugewinnen und Lager zu leeren. Daraus entsteht der Markt für verlorene Pakete.",
    section4Title: "Ist der Kauf legal?",
    section4Body:
      "Ja, wenn die Ware aus Liquidationskanälen stammt und nicht mehr als Standardzustellung reklamierbar/abwickelbar ist. Kaufe bei transparenten Anbietern und vermeide unrealistische Versprechen – Variabilität gehört dazu.",

    siloTitle: "Spezial-Guides: Poste & Amazon",
    siloIntro: "Vertiefe das Thema mit Guides zu den wichtigsten Logistik-Flüssen.",
    siloHub: "Verlorene Pakete kaufen",
    siloPoste: "Verlorene Pakete Poste",
    siloAmazon: "Verlorene Pakete Amazon",

    shopTitle: "Verlorene Pakete bei KiloMystery kaufen",
    shopIntro: "Wähle KiloMystery Box, Gewicht (1–10 kg) auswählen und bestellen. Preise und Formate findest du unten.",

    linksTitle: "Nützliche interne Links",
    linksBody: "Vergleiche Formate und prüfe Versand/Rückgabe:",
    linkProducts: "Zu den Produkten",
    linkMysteryBox: "Mystery-Box-Guide",
    linkHowItWorks: "So funktioniert’s",
    linkShipping: "Versand",
    linkReturns: "Rückgabe",

    linksMoreTitle: "Ressourcen & verwandte Seiten",
    linksMoreBody: "Weitere nützliche Seiten (FAQ, Blog, Presse und Richtlinien):",
    linkFaq: "FAQ",
    linkBlog: "Blog",
    linkPress: "Presse",
    linkAbout: "Über uns",
    linkContact: "Kontakt",
    linkPrivacy: "Datenschutz",
    linkTerms: "AGB",

    faqTitle: "FAQ – Verlorene Pakete",
    faqIntro: "Kurze Antworten zu verlorenen Paketen und Online-Kauf.",
    faqs: [
      {
        q: "Was sind verlorene Pakete?",
        a: "Nicht zugestellte oder nicht abgeholte Sendungen, die nach Prozessen in manchen Fällen als Liquidationslots verkauft werden können.",
      },
      {
        q: "Wie gehen Pakete verloren?",
        a: "Unvollständige/falsche Adresse, beschädigte Labels, Scan-/Handlingfehler, nicht abgeholte Rücksendungen.",
      },
      {
        q: "Werden sie immer zerstört?",
        a: "Nein. Einige werden zerstört, andere als Lots liquidiert, um Wert zurückzugewinnen.",
      },
      {
        q: "Ist es legal, sie zu kaufen?",
        a: "Ja, wenn sie aus Liquidation stammen und nicht mehr als Standardzustellung abwickelbar sind. Transparenz ist entscheidend.",
      },
      {
        q: "Was kann drin sein?",
        a: "Variabler Inhalt: Elektronik, Zubehör, Kleidung, Haushalt u. a. Keine garantierte Liste.",
      },
      {
        q: "Kann ich zurückgeben?",
        a: RETURNS_SUMMARY.de,
      },
      {
        q: "Versand mit Tracking?",
        a: "Ja, Tracking wenn verfügbar. Details auf der Versandseite.",
      },
    ],

    finalTitle: "Bereit für verlorene Pakete?",
    finalBody: "Wenn du nach „verlorene Pakete kaufen“ gesucht hast: Hier bekommst du Klarheit und kannst direkt bestellen. Format wählen und unboxen.",
    finalPrimary: "Jetzt kaufen",
    finalSecondary: "Kontakt",
  },
};

/* =========================
   METADATA
========================= */
export async function generateMetadata(props: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const params = await props.params;
  const lang = normLang(params?.lang);
  const c = COPY[lang];
  const url = `${SITE_URL}/${lang}/pacchi-smarriti`;

  return {
    title: c.title,
    description: c.description,
    alternates: {
      canonical: url,
      languages: {
        it: `${SITE_URL}/it/pacchi-smarriti`,
        en: `${SITE_URL}/en/pacchi-smarriti`,
        es: `${SITE_URL}/es/pacchi-smarriti`,
        fr: `${SITE_URL}/fr/pacchi-smarriti`,
        de: `${SITE_URL}/de/pacchi-smarriti`,
      },
    },
    openGraph: {
      title: c.title,
      description: c.description,
      url,
      type: "article",
    },
  };
}

/* =========================
   PAGE
========================= */
export default async function PacchiSmarritiPage(props: { params: Promise<{ lang: string }> }) {
  const params = await props.params;
  const lang = normLang(params?.lang);
  const c = COPY[lang];
  const pageUrl = `${SITE_URL}/${lang}/pacchi-smarriti`;

  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: c.faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  const breadcrumbJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "KiloMystery", item: `${SITE_URL}/${lang}` },
      { "@type": "ListItem", position: 2, name: c.h1, item: pageUrl },
    ],
  };

  const webPageLd = webPageJsonLd({ siteUrl: SITE_URL, lang, title: c.title, description: c.description });
  const itemListLd = boxCollectionJsonLd(SITE_URL, lang);

  return (
    <>
      <Header lang={lang} />

      <main className="container py-10 space-y-10">
        {/* JSON-LD */}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(webPageLd) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListLd) }} />

        {/* HERO */}
        <header className="max-w-3xl">
          <p className="text-white/60 text-sm">{c.seoHubLine}</p>
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight mt-2">{c.h1}</h1>
          <p className="text-white/75 mt-4 text-lg leading-relaxed">{c.intro}</p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link href={`/${lang}/products`} className="btn btn-brand px-6 py-3 font-bold">
              {c.ctaPrimary}
            </Link>
            <Link href={`/${lang}/how-it-works`} className="btn btn-ghost px-6 py-3 font-bold">
              {c.ctaSecondary}
            </Link>
          </div>
        </header>

        {/* VENDITA */}
        <section className="card">
          <h2 className="text-2xl font-extrabold">{c.venditaTitle}</h2>
          <p className="text-white/75 mt-3 leading-relaxed">{c.venditaIntro}</p>

          <ul className="mt-4 space-y-2 text-white/75">
            {c.venditaBullets.map((b, i) => (
              <li key={i} className="flex gap-2">
                <span aria-hidden className="mt-[2px]">
                  ✅
                </span>
                <span>{b}</span>
              </li>
            ))}
          </ul>

          <div className="mt-5 flex flex-wrap gap-3">
            <Link href={`/${lang}/products`} className="btn btn-brand">
              {c.linkProducts}
            </Link>
            <Link href={`/${lang}/policy/shipping`} className="btn btn-ghost">
              {c.linkShipping}
            </Link>
            <Link href={`/${lang}/policy/returns`} className="btn btn-ghost">
              {c.linkReturns}
            </Link>
          </div>
        </section>

        {/* WHY */}
        <section className="card">
          <h2 className="text-2xl font-extrabold">{c.whyTitle}</h2>
          <ul className="mt-4 space-y-2 text-white/75">
            {c.whyBullets.map((b, i) => (
              <li key={i} className="flex gap-2">
                <span aria-hidden className="mt-[2px]">
                  ✅
                </span>
                <span>{b}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* SECTIONS */}
        <section className="grid md:grid-cols-2 gap-5">
          <article className="card">
            <h2 className="text-2xl font-extrabold">{c.section1Title}</h2>
            <p className="text-white/75 mt-3 leading-relaxed">{c.section1Body}</p>
          </article>

          <article className="card">
            <h2 className="text-2xl font-extrabold">{c.section2Title}</h2>

            {/* ✅ Contextual links (silo) */}
            <p className="text-white/75 mt-3 leading-relaxed">
              {c.section2Body}{" "}
              {lang === "it" ? (
                <>
                  In particolare, molti stock derivano da{" "}
                  <Link href={`/${lang}/pacchi-smarriti-poste`} className="underline hover:text-white">
                    pacchi smarriti Poste
                  </Link>{" "}
                  e da{" "}
                  <Link href={`/${lang}/pacchi-smarriti-amazon`} className="underline hover:text-white">
                    resi Amazon non consegnati
                  </Link>
                  .
                </>
              ) : (
                <>
                  Explore dedicated guides:{" "}
                  <Link href={`/${lang}/pacchi-smarriti-poste`} className="underline hover:text-white">
                    Poste
                  </Link>{" "}
                  and{" "}
                  <Link href={`/${lang}/pacchi-smarriti-amazon`} className="underline hover:text-white">
                    Amazon
                  </Link>
                  .
                </>
              )}
            </p>
          </article>

          <article className="card md:col-span-2">
            <h2 className="text-2xl font-extrabold">{c.section3Title}</h2>
            <p className="text-white/75 mt-3 leading-relaxed">{c.section3Body}</p>
          </article>

          <article className="card md:col-span-2">
            <h2 className="text-2xl font-extrabold">{c.section4Title}</h2>
            <p className="text-white/75 mt-3 leading-relaxed">{c.section4Body}</p>
          </article>
        </section>

        {/* ✅ SILO HUB */}
        <section className="card">
          <h2 className="text-2xl font-extrabold">{c.siloTitle}</h2>
          <p className="text-white/75 mt-3">{c.siloIntro}</p>

          <div className="mt-5 grid md:grid-cols-3 gap-3">
            <Link href={`/${lang}/pacchi-smarriti`} className="btn btn-brand">
              {c.siloHub}
            </Link>

            <Link href={`/${lang}/pacchi-smarriti-poste`} className="btn btn-ghost">
              {c.siloPoste}
            </Link>

            <Link href={`/${lang}/pacchi-smarriti-amazon`} className="btn btn-ghost">
              {c.siloAmazon}
            </Link>
          </div>
        </section>

        {/* SHOP INLINE */}
        <section className="card">
          <h2 className="text-2xl font-extrabold">{c.shopTitle}</h2>
          <p className="text-white/75 mt-3 leading-relaxed">{c.shopIntro}</p>

          <div className="mt-6">
            <ProductsTabs lang={lang} />
          </div>
        </section>

        {/* INTERNAL LINKS (core) */}
        <section className="card">
          <h2 className="text-2xl font-extrabold">{c.linksTitle}</h2>
          <p className="text-white/75 mt-3">{c.linksBody}</p>

          <div className="mt-5 flex flex-wrap gap-3">
            <Link href={`/${lang}/products`} className="btn btn-brand">
              {c.linkProducts}
            </Link>
            <Link href={`/${lang}/mystery-box`} className="btn btn-ghost">
              {c.linkMysteryBox}
            </Link>
            <Link href={`/${lang}/how-it-works`} className="btn btn-ghost">
              {c.linkHowItWorks}
            </Link>
            <Link href={`/${lang}/policy/shipping`} className="btn btn-ghost">
              {c.linkShipping}
            </Link>
            <Link href={`/${lang}/policy/returns`} className="btn btn-ghost">
              {c.linkReturns}
            </Link>
          </div>
        </section>

        {/* INTERNAL LINKS (more) */}
        <section className="card">
          <h2 className="text-2xl font-extrabold">{c.linksMoreTitle}</h2>
          <p className="text-white/75 mt-3">{c.linksMoreBody}</p>

          <div className="mt-5 flex flex-wrap gap-3">
            <Link href={`/${lang}/faq`} className="btn btn-ghost">
              {c.linkFaq}
            </Link>
            <Link href={`/${lang}/blog`} className="btn btn-ghost">
              {c.linkBlog}
            </Link>
            <Link href={`/${lang}/press`} className="btn btn-ghost">
              {c.linkPress}
            </Link>
            <Link href={`/${lang}/about`} className="btn btn-ghost">
              {c.linkAbout}
            </Link>
            <Link href={`/${lang}/contact`} className="btn btn-ghost">
              {c.linkContact}
            </Link>
            <Link href={`/${lang}/policy/privacy`} className="btn btn-ghost">
              {c.linkPrivacy}
            </Link>
            <Link href={`/${lang}/policy/terms`} className="btn btn-ghost">
              {c.linkTerms}
            </Link>
          </div>
        </section>

        {/* FAQ */}
        <section className="card">
          <h2 className="text-2xl font-extrabold">{c.faqTitle}</h2>
          <p className="text-white/70 mt-2">{c.faqIntro}</p>

          <div className="mt-5 space-y-3">
            {c.faqs.map((f, idx) => (
              <details key={idx} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                <summary className="cursor-pointer font-bold">{f.q}</summary>
                <p className="text-white/75 mt-2 leading-relaxed">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* FINAL CTA */}
        <section className="card text-center">
          <h2 className="text-2xl font-extrabold">{c.finalTitle}</h2>
          <p className="text-white/75 mt-2">{c.finalBody}</p>

          <div className="mt-5 flex justify-center gap-3 flex-wrap">
            <Link href={`/${lang}/products`} className="btn btn-brand px-7 py-3 font-bold">
              {c.finalPrimary}
            </Link>
            <Link href={`/${lang}/contact`} className="btn btn-ghost px-7 py-3 font-bold">
              {c.finalSecondary}
            </Link>
          </div>
        </section>
      </main>

      <Footer lang={lang} />
    </>
  );
}
