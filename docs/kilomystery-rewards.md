# KiloMystery Rewards

Per credenziali, Vercel e procedure di collaudo aggiornate, vedere [Fase 2](kilomystery-rewards-fase-2.md).

## Stato di consegna

Il branch `feature/kilomystery-rewards` contiene la bozza #001 con premio configurato come iPhone 18 Pro, obiettivo di 2.000 kg, contatore a zero e un vincitore. Il nome del premio è quello richiesto dal progetto. Confermare disponibilità, esatto modello, valore, costo e immagini prima di programmare la campagna. Il PDF, le date, la modalità di aggregazione, il trattamento delle eccedenze e il periodo di verifica richiedono valori espliciti.

La pubblicazione, il contatore, le partecipazioni, le email e la pubblicazione dei vincitori sono disattivati come impostazione iniziale. Il software registra l'esito della procedura ufficiale eseguita esternamente.

## Preview e pagine

```bash
npm ci
npm run rewards:preview
npm run test:rewards:ui
```

La preview usa PostgreSQL incorporato tramite PGlite, dati temporanei in memoria e una fixture isolata per catalogo e checkout. Il checkout si conclude sulla landing dimostrativa. Non servono credenziali Shopify o Resend per questa modalità. Ogni riavvio ricrea la bozza dimostrativa. Il PIN pubblico di test locale è `314159`. Per cambiarlo usare `REWARDS_PREVIEW_PIN` quando si avvia il comando. L'istanza ascolta su `127.0.0.1:3101`, con SQL su `3102`. `REWARDS_PREVIEW_PORT` modifica entrambe le porte. `npm run rewards:preview -- --start` avvia una build già compilata con `npm run build`.

| Pagina | Percorso |
| --- | --- |
| Landing | `/rewards`, con redirect alla lingua attiva. Canonica `/it/rewards` |
| Cliente | `/it/rewards/tickets` |
| Risoluzione magic link | `/it/rewards/tickets/accesso` |
| Dashboard | `/it/rewards/admin` |
| Login amministrativo | `/it/rewards/admin/accesso` |

Per la dashboard usare la credenziale Rewards dedicata. Il PIN `314159` è abilitato esclusivamente dal runner locale su loopback. La [guida fase 2](kilomystery-rewards-fase-2.md) descrive la password distinta per la preview online.

La preview remota richiede un progetto Vercel e l'accesso al relativo account. Per una preview solo UI applicare `REWARDS_DEMO=true` nello scope Preview. Per una prova di integrazione separata servono un database dedicato, un negozio Shopify di test, configurazioni Resend isolate e un job esterno. In questo secondo ambiente impostare `REWARDS_DEMO=false` e `REWARDS_SHOPIFY_NONPRODUCTION=true`. La modalità demo resta indisponibile su Vercel Production. Non registrare webhook dello shop reale su una preview.

## Architettura e database

Next.js App Router, PostgreSQL, Shopify Admin GraphQL `2026-07`, Storefront GraphQL per la ricerca catalogo, Resend HTTPS per le email transazionali. Il webhook controlla dominio, firma e ID evento. Salva soltanto topic, ID e timestamp. Il worker rilegge lo stato Shopify, acquisisce i lock di ordine e campagna, e aggiorna in un'unica transazione contatore, ticket, registro movimenti e coda notifiche. Viste pubbliche e social leggono solo dati aggregati. L'area clienti usa token casuali monouso, sessioni revocabili e cookie HTTP-only. L'indirizzo email è cifrato con AES-256-GCM, con indice HMAC per la ricerca esatta. I link di accesso vengono elaborati da una pagina priva di analytics. Il polling pubblico avviene ogni 45 secondi solo con la scheda visibile.

`001_schema.sql` crea tabelle, indici, vincoli, coda, registro, snapshot, asset, sessioni e controllo di frequenza. `002_edition_001.sql` inserisce la bozza. Il runner applica i file in ordine, in transazione, con lock e impronta della migrazione.

```bash
npm run rewards:migrate
```

