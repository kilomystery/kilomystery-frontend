# Audit SEO e confronto legale prima del rilascio commerciale

Base commerciale `aaa7a3b`. Production di riferimento `9bdf40e`, verificata anche sul dominio ufficiale.

## Dati e confronto SEO

Per `/it/pacchi-smarriti-amazon` la quota di circa il 40% del traffico organico è quella comunicata dal titolare a partire da Google Search Console. Nei dati disponibili manca l’esportazione con intervallo di date, query, clic, impressioni, CTR e posizione. La quota determina la priorità del controllo. Il confronto qui riguarda HTML, URL, sitemap, link, indicizzabilità e markup.

| Controllo | Production | Candidato |
| --- | --- | --- |
| Campione di 23 URL | Tutti HTTP 200 | Tutti disponibili, comprese le cinque lingue della pagina Amazon |
| Sitemap | 73 URL | 98 URL, con tutti i 73 precedenti e 25 aggiunte |
| Pagina Amazon, titolo HTML e H1 | Intento su pacchi smarriti Amazon, resi non ritirati e acquisto online | Stessi title, H1 e URL |
| Descrizione Amazon | Temi editoriali, acquisto al kg e vecchie linee | Temi editoriali e acquisto da 1 a 10 kg nel catalogo corrente |
| Contenuto Amazon | Origine dei lotti, mancato ritiro, provenienza, vendita e cinque FAQ | Sezioni, cinque domande e link interni conservati |
| Dati strutturati Amazon | WebPage, FAQPage, BreadcrumbList, ItemList e due Product con vecchie offerte | WebPage, FAQPage, BreadcrumbList e ItemList con le cinque pezzature correnti |
| Canonical e hreflang | Amazon su HTTPS. Alcune pagine secondarie ereditano la homepage | Dominio HTTPS ufficiale coerente per metadati e sitemap. Corrette le canoniche di FAQ, Chi siamo, Contatti, Blog e policy |
| Robots | Risorse Next.js bloccate anche in Production | Risorse accessibili nella build Production. Preview protetta, con noindex e crawling bloccato |

La pagina Amazon conserva peso, tolleranza, lotto, sigillo e tracciamento. Il markup delle offerte precedenti usava prezzi e linee fuori catalogo. Il markup Product con le offerte attuali viene completato dal catalogo Shopify sulla pagina Prodotti. L’idoneità alle funzionalità Google Shopping resta da controllare con Rich Results Test dopo la pubblicazione. [Linee guida Google sui dati strutturati](https://developers.google.com/search/docs/appearance/structured-data/sd-policies)

In Come funziona è stata ripristinata la sezione sui possibili contenuti delle box in cinque lingue. Il titolo della pagina Prodotti conserva l’intento «Mystery Box al kg» e include Explorer. L’URL storico dell’articolo comparativo e i vecchi anchor delle pezzature restano disponibili. Le FAQ e i testi relativi alle vecchie linee sono stati adattati al catalogo effettivo. [Indicazioni Google sui canonical](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls)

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
