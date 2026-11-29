import type { Lang } from "@/i18n/lang";
import { explorerDimensions } from "./box-choreography";
import { returnsCopy } from "../returns/copy";

export type Line = "postal" | "returns" | "explorer";
export const linePaths = {postal:"/kilomystery-box",returns:"/amazon-returns-box",explorer:"/explorer-box"} as const;
export const lineNames = {postal:"KiloMystery Box",returns:"Amazon Returns Box",explorer:"Explorer Edition"} as const;
export const money = (lang:Lang,cents:number) => new Intl.NumberFormat(lang,{style:"currency",currency:"EUR"}).format(cents/100);

const locales = {
  it: {
    collection:"Tre modi di vivere la sorpresa.", catalog:"Tutte le esperienze", all:"Tutti", filters:["Pacchi postali","Resi Amazon","Explorer · mista"],
    taglines:["L’originale","La nuova scoperta","L’esperienza completa"],
    postal:"Veri pacchi postali non reclamati. Scegli la tua box al kg e apri i pacchi uno alla volta.",
    explorerTitle:"DUE MONDI. UN’UNICA GRANDE SORPRESA.",
    explorer:"L’esperienza KiloMystery più completa. Veri pacchi postali non reclamati e un mix casuale di resi Amazon non testati, insieme in un’unica box in formato gigante.",
    explore:"Scopri la Explorer Edition", postalLink:"Scopri la KiloMystery Box", from:"Da", weight:"Scegli il peso", quantity:"Quantità",
    explorerFormat:"Formato gigante", dimensionStatus:"dimensioni proposte, da confermare", catalogDescription:"Scopri KiloMystery Box, Amazon Returns Box ed Explorer Edition in formato gigante.",
    proportions:"La combinazione varia da box a box. Proporzioni, peso e numero di prodotti non sono garantiti.",
    open:"Apri la box", close:"Richiudi la box", view3d:"Scena interattiva", photo:"Vista illustrativa",
    illustrative:"Contenuto illustrativo. Ogni box contiene un assortimento casuale e differente.",
    compare:"Quale esperienza fa per te?", details:"Dettagli e domande", selected:"La tua selezione", next:"Esplora anche",
    faqFormat:"Come si sceglie?", faqContents:"Cosa posso trovare?",
    postalFormat:"Scegli il peso fra le pezzature esistenti. Il prezzo si aggiorna in base alla variante selezionata.",
    returnsFormat:"Scegli solo fra i formati S, M e XL.",
    untested:"I prodotti possono essere nuovi, usati, incompleti, difettosi o non funzionanti. Il funzionamento dei singoli articoli non è verificato.",
  },
  en: {
    collection:"Three ways to discover the unexpected.", catalog:"Explore the collection", all:"All", filters:["Postal parcels","Amazon returns","Explorer · mixed"],
    taglines:["The original","The new discovery","The complete experience"], postal:"Genuine unclaimed postal parcels. Choose your box by weight and open the parcels one by one.",
    explorerTitle:"TWO WORLDS. ONE BIG SURPRISE.", explorer:"The complete KiloMystery experience. Genuine unclaimed postal parcels and a random mix of untested Amazon returns in one giant box.",
    explore:"Discover Explorer Edition", postalLink:"Discover KiloMystery Box", from:"From", weight:"Choose your weight", quantity:"Quantity",
    explorerFormat:"Giant format", dimensionStatus:"proposed dimensions, to be confirmed", catalogDescription:"Discover KiloMystery Box, Amazon Returns Box and the giant-format Explorer Edition.",
    proportions:"The mix varies by box. No proportions, weight or number of items are guaranteed.",
    open:"Open the box", close:"Close the box", view3d:"Interactive view", photo:"Illustrative view", illustrative:"Illustrative contents. Each box contains a different random assortment.",
    compare:"Which experience suits you?", details:"Details and questions", selected:"Your selection", next:"Explore more",
    faqFormat:"How do I choose?", faqContents:"What might I find?",
    postalFormat:"Choose an existing weight. The price updates when you select a variant.", returnsFormat:"Choose S, M or XL.",
    untested:"Items may be new, used, incomplete, defective or non-working. Individual items have not been functionally tested.",
  },
  es: {
    collection:"Tres formas de vivir la sorpresa.", catalog:"Todas las experiencias", all:"Todos", filters:["Paquetes postales","Devoluciones de Amazon","Explorer · mixta"],
    taglines:["La original","El nuevo descubrimiento","La experiencia completa"], postal:"Paquetes postales auténticos sin reclamar. Elige el peso y abre los paquetes uno a uno.",
    explorerTitle:"DOS MUNDOS. UNA GRAN SORPRESA.", explorer:"La experiencia KiloMystery más completa. Paquetes postales sin reclamar y un surtido aleatorio de devoluciones de Amazon sin probar en una caja de formato gigante.",
    explore:"Descubre Explorer Edition", postalLink:"Descubre KiloMystery Box", from:"Desde", weight:"Elige el peso", quantity:"Cantidad",
    explorerFormat:"Formato gigante", dimensionStatus:"dimensiones propuestas, por confirmar", catalogDescription:"Descubre KiloMystery Box, Amazon Returns Box y Explorer Edition en formato gigante.",
    proportions:"La combinación varía en cada caja. No se garantizan proporciones, peso ni número de artículos.",
    open:"Abre la caja", close:"Cierra la caja", view3d:"Vista interactiva", photo:"Vista ilustrativa", illustrative:"Contenido ilustrativo. Cada caja contiene un surtido aleatorio y diferente.",
    compare:"¿Qué experiencia prefieres?", details:"Detalles y preguntas", selected:"Tu selección", next:"Explora también",
    faqFormat:"¿Cómo elijo?", faqContents:"¿Qué puedo encontrar?",
    postalFormat:"Elige uno de los pesos disponibles. El precio cambia con la variante.", returnsFormat:"Elige S, M o XL.",
    untested:"Los artículos pueden ser nuevos, usados, incompletos, defectuosos o no funcionar. Su funcionamiento no se ha comprobado.",
  },
  fr: {
    collection:"Trois façons de vivre la surprise.", catalog:"Toutes les expériences", all:"Tout", filters:["Colis postaux","Retours Amazon","Explorer · mixte"],
    taglines:["L’originale","La nouvelle découverte","L’expérience complète"], postal:"De vrais colis postaux non réclamés. Choisissez le poids et ouvrez les colis un par un.",
    explorerTitle:"DEUX MONDES. UNE GRANDE SURPRISE.", explorer:"L’expérience KiloMystery la plus complète. De vrais colis non réclamés et un assortiment aléatoire de retours Amazon non testés dans un carton au format géant.",
    explore:"Découvrez Explorer Edition", postalLink:"Découvrez KiloMystery Box", from:"Dès", weight:"Choisissez le poids", quantity:"Quantité",
    explorerFormat:"Format géant", dimensionStatus:"dimensions proposées, à confirmer", catalogDescription:"Découvrez KiloMystery Box, Amazon Returns Box et Explorer Edition au format géant.",
    proportions:"Le mélange varie selon la box. Les proportions, le poids et le nombre d’articles ne sont pas garantis.",
    open:"Ouvrir la box", close:"Refermer la box", view3d:"Vue interactive", photo:"Vue illustrative", illustrative:"Contenu illustratif. Chaque box contient un assortiment aléatoire différent.",
    compare:"Quelle expérience vous correspond ?", details:"Détails et questions", selected:"Votre sélection", next:"Découvrez aussi",
    faqFormat:"Comment choisir ?", faqContents:"Que puis-je trouver ?",
    postalFormat:"Choisissez un poids existant. Le prix s’ajuste à la variante sélectionnée.", returnsFormat:"Choisissez S, M ou XL.",
    untested:"Les articles peuvent être neufs, d’occasion, incomplets, défectueux ou hors service. Leur fonctionnement n’a pas été testé individuellement.",
  },
  de: {
    collection:"Drei Wege zur Überraschung.", catalog:"Alle Erlebnisse", all:"Alle", filters:["Postpakete","Amazon-Retouren","Explorer · Mix"],
    taglines:["Das Original","Die neue Entdeckung","Das volle Erlebnis"], postal:"Echte nicht abgeholte Postpakete. Wähle das Gewicht und öffne die Pakete einzeln.",
    explorerTitle:"ZWEI WELTEN. EINE GROSSE ÜBERRASCHUNG.", explorer:"Das komplette KiloMystery-Erlebnis. Echte nicht abgeholte Postpakete und eine Zufallsauswahl ungeprüfter Amazon-Retouren in einem Karton im Riesenformat.",
    explore:"Explorer Edition entdecken", postalLink:"KiloMystery Box entdecken", from:"Ab", weight:"Gewicht wählen", quantity:"Menge",
    explorerFormat:"Riesenformat", dimensionStatus:"vorgeschlagene Maße, noch zu bestätigen", catalogDescription:"Entdecke KiloMystery Box, Amazon Returns Box und Explorer Edition im Riesenformat.",
    proportions:"Die Mischung variiert je nach Box. Anteile, Gewicht und Anzahl der Artikel sind nicht garantiert.",
    open:"Box öffnen", close:"Box schließen", view3d:"Interaktive Ansicht", photo:"Beispielansicht", illustrative:"Beispielinhalt. Jede Box enthält eine andere zufällige Auswahl.",
    compare:"Welches Erlebnis passt zu dir?", details:"Details und Fragen", selected:"Deine Auswahl", next:"Mehr entdecken",
    faqFormat:"Wie wähle ich?", faqContents:"Was könnte enthalten sein?",
    postalFormat:"Wähle ein vorhandenes Gewicht. Der Preis richtet sich nach der Variante.", returnsFormat:"Wähle S, M oder XL.",
    untested:"Artikel können neu, gebraucht, unvollständig, defekt oder funktionslos sein. Die Funktion wurde nicht einzeln geprüft.",
  },
};
export const experienceCopy = locales;
export const explorerPreviewDimensions = (lang: Lang) =>
  `${explorerDimensions.join(" × ")} cm · ${experienceCopy[lang].dimensionStatus}`;
