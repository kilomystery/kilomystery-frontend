# Audit SEO e confronto legale prima del rilascio commerciale

Preview pubblicata di riferimento `c3a918c`. Il candidato di questo audit resta locale. Production di riferimento `9bdf40e`, verificata anche sul dominio ufficiale.

## Dati e confronto SEO

Dati Search Console comunicati dal titolare per gli ultimi tre mesi. 2.148 clic, 24.810 impressioni, CTR 8,66% e posizione media 7,13. Novembre registra il 35,9% di clic in più rispetto a ottobre. Il mobile rappresenta l’83,5% dei clic. Nessuna delle 596 query esportate contiene le denominazioni Standard o Premium. La rimozione delle denominazioni si limita ai riferimenti commerciali. L’intervallo esatto e il report con i valori per singola query restano quelli dell’export del titolare.

| Priorità | Dati GSC comunicati | Controllo sul candidato |
| --- | --- | --- |
| `/it/pacchi-smarriti-amazon` | 863 clic, 12.454 impressioni, 40,18% dei clic totali | Stesso title, H1, H2, cinque FAQ, paragrafi editoriali e link interni |
| `/it` | 419 clic | Titolo «Mystery box al kg», con rimozione del solo suffisso commerciale. H1, H2 e collegamenti conservati |
| `/it/pacchi-smarriti` | 355 clic | Title, H1, H2, domande, spiegazioni su smarrimento e rivendita e link interni conservati |
| `/en` | 311 clic | Titolo «Mystery boxes by the kilo», con rimozione del solo suffisso commerciale. H1, H2, collegamenti e spedizione europea conservati |
| `/it/pacchi-smarriti-poste` | 80 clic | Title, H1, H2, domande, contenuti su giacenze e link conservati |
| `/it/blog/mystery-box-guida` | 1.405 impressioni | Stessi URL, title, H1 e link. La vecchia comparazione commerciale mantiene il suo posto nell’articolo sotto il titolo «Formati: differenze di peso» |

Il confronto tecnico riguarda HTML, URL, sitemap, link, indicizzabilità e markup. Il candidato conserva le espressioni su pacchi smarriti Amazon, resi non ritirati, acquisto online e vendita a peso nel loro contesto. Sul sito inglese conserva il tema delle mystery box al kg e della consegna in Europa. Dopo il rilascio, confrontare le otto query prioritarie indicate dal titolare, anche per dispositivo, insieme alle sei pagine.

| Controllo | Production | Candidato |
| --- | --- | --- |
| Campione di 25 URL | Tutti HTTP 200 | Tutti disponibili, comprese le cinque lingue della pagina Amazon |
| Sitemap | 73 URL | 98 URL, con tutti i 73 precedenti e 25 aggiunte |
| Pagina Amazon, titolo HTML e H1 | Intento su pacchi smarriti Amazon, resi non ritirati e acquisto online | Stessi title, H1 e URL |
| Descrizione Amazon | Temi editoriali, acquisto al kg e vecchie linee | Temi editoriali e acquisto da 1 a 10 kg nel catalogo corrente |
| Contenuto Amazon | Origine dei lotti, mancato ritiro, provenienza, vendita e cinque FAQ | Sezioni, cinque domande e link interni conservati |
| Dati strutturati Amazon | WebPage, FAQPage, BreadcrumbList, ItemList e due Product con vecchie offerte | WebPage, FAQPage, BreadcrumbList e ItemList con le cinque pezzature correnti |
| Canonical e hreflang | Amazon su HTTPS. Alcune pagine secondarie ereditano la homepage | Dominio HTTPS ufficiale coerente per metadati e sitemap. Corrette le canoniche di FAQ, Chi siamo, Contatti, Blog e policy |
| Robots | Risorse Next.js bloccate anche in Production | Risorse accessibili nella build Production. Preview protetta, con noindex e crawling bloccato |

