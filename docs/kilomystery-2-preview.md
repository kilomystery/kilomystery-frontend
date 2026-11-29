# KiloMystery 2.0 · Collaudo del catalogo a tre esperienze

Base della Preview `170ec14`, discendente della versione stabile `1958e9d`. Checkpoint di ripristino locale `checkpoint/amazon-returns-170ec14`. Ramo del candidato `feature/amazon-returns-box`.

## Percorsi della Preview

| Percorso IT | Contenuto |
| --- | --- |
| `/it` | Hero pubblicata, sezioni immersive Amazon Returns ed Explorer, showroom originale, confronto fra le tre esperienze |
| `/it/products#esperienze` | Catalogo, filtri e selettori |
| `/it/kilomystery-box` | Box postale, selettore del peso, disponibilità, galleria e carrello esistenti |
| `/it/amazon-returns-box` | Resi Amazon non testati. S 49,90 €, M 99,90 € consigliato, XL 199,90 € |
| `/it/explorer-box` | Due tipologie di merce, proporzioni variabili. 329,90 € e 15 kg + 1 kg omaggio in Preview |
| `/it/faq` | Domande sulle tre esperienze |

Gli stessi percorsi sono disponibili in inglese, spagnolo, francese e tedesco. Le due nuove proposte aggiornano solo lo stato locale durante la dimostrazione. Il carrello della box postale usa il flusso esistente, con checkout disabilitato in Preview. Il componente per il valore medio è predisposto per ricevere dati e periodo approvati. Oggi non riceve dati e non mostra stime.

## Scene, asset e licenze

| Asset | Origine e uso |
| --- | --- |
| `public/amazon-returns/kraft.webp` | Immagine illustrativa generata per il progetto. Scatolone neutro in cartone kraft, nastro nero, luce viola e lime, assortimento generico e nessun logo Amazon. |
| `public/amazon-returns/explorer.webp` | Immagine illustrativa generata per il progetto. Explorer nera con dettagli viola e lime, pacchi chiusi e confezioni generiche in levitazione. |
| `app/components/experiences/box-model.ts` | Geometrie e grana del cartone procedurali sviluppate per il progetto. Quattro alette indipendenti, nastro diviso, prospettiva a mouse/touch e adattamento del modello al formato. Nessun modello 3D scaricato. |
| `three@0.187.0`, `@types/three@0.187.0` | Dipendenze MIT, versioni fissate nel lockfile. |
| Box e logo originali | Asset KiloMystery già versionati nel progetto, riutilizzati per la linea postale. |

Le due immagini nuove sono mockup. Il testo allegato descrive il packaging di riferimento, ma il file immagine non era disponibile. Le scene usano forme illustrative, con didascalia sul contenuto variabile. L’eventuale uso del marchio Amazon sul packaging va verificato prima di introdurlo.

## Misurazioni di laboratorio

Chrome locale, 390 × 844 px, tre aperture per pagina, cache HTTP disattivata, CPU rallentata 2× e WebGL disattivato in entrambi i candidati per misurare il percorso di fallback. Valori mediani.

| Misura | Base `170ec14` | Candidato |
| --- | ---: | ---: |
| LCP homepage | 132 ms | 136 ms |
| LCP Amazon Returns | 92 ms | 108 ms |
| CLS homepage e Amazon Returns | 0 | 0 |
| Interazione sul selettore formato (Event Timing) | 24 ms | 24 ms |
| JS trasferito all’avvio della homepage | 234.952 byte | 241.644 byte |
| JS trasferito all’avvio di Amazon Returns | 176.804 byte | 183.087 byte |

L’interazione misurata è una singola azione, mentre INP sul campo richiede dati delle visite reali. I dati locali non misurano rete cellulare, dispositivi fisici o il costo di rendering GPU dopo l’apertura. Il modulo Three.js viene scaricato quando una scena entra nel viewport con WebGL disponibile. Il rendering si ferma fuori vista, a scheda nascosta e quando la scatola è chiusa e ferma. In assenza di WebGL o con movimento ridotto resta l’immagine e il selettore continua a funzionare.

## Riproduzione del collaudo

`npm run build`, `npx tsc --noEmit --incremental false` e `npm test`. Per la suite Chrome usare `node tests/experiences-ui.cjs` con `KM2_ORIGIN` relativo alla Preview locale, `CHROME_PATH` se Chrome non è installato nel percorso macOS predefinito e `KM2_PUBLIC_CATALOG_FIXTURE` che punta a un JSON `{"variants": <risposta pubblica di /api/showroom/catalog>, "offers": <risposta pubblica di /api/showroom/catalog?offers=1>}`. La suite intercetta queste due richieste in lettura. `KM2_EVIDENCE_DIR` è facoltativa e abilita l’acquisizione delle prove. L’app è stata avviata localmente con `VERCEL_ENV=preview` e `REWARDS_ENABLED=false`. La build locale ha usato un valore fittizio per Resend. Nessuna email, mutazione Shopify o transazione reale fa parte del collaudo.

## Screenshot e registrazione

- Homepage, hero originale e nuove sezioni. [Desktop](previews/kilomystery-2/homepage-desktop.jpg) · [Mobile](previews/kilomystery-2/homepage-mobile.jpg) · [Nuove sezioni desktop](previews/kilomystery-2/homepage-desktop-esperienze.jpg) · [Nuove sezioni mobile](previews/kilomystery-2/homepage-mobile-esperienze.jpg)
- [Catalogo a tre linee](previews/kilomystery-2/catalogo-prodotti.jpg) · [KiloMystery Box](previews/kilomystery-2/scheda-kilomystery.jpg) · [Explorer Box](previews/kilomystery-2/scheda-explorer.jpg) · [Amazon Returns Box desktop](previews/kilomystery-2/landing-amazon-returns.jpg) · [Amazon Returns Box mobile](previews/kilomystery-2/landing-amazon-returns-mobile.jpg)
- Formati Amazon Returns. [S](previews/kilomystery-2/formato-S.jpg) · [M](previews/kilomystery-2/formato-M.jpg) · [XL](previews/kilomystery-2/formato-XL.jpg) · [Video dell’apertura, cambio formato e chiusura](previews/kilomystery-2/apertura-e-formati.mp4)

## Esito

- Build Next.js 16.4.6 e TypeScript completati. Tutti i 47 test automatici superati, inclusi catalogo Shopify in sola lettura, blocco checkout in Preview e conservazione dell’identificatore di tracking Meta.
- Chrome ha verificato i filtri, i tre prezzi, la selezione da tastiera, il carrello postale con le varianti pubbliche, l’apertura, la chiusura, il touch, il fallback senza WebGL, il movimento ridotto e l’isolamento delle demo. Verificate le lingue IT, EN, ES, FR e DE e le larghezze 320, 375, 390, 430, 768, 1024 e 1440 px.
- Il confronto delle cinque homepage in simulazione Production ha confermato copy, metadati e link interni. Per `/it/pacchi-smarriti-amazon` il confronto con il dominio ufficiale ha confermato titoli, paragrafi, collegamenti nel corpo, title, description, canonical e hreflang. Le nuove route restituiscono 404 fuori Preview e il checkout restituisce 403 in Preview.
- Safari richiede l’abilitazione di «Consenti automazione remota» nelle impostazioni Sviluppo. Il collaudo Safari e quello su dispositivi iOS fisici restano da eseguire.
