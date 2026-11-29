# KiloMystery 2.2 · Packaging ed Explorer Edition

Base `9ae3d33` sul ramo `feature/amazon-returns-box`. Il nuovo formato è riservato alla Preview.

| Box | Superficie 3D | Vista illustrativa |
| --- | --- | --- |
| KiloMystery Box | Logo originale, punto interrogativo, BOX, firma e dettaglio laterale ripresi dal packaging dello showroom | [Vista 2.2](../public/amazon-returns/postal-2.2.webp) |
| Amazon Returns Box | Kraft e nastro nero, con una piccola firma KiloMystery | [Vista 2.2](../public/amazon-returns/kraft-2.2.webp) |
| Explorer Box | Nero opaco, logo originale, EXPLORER EDITION, THE ULTIMATE EXPERIENCE, EXPECT THE UNEXPECTED e accenti viola e lime | [Vista 2.2](../public/amazon-returns/explorer-2.2.webp) |

Le grafiche sono mappe colore WebP applicate alle facce della geometria Three.js. Seguono la prospettiva, la luce, le rotazioni e le alette. Il sorgente riproducibile è [build-packaging-artwork.mjs](../scripts/build-packaging-artwork.mjs), con il logo del sito come input. Il corpo Explorer riprende in unità di scena la proporzione 2:1:1 delle misure proposte. Il contenuto GLB, le pose finali e il controllo reversibile dello scroll sono quelli della versione precedente. La sola traiettoria interna in profondità di Explorer è stata adattata al cartone più stretto.

Explorer Box viene presentata come esperienza mista in formato gigante a **329,90 €**. **80 × 40 × 40 cm** sono dimensioni proposte da confermare prima del lancio. Proporzioni, peso e numero di articoli dipendono dall’assortimento. Amazon Returns conserva i selettori S, M e XL senza misure o pesi pubblicati. Il catalogo Preview omette i dati strutturati della precedente offerta Explorer.

## Texture Amazon e autorizzazione

La faccia kraft attiva è [returns-front-neutral.webp](../public/amazon-returns/packaging/returns-front-neutral.webp). Per un’eventuale versione autorizzata, ottenere da Amazon l’artwork ufficiale e l’autorizzazione scritta per l’uso sul packaging e nelle immagini della Preview. Preparare la nuova faccia con le stesse coordinate UV, aggiornare la voce `frontArtwork.returns` in [box-model.ts](../app/components/experiences/box-model.ts) e allineare la vista illustrativa. Non c’è un file con il sorriso o una sua imitazione nel candidato. [Linee guida Amazon per i simboli sui prodotti e sul packaging](https://sellercentral.amazon.com/help/hub/reference/external/200500120)

## Screenshot del modello

| Box | Desktop, aperta | Mobile, aperta |
| --- | --- | --- |
| KiloMystery Box | [Screenshot](previews/kilomystery-2.2/postal-desktop-aperta.jpg) | [Screenshot](previews/kilomystery-2.2/postal-mobile-aperta.jpg) |
| Amazon Returns Box | [Screenshot](previews/kilomystery-2.2/returns-desktop-aperta.jpg) | [Screenshot](previews/kilomystery-2.2/returns-mobile-aperta.jpg) |
| Explorer Box | [Screenshot](previews/kilomystery-2.2/explorer-desktop-aperta.jpg) | [Screenshot](previews/kilomystery-2.2/explorer-mobile-aperta.jpg) |

[Explorer chiusa, desktop](previews/kilomystery-2.2/explorer-desktop-chiusa.jpg) · [Explorer chiusa, mobile](previews/kilomystery-2.2/explorer-mobile-chiusa.jpg)

## Provenienza e prompt

Le tre fotografie illustrative sono mockup generati con ImageGen integrato, a partire dalle viste 2.1 e dal logo originale KiloMystery. Lo screenshot storico dello showroom è stato usato come riferimento aggiuntivo per la box postale.

### explorer-2.2.webp

Edit the first reference photo only. The second reference is the exact original KiloMystery green/violet logo artwork, replicate it faithfully as part of the physically printed carton front. Keep the exact approved assortment, individual object positions and natural studio color palette. The black carton body should be a long horizontal 2:1:1 footprint/height carton, matte black with subtle believable kraft grain. Apply large sharp perfectly spelled front face graphics left aligned on one plane: exact KiloMystery original overlapping violet KILO and green MISTERY mark from image 2, prominent typography “EXPLORER EDITION”, small “THE ULTIMATE EXPERIENCE”, and small “EXPECT THE UNEXPECTED” in that order. Ivory text except lime micro decoration, violet stripe along the bottom and one lime tape segment offset on the right. The ink is physically printed on cardboard and follows perspective, texture, and lighting, never floating type or graphic interface. Keep the mix of unclaimed sealed parcels on the left and returned products on the right. Premium photographic packaging mockup, entirety visible landscape 3:2. No extra words or third party logos.

### kraft-2.2.webp

Edit the first reference image only, retaining the exact approved contents, composition, warm brown corrugated kraft, lighting, and black tape. Use the second reference original KiloMystery mark to add only a small physical printed brand signature on the lower left part of the front vertical kraft face, clear of tape, subtle and readable. The original violet KILO / green MISTERY design should be visibly the same artwork. Applied ink conforms to perspective and cardboard texture and light. Preserve the neutral carton and neutral black tape. No Amazon wording, arrows, smile, third-party logos or other writing. Retain photoreal studio appearance and original assortment.

### postal-2.2.webp

Edit first reference product photo, preserve its original lighting, camera, full assortment of sealed postal packages, mailers, background, edges and perspective. Bring exterior front packaging in line with reference 3 (original KiloMystery Box packaging screenshot). Replace the violet stripe with the original dark charcoal-brown face, exact small purple KILO/green MISTERY mark from reference 2, large warm-cream Georgia question mark in the center, spaced “BOX” just below, tiny horizontal bronze rule and the small phrase “THE UNEXPECTED INSIDE.” at the bottom. Small “KM” at top left. Side has small warm-cream stacked KILO MYSTERY. All graphic details are physically printed onto the corrugated box planes and follow perspective; no overlays, unrelated graphic elements or extra words. Keep open carton pose. Match style of existing commercial packaging, with no purple stripe on the postal box. Photoreal.


## Collaudo

Build, TypeScript e 47 test automatici superati. In Chrome, desktop e mobile emulato, sono state verificate le tre sequenze reversibili, la vista illustrativa, il fallback senza WebGL, il movimento ridotto, il carrello e i cinque cataloghi localizzati. Il vecchio formato Explorer è assente da homepage, scheda, FAQ, card e metadati in Preview. Le tre schede rispondono 404 in simulazione Production, mentre il checkout restituisce 403 in Preview. I riferimenti Shopify e i modelli GLB sono quelli del candidato precedente.