Usare una connessione PostgreSQL TLS compatibile con Vercel. Configurare un ruolo per le migrazioni distinto dal ruolo dell'app. Dare al ruolo runtime i permessi DML richiesti sulle tabelle Rewards, senza privilegi DDL, `TRUNCATE` o proprietà del database. Per movimenti, audit, snapshot e asset sono sufficienti SELECT e INSERT. Le tabelle di token e rate limiting richiedono anche DELETE. Abilitare backup automatizzati, recupero point-in-time se disponibile e prova di ripristino. Conservare la chiave dati separatamente dai backup. Definire responsabile, durata di conservazione, accesso alle esportazioni e processo di cancellazione o anonimizzazione con il referente privacy. Il software elimina le sessioni e i magic link scaduti. La conservazione dei registri delle edizioni richiede una scelta del titolare.

## Variabili

| Variabile | Impostazione |
| --- | --- |
| `REWARDS_DATABASE_URL` | URL connessione PostgreSQL. Separare test, preview e produzione |
| `REWARDS_DATA_KEY` | 32 byte casuali in esadecimale. Generare e conservare come segreto, ad esempio con `openssl rand -hex 32` |
| `REWARDS_SITE_URL` | Origine HTTPS canonica usata da email e notifiche |
| `REWARDS_ENABLED` | Attiva ricezione e worker. Impostare a true prima di aprire gli acquisti idonei |
| `REWARDS_ADMIN` | Abilita dashboard e API amministrative protette |
| `REWARDS_COUNTER` | Mostra grammi, percentuale e ultimo aggiornamento pubblici |
| `REWARDS_TICKETS` | Abilita esposizione e consultazione dei ticket, necessaria per l'autorizzazione. Dopo l'apertura, il registro continua ad applicare le condizioni approvate anche con la consultazione disattivata |
| `REWARDS_EMAIL` | Abilita invii transazionali, accesso via link e notifiche soglie |
| `REWARDS_PUBLISH` | Consente la visibilità di edizioni già autorizzate e l'approvazione delle bozze |
| `REWARDS_WINNERS` | Pubblica il solo nome autorizzato, dopo registrazione della consegna |
| `REWARDS_DEMO` e `REWARDS_SHOPIFY_NONPRODUCTION` | Modalità alternative per ambienti distinti dalla produzione |
| `REWARDS_SHOPIFY_ADMIN_TOKEN` | Token Admin opzionale dedicato. Se assente si riusa `SHOPIFY_ADMIN_ACCESS_TOKEN` |
| `REWARDS_SHOPIFY_WEBHOOK_SECRET` | Segreto dell'app che firma i webhook. In assenza si usa `SHOPIFY_WEBHOOK_SECRET` |
| `REWARDS_SHOPIFY_READ_EMAIL` | Dopo approvazione Shopify, consente la lettura di Order.email e l'autorizzazione della campagna |
| `REWARDS_SHOPIFY_VARIANT_IDS` | Facoltativo. Usare true con `read_products` per mappare per variante quando l'ID è disponibile. L'impostazione iniziale usa gli SKU verificati |
| `CRON_SECRET` | Segreto di almeno 32 caratteri, passato come Authorization Bearer al worker |
| `RESEND_API_KEY` | Riutilizzare il segreto esistente con autorizzazione sul mittente |
| `REWARDS_EMAIL_FROM` e `REWARDS_ALERT_TO` | Mittente verificato e destinatario amministrativo delle soglie |
| `POPORAMA_ACCESS_PIN` e `POPORAMA_SESSION_SECRET` | Sessione amministrativa esistente |
| `SHOPIFY_STORE_DOMAIN`, `SHOPIFY_SHOP`, `SHOPIFY_STOREFRONT_TOKEN` | Configurazione esistente. I due identificativi di negozio devono coincidere |
| `META_PURCHASE_OWNER` | Impostare `shopify` se il connettore nativo invia Purchase, `paired` per abbinare browser/server del sito, oppure lasciare vuoto per solo server del sito |

Disattivare singole superfici cambiando il flag corrispondente e ridistribuendo. Durante una campagna, per sospendere la visibilità usare `REWARDS_PUBLISH=false` mantenendo attivi webhook e worker per rispettare le condizioni già approvate. I consulenti devono concordare la procedura per sospensioni del concorso, cancellazioni e incidenti.

## Shopify e job ricorrente

Verifica in sola lettura eseguita sul negozio configurato.

