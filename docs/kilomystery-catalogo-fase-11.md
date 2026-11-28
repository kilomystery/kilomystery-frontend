# KiloMystery Box · passaggio catalogo Shopify

Verifica Storefront Shopify in sola lettura, 28 novembre 2026. Prezzi EUR e disponibilità osservata. Le scorte sono un’istantanea e possono cambiare. Tutte le righe richiedono spedizione. L’accesso Admin disponibile non include `read_products`, quindi profili di spedizione e stock per sede vanno verificati da Shopify Admin prima del passaggio.

| Offerta | Product ID | Variant ID | SKU | Prezzo | Disponibilità Storefront |
|---|---:|---:|---|---:|---:|
| KiloMystery Box 1 kg | 10404683022674 | 52045402571090 | PRM-1KG | €28,90 | 996 |
| KiloMystery Box 2 kg | 10404683022674 | 52045402603858 | PRM-2KG | €54,80 | 999 |
| KiloMystery Box 3 kg | 10404683022674 | 52045402636626 | PRM-3KG | €78,00 | 996 |
| KiloMystery Box 5 kg | 10404683022674 | 52045402669394 | PRM-5KG | €122,50 | 996 |
| KiloMystery Box 10 kg | 10404683022674 | 52045402702162 | PRM-10KG | €239,00 | 1.000 |
| Explorer 15+1 kg | 10415275245906 | 52089141363026 | EXP-15KG | €329,90 | 4 |
| Extra 1 kg | 10415190212946 | 52089042993490 | UP-STD-1KG | €21,90 | 31 |

L'extra è quello già collegato nel carrello alla linea conservata e a Explorer. Lo SKU Shopify è letteralmente `UP-STD-1KG` anche se il titolo interno contiene Premium. L'altro extra, variante `52089042567506`, porta invece SKU `UP-PRM-1KG` ed è a €19,90. Le righe storiche mantengono gli ID originali. Il nuovo carrello propone l’extra da €21,90 a chi ha una KiloMystery Box o Explorer. Dopo l’aggiunta la proposta scompare e i controlli di quantità esistenti rimangono. Shopify ha restituito quantità minima 1, incremento 1 e nessun massimo esplicito per entrambi gli extra. Disponibilità e controlli effettivi spettano a Shopify. Il frontend rilegge prezzo e disponibilità quando si aggiunge l’extra, il checkout rifiuta un carrello formato solo da extra.

## Passaggio da eseguire dopo l'approvazione

1. Aprire [il prodotto Shopify conservato](https://admin.shopify.com/store/kilomystery/products/10404683022674) da **Products**. In **Title** inserire **KiloMystery Box**. In **Description** descrivere la scelta di 1, 2, 3, 5 o 10 kg, la confezione sigillata e il contenuto a sorpresa. Eliminare i confronti tra vecchia e nuova offerta. Premere **Save**. Mantenere l'handle `kilomystery-box-premium` per i vecchi link. In **Search engine listing → Edit** aggiornare titolo e descrizione SEO conservando l'URL. [Gestione prodotti](https://help.shopify.com/en/manual/products/details/product-details-page/)
2. Nella sezione **Variants** verificare prezzi, SKU e cinque ID della tabella. In **Inventory** confermare ubicazioni, disponibilità e politica di esaurimento. In **Settings → Shipping and delivery**, aprire il profilo applicabile e verificare prodotto, zone e tariffe. Conservare tutte queste impostazioni. [Varianti Shopify](https://help.shopify.com/en/manual/products/variants/edit-variants)
3. Verificare [Explorer](https://admin.shopify.com/store/kilomystery/products/10415275245906) e [l’extra](https://admin.shopify.com/store/kilomystery/products/10415190212946). Conservare ID, prezzi, SKU, disponibilità e spedizioni. Non esporre l’extra nei link commerciali o nelle schede prodotto. Il titolo Shopify di Explorer e dell’extra può ancora riportare le denominazioni storiche nel checkout gestito da Shopify. Un adeguamento dei soli titoli, se desiderato, va approvato separatamente.
4. Validare prima sulla Preview e sul dev store. Controllare prezzo e checkout con 5+2 kg, 5+extra, Explorer+extra e 2×5 kg. Verificare anche carrelli già salvati con le varianti precedenti. Controllare Meta **Events Manager → Test events** per product ID/variant ID e chiave `event_id`, con consenso attivo. Il frontend mantiene gli ID Shopify e la deduplicazione esistente.
5. Solo dopo passaggio del frontend autorizzato e controllo delle campagne Ads, aprire [Standard](https://admin.shopify.com/store/kilomystery/products/10404674535762) da **Products → Status**, scegliere **Archived** e premere **Save** oppure usare **Archive product** se il layout lo prevede. Conservare il prodotto per lo storico. Se l’URL Shopify della vecchia scheda resta promosso o indicizzato, impostare dal canale **Online Store → Navigation/URL redirects** il redirect dall’handle Standard al prodotto conservato. Le pagine del sito e gli anchor storici restano raggiungibili. [Stato prodotti](https://help.shopify.com/en/manual/products/product-status)
6. In **Rewards Admin → Configurazione e pubblicazione → Varianti Shopify aderenti**, sulla sola bozza selezionare le cinque varianti `PRM-*` e `EXP-15KG`. Togliere le vecchie `STD-*`. Se il regolamento approvato include l’extra, selezionare `52089042993490` / `UP-STD-1KG` con peso 1 kg e fascia 1 kg. Impostare **Fascia peso esatta, altrimenti per confezione** e **Ricalcola per quantità residue**. Salvare come bozza. Conservare le edizioni storiche così come autorizzate.

## Regole e collaudo

Il calcolo esistente è unico per stima e ledger. Gli esempi 5+2, 5+extra e 5+5 restituiscono 7/16, 6/13 e 10/30 (kg/ticket). Explorer contribuisce con 15 kg utili e 50 ticket. Ordini separati sono calcolati separatamente. Oltre 10 kg si applica il fallback già presente: somma dei ticket delle confezioni. Con Explorer e un extra sono 16 kg/51 ticket. Per due box da 5 kg, aggiungere l’extra produce 11 kg/21 ticket anziché 10 kg/30: l’interfaccia mostra la stima effettiva. Questo salto va verificato in sede di approvazione del regolamento. La demo protetta include l’extra per mostrare la meccanica. L’adesione ufficiale dell’extra rimane una decisione sul regolamento e sulla bozza.

Il test di rimborso a quantità ha verificato 6 kg/13 ticket → 5 kg/10 → 0 kg/0. Checkout e Meta sono verificati con fixture e test automatici. Nessun checkout, aggiornamento prodotto o ordine è stato eseguito sul negozio ufficiale.
