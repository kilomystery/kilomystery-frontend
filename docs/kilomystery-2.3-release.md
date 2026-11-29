# KiloMystery 2.3 · Candidato commerciale

Ramo `feature/amazon-returns-box`, base `0800d41`. Il checkout rimane bloccato in Preview. La pubblicazione sul dominio principale richiede approvazione finale.

## Shopify in sola lettura

Letture GraphQL Storefront `2026-10` con l’integrazione esistente. I numeri sotto sono le parti finali dei GID Shopify. Storefront ha risposto `availableForSale=true` per tutte le righe. Le offerte nuove riportano `requiresShipping=true`. Prezzi e disponibilità sono stati verificati con contesto Storefront Italia, Francia, Spagna e Germania. Il contesto Regno Unito è ricaduto sull’Italia e non è stato verificato.

| Prodotto e opzione | Product ID | Variant ID | SKU Shopify | Prezzo |
| --- | --- | --- | --- | ---: |
| KiloMystery Box · 1 kg | 10404683022674 | 52045402571090 | PRM-1KG | 28,90 € |
| KiloMystery Box · 2 kg | 10404683022674 | 52045402603858 | PRM-2KG | 54,80 € |
| KiloMystery Box · 3 kg | 10404683022674 | 52045402636626 | PRM-3KG | 78,00 € |
| KiloMystery Box · 5 kg | 10404683022674 | 52045402669394 | PRM-5KG | 122,50 € |
| KiloMystery Box · 10 kg | 10404683022674 | 52045402702162 | PRM-10KG | 239,00 € |
| Amazon Returns Box · S | 11389112615250 | 55692128223570 | ARB-S | 49,90 € |
| Amazon Returns Box · M | 11389112615250 | 55692128256338 | ARB-M | 99,90 € |
| Amazon Returns Box · XL | 11389112615250 | 55692128289106 | ARB-XL | 199,90 € |
| Explorer Edition · Gigante | 10415275245906 | 52089141363026 | EXP-15KG | 329,90 € |
| Extra 1 kg | 10415190212946 | 52089042993490 | UP-STD-1KG | 21,90 € |

