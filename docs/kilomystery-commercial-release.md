# Rilascio del catalogo KiloMystery

Il ramo `release/kilomystery-catalog` parte dal commit Production `9bdf40e3d841ab984193e19200967daa12d3d009`. Contiene catalogo, schede, collegamenti, testi commerciali e carrello. Il branch `feature/kilomystery-rewards` resta indipendente. Il candidato commerciale non include route, cron, migrazioni o dipendenze di Mega Rewards.

## Riscontro Shopify in sola lettura del 28 novembre 2026

| Prodotto | Product ID | Pezzatura | Variant ID | Prezzo |
| --- | --- | --- | --- | --- |
| KiloMystery Box | 10404683022674 | 1 kg | 52045402571090 | 28,90 € |
| KiloMystery Box | 10404683022674 | 2 kg | 52045402603858 | 54,80 € |
| KiloMystery Box | 10404683022674 | 3 kg | 52045402636626 | 78,00 € |
| KiloMystery Box | 10404683022674 | 5 kg | 52045402669394 | 122,50 € |
| KiloMystery Box | 10404683022674 | 10 kg | 52045402702162 | 239,00 € |
| Explorer Box | 10415275245906 | 15+1 kg | 52089141363026 | 329,90 € |
| Extra | 10415190212946 | 1 kg | 52089042993490 | 21,90 € |

Shopify espone una nuova immagine pubblicata per la KiloMystery Box, condivisa dalle cinque varianti. Lo Storefront legge prezzi, disponibilità, descrizione e immagini direttamente da Shopify. Il sito usa i nuovi nomi dei prodotti. Nel checkout ospitato da Shopify possono comparire i titoli impostati dal commerciante per Explorer ed extra kg. Questi due titoli contengono ancora le denominazioni precedenti.

Gli ID Standard e l'extra Standard da 19,90 € vengono rimossi dai carrelli memorizzati e rifiutati al checkout. Gli ID degli altri articoli restano invariati. I vecchi link alle pezzature aprono la stessa pezzatura del nuovo catalogo. Il candidato rimuove la ruota promozionale del carrello e i suoi due endpoint legacy. La pagina di conferma ordini continua a usare il percorso storico `/[lang]/reward`.

## Pubblicazione

1. Verificare la Preview protetta, i cinque pesi, Explorer, extra e l'assenza delle route Mega Rewards. La Preview consulta il catalogo reale in lettura. Il passaggio al checkout è verificato con fixture e la Preview blocca la creazione di carrelli Shopify.
2. Dopo autorizzazione, verificare che `main` punti ancora alla base prevista o riesaminare il diff rispetto al nuovo SHA. Integrare solo il ramo commerciale e verificare homepage, prodotti e carrello sul nuovo deployment Production, mantenendo `REWARDS_ENABLED=false`.
3. In caso di regressione, ripristinare su Vercel il precedente deployment Production `dpl_EdpE5Mv8TKLwBP1meUEkAuYoA5C6`.

## Controllo pre-pubblicazione

- L’avviso per le righe Standard obsolete resta visibile nel carrello e nel pannello laterale fino alla chiusura. Il cliente sceglie se aggiungere un prodotto dal nuovo catalogo.
- L’extra da 21,90 € usa l’ID `52089042993490`. È acquistabile con KiloMystery Box o Explorer. Il carrello lo rimuove quando resta senza una box compatibile e il server rifiuta un checkout con l’extra da solo. L’extra è una riga commerciale. Il ramo esclude route, registri, webhook, cron, database e calcolo ticket del concorso.
- La ricerca dei riferimenti alla ruota ha individuato il carrello, due API legacy, risorse prive di chiamanti e due azzeramenti di una chiave locale nelle pagine di conferma. Il candidato elimina quei riferimenti. Le pagine `/it/reward` e `/it/success` restano disponibili per la conferma dell’acquisto.
- Sul deployment Production esistente è stato aperto un checkout Shopify anonimo senza inviare dati personali, creare un ordine o pagare. Il riepilogo ha mostrato i sette articoli ai prezzi indicati e il documento del checkout conteneva tutti e sette i Variant ID. Il candidato è stato provato con un checkout simulato.

### Adeguamenti nel pannello Shopify