La pagina Amazon conserva peso, tolleranza, lotto, sigillo e tracciamento. I quattro paragrafi modificati nell’edizione italiana riguardano denominazioni, acquisto e condizioni di reso. Il confronto con Production ha confermato che i paragrafi editoriali e le destinazioni dei link sono rimasti presenti. Il markup delle offerte precedenti usava prezzi e linee fuori catalogo. Il markup Product con le offerte attuali viene completato dal catalogo Shopify sulla pagina Prodotti. L’idoneità alle funzionalità Google Shopping resta da controllare con Rich Results Test dopo la pubblicazione. [Linee guida Google sui dati strutturati](https://developers.google.com/search/docs/appearance/structured-data/sd-policies)

In Come funziona è stata ripristinata la sezione sui possibili contenuti delle box in cinque lingue. Il titolo della pagina Prodotti conserva l’intento «Mystery Box al kg» e include Explorer. L’URL storico dell’articolo comparativo e i vecchi anchor delle pezzature restano disponibili. Le FAQ e i testi relativi alle vecchie linee sono stati adattati al catalogo effettivo. [Indicazioni Google sui canonical](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls)

## Mobile

Il catalogo incorporato nelle guide inizia a caricare entro 400 px dallo schermo. I contenuti editoriali, i titoli, le FAQ e i collegamenti sono già nell’HTML. Le due CTA iniziali e le cinque domande della pagina Amazon hanno un obiettivo tattile di almeno 44 px. Per il riquadro da 120 px lo showroom usa una miniatura Shopify da 240 px. Sul file di esempio il trasferimento effettivo è passato da 171.169 a 17.734 byte, circa il 90% in meno. Il dato riguarda questa immagine, non il peso totale della pagina o i Core Web Vitals. [Google sul contenuto equivalente per l’indicizzazione mobile](https://developers.google.com/search/docs/crawling-indexing/mobile/mobile-sites-mobile-first-indexing)

In Chrome le sei pagine prioritarie hanno mantenuto la stessa sequenza di H1/H2 osservata a 1.440 px anche a 320, 390 e 768 px, senza overflow orizzontale. La pagina Amazon ha superato anche il controllo di apertura delle FAQ e di richiesta del catalogo solo in prossimità dello showroom. Build locale, TypeScript e 46 test automatici superati. La build ha usato Next.js 14.2.35, già installato nel workspace. Prima del rilascio resta da collaudare la Preview dello SHA definitivo con le dipendenze fissate per il deploy.

## Confronto dei testi legali

| Tema | Sito attuale e checkout Shopify | Proposta sul candidato |
| --- | --- | --- |
| Recesso | I Termini del sito menzionano 14 giorni. Pagina Resi e policy Shopify escludono in generale il mancato gradimento per le box sigillate | Termine ordinario di 14 giorni per acquisti online dei consumatori, dichiarazione esplicita e modulo tipo facoltativo |
| Danni, difetti e fotografie | La pagina Resi richiede segnalazione entro 48 ore e fotografie. Shopify indica pochi casi accettati | Descrizione del problema e foto se disponibili. Rimedi di legge per la non conformità |
| Costi e rimborsi | Valutazione caso per caso. La policy Shopify manca di termini e procedura ordinaria di recesso | Regole sui costi precomunicati e rimborso entro 14 giorni, inclusa la consegna standard per il recesso integrale, secondo i presupposti di legge |
| Recesso online | Disponibilità e ricevuta del flusso Shopify da verificare su un ordine sandbox | Il candidato espone recapito e modulo tipo. Serve anche il flusso elettronico con conferma e ricevuta durevole previsto dall’art. 54-bis |

Da validare con il consulente prima della pubblicazione i costi e l’indirizzo dei resi, le eventuali eccezioni per singoli beni, la conformità dei beni usati o non testati, gli acconti TikTok, le limitazioni di responsabilità e il flusso di recesso elettronico. Allineare manualmente i titoli e le policy Shopify seguendo la [checklist commerciale](./kilomystery-commercial-release.md). [Guida Shopify al recesso UE](https://help.shopify.com/en/manual/compliance/legal/eu-right-of-withdrawal)

## Checklist

- [ ] Approvare la policy proposta, verificare il flusso elettronico su Shopify sandbox e allineare titoli e policy nel pannello.
- [ ] Validare il ramo sicurezza separato e ripetere le regressioni sul candidato combinato prima di Production.
- [ ] Autorizzare esplicitamente il rilascio. Registrare SHA e deployment Vercel di rollback.
- [ ] Dopo il rilascio usare Ispezione URL per la pagina Amazon e verificare canonical di Google, sitemap, robots e collegamenti. Con l’export GSC confrontare i 28 giorni prima e dopo usando gli stessi filtri per query, paese, dispositivo e tipo di ricerca.