Le tre Amazon Returns condividono l’immagine Shopify [amazonreturn.webp](https://cdn.shopify.com/s/files/1/1016/0468/8210/files/amazonreturn.webp?v=1795973003). Explorer usa [explorerbox500.png](https://cdn.shopify.com/s/files/1/1016/0468/8210/files/explorerbox500.png?v=1763722097). KiloMystery Box ed Extra usano [Scatola_misteriosa_neon_Kilo.png](https://cdn.shopify.com/s/files/1/1016/0468/8210/files/Scatola_misteriosa_neon_Kilo.png?v=1795887889). Le viste illustrative approvate restano riconoscibili, con una voce separata per l’immagine Shopify nelle schede prodotto.

Le dimensioni Explorer **80 × 40 × 40 cm** restano proposte come in 2.2. Amazon Returns pubblica i soli formati. Gli SKU storici nella tabella sono chiavi operative Shopify, invisibili nelle schede del candidato.

## Prima della pubblicazione

1. **Scorte Amazon Returns.** Storefront restituisce `quantityAvailable=0` per S, M e XL, con vendita abilitata. Explorer restituisce 100. In **Shopify → Prodotti → Amazon Returns Box → ciascuna variante → Inventario** controllare le sedi di evasione, la quantità e l’opzione **Continua a vendere quando esaurito**. Se si tratta di vendita su disponibilità effettiva, registrare lo stock e verificare la relativa configurazione. [Prodotto Amazon Returns](https://admin.shopify.com/store/rthhit-9h/products/11389112615250) · [Guida Shopify alle vendite senza scorte](https://help.shopify.com/en/manual/inventory-and-locations/setup/selling-when-out-of-stock)
2. **Spedizioni.** Entrambi i prodotti richiedono spedizione. Il token Admin riceve `ACCESS_DENIED` per `deliveryProfiles` e per la lettura dei prodotti Admin. In **Shopify → Impostazioni → Spedizione e consegna**, controllare profili o opzioni per mercato, prodotti inclusi, sedi, colli e tariffe applicabili ai carrelli misti. Confermare il collo e il peso logistico di Explorer. Il sito indica soglie di gratuità distinte per Italia ed Europa, mentre la policy Shopify cita genericamente 100 €. Verificare una destinazione italiana e una europea fino alle tariffe, prima di qualsiasi pagamento. [Guida Shopify al collaudo delle tariffe](https://help.shopify.com/en/manual/fulfillment/setup/shipping-rates/troubleshooting)
3. **Explorer su Shopify.** In **Prodotti → KiloMystery Explorer Edition → Inserzione sui motori di ricerca → Modifica**, aggiornare la descrizione che cita 16 kg, Standard e Premium. Valutare l’handle `explore-box-15kg-mix-standard-premium-1kgfree` e conservare un redirect se cambia. Verificare il packshot mostrato nel checkout rispetto al packaging approvato. Il titolo Shopify e la variante `Gigante` sono già coerenti. Verificare anche eventuali etichette operative che ricavano il peso dallo SKU storico `EXP-15KG`. [Prodotto Explorer](https://admin.shopify.com/store/rthhit-9h/products/10415275245906)
4. **Policy al checkout.** In **Shopify → Impostazioni → Informative**, confrontare i testi pubblicati con le condizioni del sito e far validare l’allineamento. La policy Shopify esclude il reso per semplice mancato gradimento e descrive poche eccezioni, mentre il sito informa sul recesso ordinario di 14 giorni per consumatori e sulle tutele di conformità. È il principale punto di revisione prima del via libera. [Policy resi Shopify](https://checkout.shopify.com/101604688210/policies/55463543122.html?locale=it) · [Politica resi del sito](https://www.kilomystery.com/it/policy/returns) · [Direttiva UE sui diritti dei consumatori](https://eur-lex.europa.eu/eli/dir/2011/83/oj/eng)
5. **Checkout e tracking reali.** Prima del lancio, dopo autorizzazione, verificare il riepilogo Shopify con un carrello misto e la consegna, senza pagamento. La Preview restituisce 403 al checkout e non accende i tracker marketing. Il checkout del candidato usa gli ID Shopify e il flusso esistente. Verificare in Gestione eventi Meta la corrispondenza delle nuove varianti con il catalogo e la deduplicazione Purchase quando esiste un contesto di test autorizzato.

## Collaudo e perimetro

- Il catalogo presenta tre linee con prezzi e disponibilità letti da Shopify. Gli acquisti a unità hanno quantità e prezzo per box, senza peso commerciale. Extra 1 kg è subordinato alla presenza di una variante postale anche lato server, e il carrello lo rimuove se perde la sua ultima variante postale.
- Il nuovo “Come funziona” ha quattro passaggi localizzati e clip MP4 ricavata dalla scena Explorer 2.2. La clip carica al quarto passaggio visibile. Il catalogo postale avvia WebGL su richiesta, le schede usano lo scroll reversibile e la vista statica.
- Le tre schede hanno canonical e hreflang, con 15 URL in sitemap. Preview resta esclusa dall’indicizzazione. Le pagine editoriali tematiche conservano testi e percorsi, e i moduli commerciali condivisi puntano al nuovo catalogo.
- Shopify, Poporama, branch Mega Rewards e dominio Production non sono stati modificati.

Build Preview e Production simulata, TypeScript e 47 test automatici superati. Il checkout simulato verifica gli ID trasmessi, l’esclusione dei pesi per le vendite a box e lo stop quando Shopify segnala stock insufficiente. Nel carrello browser, 5 kg postali, due Amazon Returns M ed Explorer restituiscono un subtotale di **652,20 €**. L’aggiunta e la rimozione dell’extra sono state provate. Il test CAPI offline conserva gli ID variante delle tre linee e l’ID evento. Chrome verifica desktop e mobile emulato a sette larghezze tra 320 e 1440 px, le cinque lingue, i quattro passaggi, l’apertura 3D e i fallback. Il test non misura i Core Web Vitals sul campo.

[Come funziona](previews/kilomystery-2.3/come-funziona.jpg) · [Catalogo con apertura postale](previews/kilomystery-2.3/catalogo-postale.jpg) · [Carrello misto](previews/kilomystery-2.3/carrello-misto.jpg)