- L'app POPORAMA ha scope per metaobject e relative definizioni. Il token Admin oggi usato per gli ordini ha `read_orders` e `read_all_orders`, oltre agli scope preesistenti. La versione effettiva restituita è `2026-07`.
- Il canale headless restituito è `297072918529`, app “KILO MYSTERY: Kilo Storefront API”. È ammesso in bozza insieme a `web`. POS e altri canali sono esclusi dalla configurazione iniziale.
- Lo Storefront API conferma gli SKU Standard, Premium e Explorer. Esistono varianti da 1, 2, 3, 5 e 10 kg per Standard e Premium. Le righe della tabella ticket da 4, 6, 7, 8 e 9 kg sono configurate per varianti future. Le due varianti upsell sono escluse. Explorer `52089141363026`, SKU `EXP-15KG`, conta 15 kg e 50 ticket per confezione; il kg omaggio resta separato.
- Shopify ha negato l'accesso a `Order.email` con il token Admin attuale. Occorre far approvare il campo email come dato cliente protetto per l'app titolare. Verificare di nuovo con un ordine di test prima del lancio. `LineItem.variant` richiede separatamente `read_products`, che non è necessario nel mapping SKU iniziale. Mantenere univoci e stabili gli SKU durante l'edizione. Per la riconciliazione oltre 60 giorni conservare `read_all_orders`.

Registrare sull'app Shopify i topic `orders/paid`, `orders/edited`, `orders/updated`, `orders/cancelled` e `refunds/create`, tutti verso `https://www.kilomystery.com/api/rewards/webhook`. Mantenere le sottoscrizioni esistenti per etichette, tracking e ordini. La route legacy separata `/api/shopify/webhooks/orders-create` genera documenti a partire dal payload e va verificata con il gestore dell’integrazione, perché nel codice corrente non controlla la firma Shopify. Il proprietario deve controllare la schermata delle sottoscrizioni Shopify per verificare consegna e app firmataria.

Pianificare `GET /api/rewards/cron` ogni minuto, con `Authorization: Bearer <CRON_SECRET>`. Configurare lo scheduler solo sullo scope desiderato. Per Vercel Pro è possibile aggiungere `{"crons":[{"path":"/api/rewards/cron","schedule":"* * * * *"}]}` alla configurazione del progetto. Vercel elabora i cron nativi sul deployment di produzione. Per l'integrazione in preview o con schedulazione esterna, invocare lo stesso endpoint protetto sul deployment dedicato. Monitorare profondità coda, errori Shopify/Resend e ultima scansione. Il worker rilegge finestre paginabili con sovrapposizione di 15 minuti. Una riconciliazione manuale accoda una rilettura con motivazione e audit.

## Condizioni da approvare nel regolamento

- Ordine creato dall'apertura in poi, con pagamento riuscito prima della chiusura massima e SKU/canale ammessi. Le transazioni di cattura o vendita riuscite determinano l'ora di pagamento. Gli ordini a zero incasso, test, POS esclusi e annullati non generano ticket.
- `currentQuantity` di Shopify esclude quantità rese tramite rimborso e righe rimosse. Nella modalità iniziale, un rimborso parziale di solo importo mantiene le quantità correnti. L’opzione alternativa revoca l’intero ordine a ogni rimborso. Il rimborso integrale annulla il contributo in entrambe le modalità. Un reso in lavorazione sugli ordini ancora conteggiati impedisce il congelamento.
- La modalità per confezione somma i ticket di ogni box. La modalità combinata usa la fascia esatta del totale quando presente e la somma per confezione altrimenti. L'ultima allocazione può includere l'eccedenza, limitare il peso e conservare i ticket, oppure limitare il peso e riproporzionare i ticket per difetto.
- Per ordini simultanei conta la serializzazione della prima elaborazione accettata nel registro. Il raggiungimento dell'obiettivo blocca nuovi ingressi, anche con eventi consegnati successivamente. Per gli ordini già registrati le rettifiche al ribasso proseguono dopo l'obiettivo, senza riaprire l'edizione. Alla chiusura per data massima si riconciliano gli ordini pagati prima della scadenza, entro la finestra di verifica. Queste regole e l'effetto dei ritardi Shopify vanno approvati esplicitamente.
- Il congelamento richiede fine della verifica, scansione completata oltre quella data e coda Shopify svuotata. L'amministratore scarica JSON, SHA-256 e CSV dei validi, conserva il verbale e registra vincitori, riserve, accettazione, consegna o rinuncia, con promozione manuale di una riserva. Verifica da riga di comando con `shasum -a 256 rewards-snapshot.json`. L'impronta dimostra modifiche rispetto al file esportato, quindi conservarla anche con il verbale ufficiale.