- Aprire [Explorer Box](https://kilomystery.myshopify.com/admin/products/10415275245906), nel menu **Prodotti**, sostituire il campo **Titolo** con `Explorer Box 15 kg + 1 kg omaggio` e premere **Salva**.
- Aprire [Extra 1 kg](https://kilomystery.myshopify.com/admin/products/10415190212946), sostituire il campo **Titolo** con `Extra 1 kg per KiloMystery Box ed Explorer` e premere **Salva**. Conservare varianti, SKU, prezzi e URL. [Guida Shopify ai dettagli del prodotto](https://help.shopify.com/en/manual/products/details/product-details-page/)
- Aprire **Impostazioni → Policy → Policy scritte → Politica sui resi e sui rimborsi**. La versione Shopify attuale esclude il reso per mancato gradimento e limita la valutazione a pochi casi. Inserire il testo approvato dal consulente e premere **Salva**. Allineare anche i **Termini di servizio** e rivedere le limitazioni di responsabilità. [Guida Shopify alle policy](https://help.shopify.com/en/manual/checkout-settings/refund-privacy-tos/)
- Confermare con il consulente indirizzo dei resi, costi precomunicati, distinzione beni nuovi/usati, eventuali eccezioni specifiche, garanzia e informativa armonizzata precontrattuale, trattamento degli acconti TikTok e condizioni delle rispedizioni. L’art. 54-bis richiede una funzione elettronica accessibile, conferma esplicita e ricevuta durevole con contenuto, data e ora. Verificarla su un ordine sandbox e indicarne la posizione nella policy. Il collegamento email sul sito è un recapito. L’attivazione e l’adeguatezza del flusso elettronico Shopify restano da verificare. [Codice del consumo, art. 54-bis](https://def.giustiziatributaria.gov.it/DocTribFrontend/executePrintArticolo.do?articolo=Articolo+54+bis&codiceOrdinamento=0000000000000549999900002000000000000000000000000000000000000000000000000000000000000000000000000000000000000000&id=%7B6EBD3529-A5B5-4438-82C1-3BC33F360844%7D) · [Configurazione Shopify per il recesso UE](https://help.shopify.com/en/manual/compliance/legal/eu-right-of-withdrawal)

### Aggiornamento di sicurezza separato

Il lockfile commerciale resta su Next.js 14.2.5, fuori supporto e compreso tra le versioni interessate dagli advisory CVE-2025-29927 e CVE-2025-55184. Aprire un ramo di manutenzione separato per passare a Next.js 16 Active LTS, usando l’ultima versione stabile corretta disponibile. Il bollettino del 3 novembre 2026 indica almeno la 16.4.5. Allineare React, React DOM ed ESLint e verificare il runtime Node compatibile. [Supporto Next.js](https://nextjs.org/support-policy) · [Bollettino di novembre](https://nextjs.org/blog/november-2026-security-release) · [Guida alla migrazione](https://nextjs.org/docs/app/guides/upgrading/version-16)

Sul ramo di sicurezza eseguire installazione da lockfile, audit delle dipendenze runtime, build, lint, TypeScript, test automatici e browser desktop e mobile. Coprire routing e redirect in cinque lingue, autenticazione di Preview e area operativa, immagini CDN, carrelli vecchi e nuovi, checkout e conferma ordine con fixture, webhook con fixture, consenso e assenza delle route Mega Rewards. Rieseguire il collaudo sul candidato che integra entrambi i rami.

### Autorizzazione al rilascio

- [ ] Approvare i testi con il consulente e verificare il percorso di recesso elettronico e le policy Shopify.
- [ ] Salvare i due titoli ufficiali e ricontrollarli nel riepilogo del checkout anonimo.
- [ ] Collaudare separatamente l’aggiornamento Next.js e rieseguire le regressioni sulla combinazione candidata.
- [ ] Autorizzare esplicitamente la pubblicazione. Pubblicare una Preview protetta dello SHA definitivo e verificare il branch principale, il deployment attivo e il rollback prima di integrare il ramo commerciale.
- [ ] Dopo pubblicazione, verificare homepage, prodotti, carrello, checkout senza pagamento, policy, assenza delle route del concorso e salute del deployment.
