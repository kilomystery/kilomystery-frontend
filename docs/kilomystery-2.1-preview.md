# KiloMystery 2.1 · Unboxing 3D in Preview

Base di confronto `7b892ae`. Ramo `feature/amazon-returns-box`. Le modifiche sono limitate alle viste illustrative e alle scene delle box. La sequenza controllata dallo scroll è presente sulle tre schede prodotto. Homepage e catalogo conservano la struttura approvata.

## Esperienze e verifica visiva

| Scheda | Contenuto della scena | Prove desktop | Prove mobile |
| --- | --- | --- | --- |
| `/it/kilomystery-box` | Cartoni e buste postali sigillati | [Chiusa](previews/kilomystery-2.1/postal-desktop-chiusa.jpg) · [Aperta](previews/kilomystery-2.1/postal-desktop-aperta.jpg) · [Video](previews/kilomystery-2.1/postal-desktop.mp4) | [Chiusa](previews/kilomystery-2.1/postal-mobile-chiusa.jpg) · [Aperta](previews/kilomystery-2.1/postal-mobile-aperta.jpg) · [Video](previews/kilomystery-2.1/postal-mobile.mp4) |
| `/it/amazon-returns-box` | Cuffie, custodia, powerbank, cavo, candela, pochette, confezione e pacco chiuso | [Chiusa](previews/kilomystery-2.1/returns-desktop-chiusa.jpg) · [Aperta](previews/kilomystery-2.1/returns-desktop-aperta.jpg) · [Video](previews/kilomystery-2.1/returns-desktop.mp4) | [Chiusa](previews/kilomystery-2.1/returns-mobile-chiusa.jpg) · [Aperta](previews/kilomystery-2.1/returns-mobile-aperta.jpg) · [Video](previews/kilomystery-2.1/returns-mobile.mp4) |
| `/it/explorer-box` | Pacchi sigillati a sinistra, assortimento misto a destra | [Chiusa](previews/kilomystery-2.1/explorer-desktop-chiusa.jpg) · [Aperta](previews/kilomystery-2.1/explorer-desktop-aperta.jpg) · [Video](previews/kilomystery-2.1/explorer-desktop.mp4) | [Chiusa](previews/kilomystery-2.1/explorer-mobile-chiusa.jpg) · [Aperta](previews/kilomystery-2.1/explorer-mobile-aperta.jpg) · [Video](previews/kilomystery-2.1/explorer-mobile.mp4) |

Il confronto è stato fatto con le catture versionate della 2.0 di [Amazon Returns](previews/kilomystery-2/landing-amazon-returns.jpg) e [Explorer](previews/kilomystery-2/scheda-explorer.jpg). I due screenshot citati nella richiesta non erano inclusi nell’allegato disponibile. Le nuove scene mostrano sagome riconoscibili, materiali differenziati, imballaggi deformati ed etichette sintetiche. Fotografie illustrative e modelli riprendono gli stessi tipi di oggetti e lo stesso trattamento di luce. L’immagine di studio mostra la disposizione dentro la scatola, mentre la composizione finale interattiva mostra la fuoriuscita. Entrambe rappresentano esempi senza garanzie di contenuto, quantità, categorie o valore.

## Implementazione e limiti

Lo scroll nativo controlla lo stesso stato della scena WebGL in entrambe le direzioni. La videocamera si avvicina, il nastro si stacca e le quattro alette ruotano su perni indipendenti. Gli oggetti salgono su traiettorie interne e si allargano dopo aver superato il bordo. Il movimento resta reversibile anche a metà sequenza. La scena usa illuminazione da studio PBR, riflessi ambientali, ombre filtrate e ombra di contatto. I pulsanti, la vista illustrativa e il link alla selezione consentono di usare la scheda senza percorrere l’intera sequenza.

Le librerie GLB vengono caricate in base alla scena al suo ingresso nel viewport. Dati di modello pari a **164.556 byte** per la libreria postale e **144.120 byte** per i resi dopo la compressione Meshopt. Il rendering si ferma a riposo e fuori vista. Il fallback fotografico entra in uso con WebGL2 indisponibile, movimento ridotto, perdita del contesto o mancato caricamento della scena. La sequenza a scorrimento si disattiva nel fallback. Le immagini sono generate, i modelli possono essere distinti dalle fotografie e le traiettorie sono prestabilite. I test mobile sono in Chrome emulato con touch. Safari e dispositivi iOS fisici restano da verificare.

## Provenienza e licenze

