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