export const orderedLines = ["postal","returns","explorer"] as const;
export function lineCopy(lang:Lang,line:Line) {
  const text = experienceCopy[lang];
  switch(line) {
    case "postal":return {tag:text.taglines[0],description:text.postal,link:text.postalLink};
    case "returns":return {tag:text.taglines[1],description:returnsCopy[lang].lead,link:returnsCopy[lang].discover};
    case "explorer":return {tag:text.taglines[2],description:text.explorer,link:text.explore};
  }
}

export const commercialCopy = {
  it:{stockChanged:"La disponibilità del carrello è cambiata. Verifica le quantità.",new:"Novità",preview:"Preview · carrello di prova, pagamenti disattivati",shopPhoto:"Immagine Shopify",returns:"Condizioni di reso"},
  en:{stockChanged:"Cart availability changed. Check your quantities.",new:"New",preview:"Preview · test cart, payments disabled",shopPhoto:"Shopify image",returns:"Returns policy"},
  es:{stockChanged:"Ha cambiado la disponibilidad. Revisa las cantidades del carrito.",new:"Novedad",preview:"Vista previa · carrito de prueba, pagos desactivados",shopPhoto:"Imagen de Shopify",returns:"Política de devoluciones"},
  fr:{stockChanged:"La disponibilité a changé. Vérifie les quantités du panier.",new:"Nouveauté",preview:"Aperçu · panier de test, paiements désactivés",shopPhoto:"Image Shopify",returns:"Politique de retour"},
  de:{stockChanged:"Die Verfügbarkeit hat sich geändert. Prüfe die Mengen im Warenkorb.",new:"Neu",preview:"Vorschau · Testwarenkorb, Zahlungen deaktiviert",shopPhoto:"Shopify-Bild",returns:"Rückgabebedingungen"},
} satisfies Record<Lang,{new:string;preview:string;shopPhoto:string;returns:string;stockChanged:string}>;