## Tracking e collaudo pre-lancio

Il browser riutilizza Pixel e GA4 per gli eventi Rewards, con consenso marketing esistente. Gli UTM della visita vengono mantenuti fino a Shopify se il consenso li consente. Il webhook Purchase invia uno stesso SID per i retry a Meta e richiede evento pagato, ordine non di test e consenso salvato sul checkout. Per verificare la deduplicazione intersistema, controllare Customer Events e Meta Events Manager del negozio. Se Shopify possiede Purchase, lasciare la deduplicazione al connettore. In modalità `paired`, il browser invia soltanto sulla pagina di ritorno dopo verifica Shopify e usa lo stesso SID come `eventID` del browser e `event_id` del server. Verificare in Meta Events Manager la configurazione scelta. Accertare con pagamenti differiti che il browser non invii Purchase in anticipo. Il codice del sito non aggiunge un secondo pixel Shopify.

Prima della pubblicazione eseguire un acquisto pagato di prova in ambiente isolato, un rimborso parziale e totale, modifica e annullamento. Controllare consegna reale dell'email da dominio verificato, magic link senza riscrittura tramite tracking di clic, sincronizzazione, esportazioni, accessi, riconciliazione di ordini concorrenti su PostgreSQL distribuito e deduplicazione in Meta. Il solo test automatico non verifica questi servizi in produzione.

Il titolare deve fornire foto autentiche autorizzate, verificare disponibilità e valore del premio e approvare confezioni, date e condizioni. Coinvolgere il professionista incaricato e la figura di garanzia per regolamento, adempimenti PREMA, cauzione, verbali e modalità di svolgimento. Verificare ubicazione del database, gestione dei dati Shopify/Vercel/Resend, trasferimento in sicurezza in Italia ove applicabile e informativa privacy. Ottenere consenso per eventuale pubblicazione dei vincitori. Nessuna edizione parte automaticamente dopo la precedente.

Costi ricorrenti da verificare con i fornitori in base a traffico e volume email: PostgreSQL, backup/PITR, job pianificato e piano Vercel, Resend se oltre la quota esistente. A parte vanno valorizzati premio, eventuale cauzione e spese professionali. Nessun abbonamento è stato attivato da questo intervento.

