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
    intro: "Una scatola piena di sorprese. Elettronica, multimedia, elettrodomestici e molto altro. Scegli il tuo formato e scopri cosa contiene.",
    discover: "Scopri le Amazon Returns Box",
    lead: "Veri resi Amazon non testati, selezionati e confezionati da KiloMystery. Apri un unico scatolone e scopri direttamente prodotti, confezioni originali ed eventuali pacchetti ancora chiusi.",
    categoriesTitle: "Cosa potresti trovare",
    categories: ["Elettronica", "Multimedia", "Accessori tecnologici", "Piccoli elettrodomestici", "Casa e lifestyle", "Gadget e altri prodotti"],
    conditionTitle: "Resi non testati",
    condition: "I prodotti possono avere condizioni diverse. Il contenuto di ogni box varia e il funzionamento dei singoli articoli non è verificato.",
    differenceTitle: "Un solo scatolone da aprire",
    difference: "Nelle Mystery Box postali trovi pacchi da aprire uno alla volta. Qui trovi gli articoli direttamente nello scatolone, con eventuali confezioni e pacchetti chiusi.",
    formats: "Scegli il formato", recommended: "Consigliato", preview: "Anteprima dimostrativa",
    imageNote: "Immagine illustrativa", confirm: "Conferma scelta in demo", selected: "Formato selezionato",
    done: "Scelta confermata nella demo.", noOrders: "Anteprima senza acquisti o pagamenti.",
  },
  en: {
    strip: "BEYOND PARCELS. NOW GENUINE AMAZON RETURNS TOO.",
    intro: "A box full of surprises. Electronics, multimedia, small appliances and more. Choose your format and see what’s inside.",
    discover: "Discover the Amazon Returns Box",
    lead: "Genuine, untested Amazon returns selected and packed by KiloMystery. Open one carton to find items, original packaging and occasionally sealed parcels right inside.",
    categoriesTitle: "What you might find",
    categories: ["Electronics", "Multimedia", "Tech accessories", "Small appliances", "Home and lifestyle", "Gadgets and other items"],
    conditionTitle: "Untested returns",
    condition: "Items can be in different conditions. Contents vary and individual items have not been tested.",
    differenceTitle: "One carton to open",
    difference: "In our postal Mystery Boxes, you unwrap parcels one by one. Here, the items are right inside the carton, sometimes in original packaging or sealed parcels.",
    formats: "Choose your format", recommended: "Recommended", preview: "Demo preview",
    imageNote: "Illustrative image", confirm: "Confirm demo selection", selected: "Selected format",
    done: "Selection confirmed in the demo.", noOrders: "Preview only. No purchases or payments.",
  },
  es: {
    strip: "MÁS QUE PAQUETES. AHORA TAMBIÉN DEVOLUCIONES REALES DE AMAZON.",
    intro: "Una caja llena de sorpresas. Electrónica, multimedia, pequeños electrodomésticos y mucho más. Elige tu formato y descubre qué contiene.",
    discover: "Descubre las Amazon Returns Box",
    lead: "Devoluciones reales de Amazon sin probar, seleccionadas y empaquetadas por KiloMystery. Abre una sola caja y encuentra directamente artículos, envases originales y, en ocasiones, paquetes cerrados.",
    categoriesTitle: "Qué puedes encontrar",
    categories: ["Electrónica", "Multimedia", "Accesorios tecnológicos", "Pequeños electrodomésticos", "Hogar y estilo de vida", "Gadgets y otros artículos"],
    conditionTitle: "Devoluciones sin probar",
    condition: "El estado de los artículos puede variar. El contenido cambia de una caja a otra y el funcionamiento individual no se ha comprobado.",
    differenceTitle: "Una sola caja que abrir",
    difference: "En las Mystery Box postales abres paquetes uno a uno. Aquí encuentras los artículos directamente en la caja, a veces en su envase original o en paquetes cerrados.",
    formats: "Elige el formato", recommended: "Recomendado", preview: "Vista previa demostrativa",
    imageNote: "Imagen ilustrativa", confirm: "Confirma la selección de prueba", selected: "Formato seleccionado",
    done: "Selección confirmada en la demo.", noOrders: "Vista previa sin compras ni pagos.",
  },
  fr: {
    strip: "PLUS QUE DES COLIS. DÉSORMAIS AUSSI DE VRAIS RETOURS AMAZON.",
    intro: "Une boîte pleine de surprises. Électronique, multimédia, petit électroménager et bien plus encore. Choisissez votre format et découvrez son contenu.",
    discover: "Découvrez les Amazon Returns Box",
    lead: "De vrais retours Amazon non testés, sélectionnés et emballés par KiloMystery. Ouvrez un seul carton pour y trouver directement des articles, des emballages d’origine et parfois des paquets encore fermés.",
    categoriesTitle: "Ce que vous pourriez trouver",
    categories: ["Électronique", "Multimédia", "Accessoires tech", "Petit électroménager", "Maison et lifestyle", "Gadgets et autres articles"],
    conditionTitle: "Retours non testés",
    condition: "L’état des articles peut varier. Le contenu change d’une boîte à l’autre et le fonctionnement de chaque article reste à vérifier.",
    differenceTitle: "Un seul carton à ouvrir",
    difference: "Dans les Mystery Boxes postales, vous ouvrez les colis un à un. Ici, les articles se trouvent directement dans le carton, parfois dans leur emballage d’origine ou un paquet fermé.",
    formats: "Choisissez votre format", recommended: "Recommandé", preview: "Aperçu de démonstration",
    imageNote: "Image illustrative", confirm: "Confirmer le choix en démo", selected: "Format sélectionné",
    done: "Choix confirmé dans la démo.", noOrders: "Aperçu sans achat ni paiement.",
  },
  de: {
    strip: "MEHR ALS PAKETE. JETZT AUCH ECHTE AMAZON-RETOUREN.",
    intro: "Eine Box voller Überraschungen. Elektronik, Multimedia, kleine Haushaltsgeräte und mehr. Wähle dein Format und entdecke den Inhalt.",
    discover: "Entdecke die Amazon Returns Box",
    lead: "Echte, ungeprüfte Amazon-Retouren, von KiloMystery ausgewählt und verpackt. Öffne einen Karton und entdecke Artikel, Originalverpackungen und gelegentlich verschlossene Päckchen direkt darin.",
    categoriesTitle: "Was du finden könntest",
    categories: ["Elektronik", "Multimedia", "Technikzubehör", "Kleine Haushaltsgeräte", "Wohnen und Lifestyle", "Gadgets und weitere Artikel"],
    conditionTitle: "Ungeprüfte Retouren",
    condition: "Der Zustand der Artikel kann variieren. Jede Box enthält eine andere Auswahl. Die Funktion der einzelnen Artikel wurde nicht geprüft.",
    differenceTitle: "Ein Karton zum Öffnen",
    difference: "Bei unseren Postpaket-Mystery-Boxen öffnest du die Päckchen einzeln. Hier liegen die Artikel direkt im Karton, teilweise in Originalverpackungen oder verschlossenen Päckchen.",
    formats: "Wähle dein Format", recommended: "Empfohlen", preview: "Demo-Vorschau",
    imageNote: "Beispielbild", confirm: "Demo-Auswahl bestätigen", selected: "Ausgewähltes Format",
    done: "Auswahl in der Demo bestätigt.", noOrders: "Vorschau ohne Kauf oder Zahlung.",
  },
} satisfies Record<Lang, {
  strip: string; intro: string; discover: string; lead: string; categoriesTitle: string; categories: string[];
  conditionTitle: string; condition: string; differenceTitle: string; difference: string; formats: string;
  recommended: string; preview: string; imageNote: string; confirm: string; selected: string; done: string; noOrders: string;
}>;