| Elemento | Origine e licenza |
| --- | --- |
| `public/amazon-returns/models/postal.glb`, `returns.glb` | Geometrie, etichette fittizie, pattern e materiali originali realizzati per il repository. Nessun modello stock e nessun dato personale. Sorgente riproducibile in `scripts/build-unboxing-assets.mjs`. |
| `public/amazon-returns/kraft-2.1.webp`, `explorer-2.1.webp`, `postal-2.1.webp` | Immagini nuove generate con ImageGen integrato a partire dai prompt sotto e ottimizzate in WebP. Nessun asset fotografico stock o logo Amazon. |
| Three.js, GLTFLoader, RoomEnvironment e MeshoptDecoder | Componenti MIT già inclusi nella dipendenza Three.js del repository. |
| gltfpack 0.25.0 | Utility di generazione offline con licenza MIT. [Documentazione meshoptimizer](https://github.com/zeux/meshoptimizer/tree/master/gltf). |

Rigenera i GLB dalla root con `npm exec --yes --package gltfpack@0.25.0 -- node scripts/build-unboxing-assets.mjs`.

## Prompt ImageGen

### kraft-2.1.webp

Advertising-grade photorealistic studio product photograph for KiloMystery, landscape 3:2. Full wide open realistic corrugated warm brown kraft shipping carton with four folding flaps, interrupted black parcel tape, seen from illuminated front-right three-quarter view, entirety within center 77% of image. It is generously and naturally filled: a recognizable graphite wireless over-ear headphone with padded headband and soft textile pads, a small porcelain wireless earbud clamshell charging case, olive-gray power bank with visible USB cutouts, short white woven coiled cable, terracotta small ribbed candle jar, folded ivory ribbed cotton pouch and brush, generic off-white/purple retail cartons and small taped sealed kraft parcels. Products nested naturally at multiple depths, no levitation. Soft broad white studio key plus rich purple left rim and subtle lime-green right rim, textured dark charcoal cyclorama, faint matte floor reflections, realistic paper grain and material microtextures. Premium product editorial, no brand logos, no typography, no Amazon smile, no identifiable branded product, no artsy CGI appearance. Props are illustrative only.

### explorer-2.1.webp

Advertising-grade photorealistic landscape 3:2 KiloMystery product photograph. The entire large open matte graphite corrugated shipping carton, with wide deep purple lower stripe, slim lime-green parcel strap and warm kraft interior, centered with breathing room. Rich natural load of two different merchandise groups coherently staged together: left half a pile of taped crumpled unclaimed postal parcels with tiny fictional generic barcoded routing labels, charcoal-gray mailing bag, white and black wrinkled poly mailers, padded tan envelope and slightly dented taped brown corrugated cartons. Right half graphite over-ear headphones with fabric pads and realistic arched headband, small porcelain wireless earbud case, green-gray USB powerbank, ivory woven USB cable, terracotta ribbed little candle and subtle retail cartons. Full open four flaps visible with authentic folds, some surrounding ground packaging okay. Premium big mixed experience, small studio props nested and imperfect. Soft warm white key, strong violet edge lighting, controlled lime edge, charcoal studio floor and dark cyclorama, physical microtextures. Entire carton silhouette visible, no logos, no prominent text, no product guarantee, no CGI stylization.

### postal-2.1.webp

Advertising-grade realistic landscape 3:2 KiloMystery studio product photograph. Entire modest dark charcoal corrugated parcel box in three quarter front right view centered in frame, open four kraft inner flaps, understated violet accent strip. Inside and naturally nested just above rim a tactile authentic assortment exclusively of completely sealed unclaimed postal shipments. A dented kraft corrugated carton with wide brown packing tape, an off-white creased polyethylene mailer, a graphite-gray crinkled poly mailing bag, another small black non-gloss mailer, a tan padded paper envelope and medium taped carton. Small generic fictional printed logistics barcode labels with unreadable synthetic text, absolutely no real personal data. No consumer items visible. Warm broad soft key, purple edge lighting and controlled lime glow, dark charcoal cyclorama matte floor, realistic soft shadows. Show full carton and objects, no logos or decorative text.


## Collaudo

- Build Next.js, TypeScript e 47 test automatici.
- Chrome desktop 1440 × 960 e Chrome mobile 390 × 844 in modalità touch emulata. Tutte le scene reggono il passaggio da chiuso a un quarto, a metà, ad aperto e indietro fino alla chiusura.
- La suite commerciale verifica selezione formati e prezzi, filtri, mouse e touch, carrello esistente, cinque lingue e sette larghezze. Il checkout resta bloccato in Preview.
- Le nuove animazioni scroll non compaiono su homepage o catalogo. Senza WebGL e con movimento ridotto, il percorso resta navigabile con immagine statica. Le tre schede restituiscono 404 quando l’app è avviata localmente in modalità Production.
- Per ripetere la suite browser del 3D, avviare la build con `VERCEL_ENV=preview` e usare `KM2_ORIGIN=http://127.0.0.1:3212 node tests/unboxing-ui.cjs`. La variabile facoltativa `KM21_EVIDENCE_DIR` abilita screenshot e fotogrammi della registrazione.