- [Shopify Admin GraphQL, Order](https://shopify.dev/docs/api/admin-graphql/2026-07/objects/Order)
- [Shopify, quantità delle righe ordine](https://shopify.dev/docs/api/admin-graphql/2026-07/objects/LineItem)
- [Shopify, dati cliente protetti](https://shopify.dev/docs/apps/launch/protected-customer-data)
- [Vercel, scheduler e limiti](https://vercel.com/i/event-driven-architecture)
- [Resend, idempotenza](https://resend.com/changelog/idempotency-keys)
- [Servizio ufficiale PREMA](https://www.impresainungiorno.gov.it/web/l-impresa-e-la-pa-centrale/ministero-dello-sviluppo-economico/-/asset_publisher/N59juPsE4LhQ/content/servizio-prema-gestione-concorsi-e-manifestazioni-a-premio)
- [Camera di commercio, informazioni e FAQ sui concorsi](https://www.tb.camcom.gov.it/content/11129/Regolazion/Tutela-del/Premio/Informazioni_manifestazioni_premio.html)

## Presentazione Rewards fase 3

L’immagine ufficiale si carica da **Dashboard Rewards → Configurazione e pubblicazione → Immagine premio → Salva bozza**. Caricare come primo file la vista principale e poi, se disponibile, la vista posteriore. Usare WebP o PNG trasparente, con margini simili per entrambe le viste, e asset autorizzati del modello effettivo.

Per vedere le foto nella sola simulazione senza pubblicare la bozza, impostare `REWARDS_PREVIEW_PRIZE_IMAGES` nelle variabili Preview del branch. Il valore è un array JSON con al massimo due URL HTTPS di immagini autorizzate e accessibili al browser. In assenza di immagini compare un segnaposto esplicitamente etichettato. Le cinque simulazioni sono memorizzate solo nello stato della pagina. La demo Vercel non legge prezzi dal negozio ufficiale. In modalità integrata, il selettore usa i prezzi in EUR restituiti da Shopify per le varianti aderenti e li verifica prima di aggiungere una box al carrello.

Per gestire i video senza cambiare codice, pubblicare un file JSON su uno storage autorizzato e impostare il suo URL HTTPS in `REWARDS_EDITORIAL_FEED`. Aggiornare il file per ordinare, aggiungere o sostituire i contenuti. L’app lo aggiorna nella cache ogni cinque minuti e riusa i due unboxing esistenti se il feed non è disponibile o valido. Usare solo riprese e testimonianze autorizzate. I video partono su richiesta e il player attivo sostituisce il precedente.

```json
[
  {
    "id": "preparazione-ordini",
    "title": "Preparazione ordini KiloMystery",
    "src": "https://assets.example/preparazione.mp4",
    "poster": "https://assets.example/preparazione.webp",
    "captions": "https://assets.example/preparazione-it.vtt"
  }
]
```

Usare poster verticali 9:16 e, per le riprese con dialogo, aggiungere i sottotitoli WebVTT. Pubblicare eventuali video di consegna del premio soltanto dopo l’assegnazione e con il consenso alla diffusione.

## File modificati

- `.env.example`
- `app/[lang]/cart/page.tsx`
- `app/[lang]/layout.tsx`
- `app/[lang]/live-tiktok/page.tsx`
- `app/[lang]/page.tsx`
- `app/[lang]/products/page.tsx`
- `app/[lang]/reward/page.tsx`
- `app/[lang]/rewards/admin/page.tsx`
- `app/[lang]/rewards/page.tsx`
- `app/[lang]/rewards/tickets/accesso/route.ts`
- `app/[lang]/rewards/tickets/page.tsx`
- `app/[lang]/unboxing-experience/page.tsx`
- `app/api/checkout/create/route.ts`
- `app/api/order-by-sid/route.ts`
- `app/api/rewards/admin/route.ts`
- `app/api/rewards/assets/[name]/route.ts`
- `app/api/rewards/campaign/route.ts`
- `app/api/rewards/cron/route.ts`
- `app/api/rewards/customer/route.ts`
- `app/api/rewards/webhook/route.ts`
- `app/api/shopify/webhooks/order-paid/route.ts`
- `app/components/CheckoutButton.tsx`
- `app/components/cart/CartProvider.tsx`
- `app/components/home/MysteryShowroom.tsx`
- `app/components/rewards/CustomerRewards.tsx`
- `app/components/rewards/PublicRewards.tsx`
- `app/components/rewards/RewardsAdmin.tsx`
- `app/components/rewards/RewardsGraphics.tsx`
- `app/components/rewards/rewards.module.css`
- `app/layout.tsx`
- `app/lib/attribution.ts`
- `app/lib/meta-capi.ts`
- `app/lib/rewards/admin.ts`
- `app/lib/rewards/crypto.ts`
- `app/lib/rewards/customer.ts`
- `app/lib/rewards/db.ts`
- `app/lib/rewards/format.ts`
- `app/lib/rewards/ledger.ts`
- `app/lib/rewards/public.ts`
- `app/lib/rewards/rules.ts`
- `app/lib/rewards/shopify.ts`
- `app/lib/rewards/worker.ts`
- `app/lib/tracking/index.ts`
- `app/lib/tracking/loaders.ts`
- `app/lib/unboxing-videos.ts`
- `app/providers/Tracking.tsx`
- `db/rewards/001_schema.sql`
- `db/rewards/002_edition_001.sql`
- `docs/kilomystery-rewards.md`
- `package-lock.json`
- `package.json`
- `scripts/rewards-migrate.cjs`
- `scripts/rewards-preview.cjs`
- `tests/helpers/rewards-preview-fixture.cjs`
- `tests/rewards-tracking.test.cjs`
- `tests/rewards-ui.cjs`
- `tests/rewards.test.cjs`
- `tests/showroom-ui.cjs`
- `types/tracking.d.ts`
