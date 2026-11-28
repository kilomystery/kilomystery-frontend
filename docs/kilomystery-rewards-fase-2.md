# KiloMystery Rewards · Preview e infrastruttura

## Risultati verificati

- Il repository remoto usa `main` come branch predefinito. Il sito attuale risponde da Vercel. L'accesso SSH GitHub è autorizzato per `kilomystery`. Il controllo GitHub conferma il progetto [kilomysterys-projects/kilomystery-frontend](https://vercel.com/kilomysterys-projects/kilomystery-frontend). Il workspace non dispone delle credenziali Vercel per scriverne le impostazioni o leggere il piano.
- Non è presente una connessione PostgreSQL esistente nel repository o nelle variabili locali. Il contest ufficiale resta in bozza a zero. La fase 2 tiene `REWARDS_PRODUCTION_APPROVED=false` nello scope Production e non richiede modifiche al dominio.
- La chiave Resend locale viene respinta dalla richiesta di elenco domini con HTTP 400. Lo stato del dominio e l'invio effettivo richiedono verifica in dashboard e una chiave operativa.
- Vercel Authentication protegge la Preview. La dashboard richiede anche la password amministrativa per abilitare le operazioni di gestione. I servizi di collaudo accettano solo uno shop dedicato, ordini Shopify di test, un database con l'identità preview corretta e destinatari email autorizzati.

## Vercel e accesso sicuro

1. Aprire il [progetto Vercel esistente](https://vercel.com/kilomysterys-projects/kilomystery-frontend) collegato a [kilomystery/kilomystery-frontend](https://github.com/kilomystery/kilomystery-frontend). In **Settings → Git** controllare repository e **Production Branch**. Il branch Rewards va trattato come Preview. In **Team → Settings → Billing** verificare il piano. Lasciare inalterata l'associazione dei domini.
2. In [Deployment Protection del progetto](https://vercel.com/kilomysterys-projects/kilomystery-frontend/settings/deployment-protection) scegliere **Vercel Authentication → Standard Protection → Save**, se l'impostazione esistente non protegge già le preview. In [Environment Variables del progetto](https://vercel.com/kilomysterys-projects/kilomystery-frontend/settings/environment-variables) usare **Add New**, ambiente **Preview** e filtro branch **feature/kilomystery-rewards**. Abilitare **Automatically expose System Environment Variables** nelle impostazioni del progetto se disattivato. Conservare i segreti negli appositi campi, fuori da chat, screenshot e URL.
3. Verificare in una finestra privata che l'URL Preview reindirizzi a Vercel Authentication. Usare un dominio generato da Vercel coperto da **Standard Protection**. La configurazione rifiuta un build Production del branch Rewards.
4. Generare una password amministrativa diversa, di almeno 16 caratteri, e archiviarla in un gestore di password. Su macOS con zsh, eseguire `read -rs 'KM_RW_PASSWORD?Password dashboard: '; printf '%s' "$KM_RW_PASSWORD" | node scripts/rewards-admin-password.cjs | tr -d '\n' | pbcopy; unset KM_RW_PASSWORD`. Incollare solo l'impronta in `REWARDS_ADMIN_PASSWORD_HASH` e impostare `REWARDS_ADMIN=true`. La dashboard è `/it/rewards/admin`; l'accesso è `/it/rewards/admin/accesso`. Sessione revocabile di otto ore, cookie HTTPS/HttpOnly/SameSite, limite distribuito per IP e complessivo e invalidazione alla rotazione del segreto. Il PIN locale `314159` è abilitato solo dal runner dimostrativo su loopback.
5. In [Deployments](https://vercel.com/kilomysterys-projects/kilomystery-frontend/deployments) filtrare il branch, aprire il deployment Preview e scegliere **Visit**. Dopo avere salvato le variabili, da quel deployment scegliere **⋯ → Redeploy → Redeploy**. Se il branch non compare usare **Deployments → Create Deployment → Git Reference → feature/kilomystery-rewards → Create Deployment** nel progetto collegato. L'URL da riportare è quello di **Visit** o l'alias di branch mostrato in **Domains** del deployment. Per email e integrazioni preferire l'alias stabile di branch validato dal progetto.
6. Per la sola demo usare `REWARDS_DEMO=true` e `REWARDS_ENABLED=false`. La landing mostra dati di esempio. Per consultare la bozza amministrativa occorrono anche DB preview inizializzato con shop vuoto e password amministrativa. Il checkout remoto è disponibile solo con Shopify sandbox.
7. Per il test integrato usare un altro database taggato col dominio di collaudo. Dopo avere configurato le variabili della tabella, impostare `REWARDS_DEMO=false`, `REWARDS_SHOPIFY_NONPRODUCTION=true`, `REWARDS_ENABLED=true` e abilitare contatore, ticket, email e pubblicazione **solo sul branch protetto**. Lasciare `REWARDS_PRODUCTION_APPROVED=false` e tutti i flag pubblici a `false` in **Production**. Nessuna promozione.

[Vercel Deployment Protection](https://vercel.com/docs/deployment-protection) · [Variabili e ambienti Vercel](https://vercel.com/docs/deployments/environments)

## Shopify e dati protetti

| Installazione | Evidenza |
| --- | --- |
| **KILO MYSTERY: KiloMystery API** | App ID `296983822337`, installazione `981489090898`, token Admin persistente, handle nullo. Evidenza compatibile con custom app legacy creata nell'Admin. L'API non espone l'origine/distribuzione in modo conclusivo. Confermare la voce esatta in Shopify Admin o Dev Dashboard |
| Scope app ordini | `read_orders`, `write_orders`, `read_customers`, `write_customers`, `read_customer_events`, `read_all_orders` |
| Esito `Order.email` | `ACCESS_DENIED` sul campo email anche con `read_customers`. Shopify richiede accesso al dato protetto di livello 2 e il negozio è **Basic**, non dev |
| **POPORAMA Test Center** | App ID `424665284609`, installazione `1186308489554`, OAuth `client_credentials`. Scope `read_metaobjects`, `write_metaobjects`, `read_metaobject_definitions`, `write_metaobject_definitions`. È un'app separata |
| Webhook | L'API non restituisce sottoscrizioni per l'installazione ordini. Le sottoscrizioni create nel pannello Shopify possono non comparire nell'elenco API. Controllare **Settings → Notifications → Webhooks** prima di qualsiasi modifica |

1. Aprire [Shopify Admin](https://admin.shopify.com/store/kilomystery/settings/apps) e **Settings → Apps → Legacy custom apps / Develop apps**. Individuare l'app per nome e ID. Se migrata, aprire [Dev Dashboard](https://dev.shopify.com/dashboard) → **Apps → KILO MYSTERY: KiloMystery API → Settings → Access requests → Protected customer data → Manage**. Se la scheda non è disponibile per quell'app legacy, aprire [Shopify Support](https://help.shopify.com/) dal negozio e indicare app ID e rifiuto su `Order.email`.
2. Se disponibile, selezionare **Customer data → Apply reasons** e **Email → Apply reasons**, motivazione «invio transazionale dei ticket e accesso monouso alle partecipazioni». Compilare **Data protection details → Save**. Se la distribuzione è pubblica, seguire **Submit for review**. Per una dev store, dopo il salvataggio le doc Shopify prevedono il percorso di test senza revisione. Richiedere solo **Email**, non nome, telefono o indirizzo.
3. Per custom app legacy Shopify indica **Grow o superiore** per livello 2. Verificare col Support prima di cambiare piano, da **Settings → Plan → Change plan → Grow**, e controllare il preventivo prima di confermare. L'accesso funziona attraverso gli scope già presenti una volta autorizzato il dato. `read_products` è opzionale per `LineItem.variant`. Il mapping SKU attuale richiede soltanto la lettura ordini.
4. Per l'app migrata il token esistente resta valido secondo Shopify. Provare prima `npm run rewards:shopify -- check`. Se si cambia una versione o la UI mostra scope in attesa, usare **Apps → app → Versions → Release** per la configurazione e accettare la richiesta d'aggiornamento installazione quando Shopify la presenta. Richiedere un nuovo token OAuth se il token è scaduto. La reinstallazione non è un prerequisito generale. Evitare la disinstallazione di un'app condivisa con checkout o ordini.
5. Per il collaudo aprire [Dev Dashboard → Stores](https://dev.shopify.com/dashboard) → **Stores → Create store → Dev**, nome a scelta, preferibilmente piano dev Grow. Riutilizzare un'app compatibile installabile su quel negozio se la distribuzione lo consente. Un'app legacy vincolata al negozio ufficiale richiede un'app di sviluppo per il sandbox, senza sostituire quella ufficiale. Configurare `read_orders` e l'accesso all'email per il test; usare `read_products` solo se necessario. Creare e pubblicare un prodotto di prova in EUR, con variante **Standard 1 kg** e SKU `STD-1KG`, sul canale di vendita online/headless usato. Copiare l'ID variante del dev store in `REWARDS_PREVIEW_VARIANT_IDS` e aggiornare la mappa nella campagna di test.

[Requisiti dati protetti Shopify](https://shopify.dev/docs/apps/launch/protected-customer-data) · [Piani e app](https://help.shopify.com/en/manual/apps/about-apps) · [Migrazione app legacy](https://shopify.dev/changelog/posts/admin-created-custom-apps-are-now-built-and-managed-in-the-dev-dashboard) · [Dev stores](https://shopify.dev/docs/apps/build/stores/development-stores)

### Webhook e worker

- In **Vercel → Settings → Deployment Protection → Protection Bypass for Automation → Create**, creare un segreto dedicato ai test. Il token va in un header di automazione, mai in una query string.
- Se la configurazione Vercel ammette un'eccezione specifica per il percorso, limitarla a `/api/rewards/webhook`. In alternativa usare il relay firmato da [Cloudflare Workers](https://dash.cloudflare.com/) → **Workers & Pages → Create → Create Worker → Deploy → Edit code** e copiare `infra/rewards/shopify-relay.mjs`. In **Settings → Variables and Secrets → Add** salvare `SHOPIFY_TEST_DOMAIN`, `SHOPIFY_SIGNING_SECRET` come secret, `VERCEL_PREVIEW_ORIGIN` come origine HTTPS senza percorso e `VERCEL_AUTOMATION_BYPASS_SECRET` come secret. Usare l'hostname `workers.dev` con percorso `/api/rewards/webhook` quale destinazione. Il relay verifica lo shop, la firma e il topic prima di inoltrare il payload senza modificarlo.
- Impostare `REWARDS_SHOPIFY_WEBHOOK_URL` nel terminale e i segreti/dev store indicati nella tabella. Eseguire `npm run rewards:shopify -- check`, poi `-- plan`, poi `-- apply`. `apply` esegue un probe firmato, verifica la raggiungibilità del DB e aggiunge solo i cinque topic mancanti. Per la fase 2 lo script rifiuta l'applicazione allo shop ufficiale. Le registrazioni esistenti rimangono attive. Per il test Meta aggiungere `ENABLE_META_TEST=true` nelle variabili del relay e `REWARDS_SHOPIFY_META_TEST_WEBHOOK_URL` nel runner, sullo stesso host HTTPS con percorso `/api/shopify/webhooks/order-paid`. Ripetere `plan` e `apply`. La sottoscrizione sandbox è separata e trasmette solo i campi necessari al test Meta.
- Per il job nativo della Preview impostare `REWARDS_PREVIEW_SCHEDULE=true`, `CRON_SECRET` casuale e ridistribuire il branch. In **Vercel → progetto → Schedules** scegliere l'ambiente Preview del branch e aprire **rewards-reconciliation-preview → Enable → Run Schedule**. Il repository non dichiara programmazioni in produzione. La beta Schedules accetta 15 minuti su Hobby, con jitter di 15 minuti, o un minuto su Pro/Enterprise con `REWARDS_PREVIEW_SCHEDULE_INTERVAL=minute`. Per il magic link in Hobby usare **Run Schedule** subito dopo la richiesta. Se la beta non è visibile, pianificare su un runner fidato `npm run rewards:service -- cron`, con Bearer e bypass solo come header. Per verificare connessione e stato eseguire `npm run rewards:service -- health`.
- I cinque topic sono `orders/paid`, `orders/edited`, `orders/updated`, `orders/cancelled`, `refunds/create`. Lo script registra GraphQL Admin `2026-07`. Per nuove sottoscrizioni verificare anche la versione Webhooks nelle impostazioni dell'app.

[Shopify webhookSubscriptionCreate](https://shopify.dev/docs/api/admin-graphql/2026-07/mutations/webhookSubscriptionCreate) · [Vercel Automation Bypass](https://vercel.com/docs/deployment-protection/methods-to-bypass-deployment-protection/protection-bypass-automation) · [Vercel Schedules](https://vercel.com/docs/schedules/quickstart) · [Limiti Schedules](https://vercel.com/docs/schedules/limits)

## PostgreSQL, localizzazione e backup

**Preview con dati fittizi.** Da [Neon Console](https://console.neon.tech/) scegliere **New Project**, nome `kilomystery-rewards-preview`, regione **AWS Europe (Frankfurt)** e piano Free se disponibile. Nel progetto fare **Connect → Connection pooling** per la connessione runtime, e disattivare il pooling per la connessione migrazioni. Scegliere un ruolo runtime diverso dal proprietario. Nelle URI remote usare `sslmode=verify-full` e mantenere il certificato verificato. Conservare ambiente demo e integrazione in database distinti. Una prima inizializzazione con shop vuoto resta una demo. Il DB integrato va inizializzato con il dominio Shopify di test.

**Produzione.** Neon non elenca una regione in Italia. Per il registro ufficiale valutare PostgreSQL in Italia, per esempio [Amazon RDS PostgreSQL a Milano](https://console.aws.amazon.com/rds/home?region=eu-south-1), **Databases → Create database → PostgreSQL → Europe (Milan)**, e quotare rete sicura, backup, monitoraggio e recupero prima di confermare la creazione. Vercel, Shopify, la posta, log ed eventuali trasferimenti richiedono verifica con il referente legale/privacy in base alle FAQ MIMIT e all'architettura reale. Un database a Francoforte, da solo, non risolve la localizzazione del concorso. La preview non usa il registro ufficiale.

1. Sul terminale impostare `REWARDS_DB_ENV=preview`, `REWARDS_DB_SHOP` vuoto nella demo oppure dominio dev, `REWARDS_MIGRATION_URL` diretta. Eseguire `npm run rewards:migrate`. Lo script valida le impronte e vincola il database all'ambiente e al negozio. La migrazione 003 aggiunge identità DB e sessioni admin senza alterare la bozza.
2. Concedere al ruolo runtime `CONNECT`, `USAGE` sullo schema, `SELECT` su `rewards_environment` e `rewards_migrations`, permessi DML necessari sulle tabelle operative e sequenze. Su movimenti, audit, snapshot e asset solo `SELECT, INSERT`. Sulle tabelle delle sessioni e rate limiting serve anche `DELETE`. Il runtime non deve possedere lo schema, modificare l'identità o poter usare `TRUNCATE`.
3. Impostare la pooled URL in `REWARDS_PREVIEW_DATABASE_URL`, lanciare `npm run rewards:db-check` dal terminale operativo e controllare `ledgerDiscrepancies=0` e `firstEditionDraft=true`. `npm run rewards:service -- verify-export <file> <sha256>` verifica un export congelato.
4. In Neon aprire il progetto, selezionare il branch → **Instant Restore / Restore** e verificare la finestra inclusa dal piano. Non estenderla senza verificare il costo. In produzione attivare i backup automatici e PITR nella regione concordata, fare un export cifrato in storage separato e provare un ripristino su una nuova istanza con `rewards:db-check`. Tenere la chiave dei dati in un secret manager distinto dai backup.

[Regioni Neon](https://neon.com/docs/introduction/regions) · [Backup AWS](https://docs.aws.amazon.com/aws-backup/latest/devguide/whatisbackup.html) · [FAQ MIMIT](https://www.mimit.gov.it/it/mercato-e-consumatori/concorrenza-e-commercio/manifestazioni-a-premio/faq)

## Resend e DNS

1. Aprire [Resend Domains](https://resend.com/domains). Se `kilomystery.com` compare, aprirlo e controllare **Verified**. Altrimenti **Add Domain → kilomystery.com → Add Domain**. Nella schermata **DNS Records** copiare tipo, nome, valore, TTL e priorità esatti mostrati. Per invio sono previsti **TXT DKIM** sul selettore indicato (di solito `resend._domainkey`), **TXT SPF** e **MX** distinti sul sottodominio Return-Path indicato (di solito `send`). In **DNS → Add Record** del gestore autoritativo inserire quei record. Se il pannello aggiunge il suffisso del dominio da sé, usare solo il nome relativo. Conservare gli MX di posta in ingresso correnti. Usare i valori della console perché regione, configurazione del return path e chiave DKIM incidono sui valori esatti.
2. In Resend premere **I've added the records** e attendere **Verified**. Aprire il dominio → **Settings** e disabilitare **Click Tracking** per conservare intatti i magic link. Se risulta assegnato a un altro team usare il team esistente o coordinare il trasferimento col supporto prima di premere **Claim Domain**. [Return path Resend](https://resend.com/changelog/custom-return-path)
3. In [Resend API Keys](https://resend.com/api-keys) scegliere **Create API Key → Sending access**, selezionare `kilomystery.com`, nome `KiloMystery Rewards Preview`, quindi **Add**. Incollare la chiave in Vercel Preview → `REWARDS_RESEND_API_KEY`, e impiegare il mittente `KiloMystery Rewards <rewards@kilomystery.com>`. Indicare solo indirizzi dei tester nell'allowlist.
4. Dal terminale con le stesse variabili e `REWARDS_TEST_EMAIL` presente nell'allowlist, eseguire `npm run rewards:service -- email-test`. Aprire [Resend Emails](https://resend.com/emails), selezionare il messaggio dal suo ID, controllare **Delivered** e la casella destinataria. Per **Bounced** verificare il destinatario; per **403/422** controllare dominio e chiave; per **429/5xx** controllare quota e disponibilità. La coda automatica usa retry e la stessa chiave di idempotenza. Durante il collaudo la grafica usa logo KiloMystery, viola e verde.

## Variabili da configurare

| Nome | Origine e valore per la preview |
| --- | --- |
| `REWARDS_DEMO`, `REWARDS_ENABLED` | Demo: `true`, `false`. Shopify integrato: `false`, `true` |
| `REWARDS_ADMIN`, `REWARDS_ADMIN_PASSWORD_HASH` | `true`, impronta di una credenziale nuova generata con lo script |
| `REWARDS_PREVIEW_DATABASE_URL` | Neon pooled TLS con ruolo runtime per la preview scelta |
| `REWARDS_DATA_KEY` | 32 byte casuali in esadecimale, distinti da tutti gli altri segreti |
| `REWARDS_SITE_URL`, `NEXT_PUBLIC_SITE_URL` | Origine HTTPS del branch Vercel di preview, senza percorso |
| `SHOPIFY_STORE_DOMAIN`, `SHOPIFY_SHOP`, `REWARDS_PREVIEW_SHOP_DOMAIN` | Dominio `.myshopify.com` dello shop dev, suo prefisso senza suffisso, dominio dev ripetuto |
| `REWARDS_SHOPIFY_NONPRODUCTION` | `true` soltanto con lo shop dev |
| `REWARDS_PREVIEW_VARIANT_IDS` | JSON con ID dev, per esempio `{"standard":{"1":"ID_NUMERICO_VARIANTE_DEV"}}` sostituendo il segnaposto |
| `REWARDS_SHOPIFY_STOREFRONT_TOKEN`, `SHOPIFY_STOREFRONT_TOKEN`, `SHOPIFY_API_VERSION` | Token Storefront dev dedicato al catalogo Rewards. Il checkout esistente usa `SHOPIFY_STOREFRONT_TOKEN` e la versione `2026-07` |
| `REWARDS_SHOPIFY_ADMIN_TOKEN` | Token Admin dell'app installata sul negozio dev, richiesto dal worker in Preview |
| `SHOPIFY_CLIENT_ID`, `SHOPIFY_CLIENT_SECRET` | Solo per ottenere il token dell'app del negozio dev con OAuth quando applicabile |
| `REWARDS_SHOPIFY_WEBHOOK_SECRET` | Segreto di firma dell'app Shopify dev |
| `REWARDS_SHOPIFY_READ_EMAIL`, `REWARDS_SHOPIFY_VARIANT_IDS` | `true` dopo verifica email, `false` per usare gli SKU |
| `REWARDS_PUBLISH`, `REWARDS_COUNTER`, `REWARDS_TICKETS`, `REWARDS_EMAIL`, `REWARDS_WINNERS` | Nella demo solo la UI fittizia. Nello shop dev primi quattro `true` dopo le verifiche e nomi vincitori `false`. Tutti `false` in Production |
| `REWARDS_PRODUCTION_APPROVED` | `false` in Production per tutta la fase 2 |
| `REWARDS_RESEND_API_KEY`, `REWARDS_EMAIL_FROM`, `REWARDS_PREVIEW_EMAIL_ALLOWLIST`, `REWARDS_ALERT_TO` | Chiave Sending access del dominio, mittente verificato, email dei tester separate da virgola, destinatario soglie già nell'allowlist se usato |
| `CRON_SECRET`, `REWARDS_PREVIEW_SCHEDULE`, `REWARDS_PREVIEW_SCHEDULE_INTERVAL` | Bearer casuale di almeno 32 caratteri, `true` dopo setup e valore `minute` solo su piano compatibile. Vuoto equivale a 15 minuti |
| `REWARDS_PREVIEW_META_TEST`, `META_PURCHASE_OWNER` | `true` e `paired` soltanto per la prova Meta con dataset separato |
| `NEXT_PUBLIC_META_PIXEL_ID`, `META_PIXEL_ID`, `META_CAPI_ACCESS_TOKEN`, `META_TEST_EVENT_CODE` | Dataset di test Meta, stesso ID pubblico e server, token del dataset e codice Test Events |
| `SHOPIFY_WEBHOOK_SECRET` | Per la sola route legacy del test Meta impostare lo stesso segreto Shopify sandbox |
| `SHOPIFY_ADMIN_ACCESS_TOKEN` | Per la verifica browser della legacy `/api/order-by-sid` impostare il token Admin dev usato per leggere gli ordini |
| `REWARDS_DB_ENV`, `REWARDS_DB_SHOP`, `REWARDS_MIGRATION_URL` | Terminale solo: `preview`, vuoto per demo o dominio dev per test, URI diretta con ruolo migrazioni |
| `REWARDS_SHOPIFY_WEBHOOK_URL`, `REWARDS_SHOPIFY_META_TEST_WEBHOOK_URL`, `REWARDS_SHOPIFY_TEST_ORDER_ID` | Solo nel terminale. URL HTTPS del relay sul percorso Rewards ed eventualmente su quello legacy Meta. Per il controllo email usare il GID di un ordine `test: true` del negozio dev |
| `VERCEL_AUTOMATION_BYPASS_SECRET`, `REWARDS_TEST_EMAIL` | Segreto Vercel solo nel relay/runner, non negli URL Shopify. Email di prova solo sul runner, inclusa nell'allowlist |

Per l'ambiente locale usare `REWARDS_PREVIEW_PORT=3103 npm run rewards:preview`. Il database di quella demo è volatile e isolato, ed è migrato e controllato all'avvio.

## Neon per il collaudo Rewards

Usare il branch Neon `rewards-preview` nel progetto Frankfurt `morning-mouse-28359467`, organizzazione `org-small-cell-92559349`. Eseguire dal branch Git `feature/kilomystery-rewards`.

```sh
neon link --org-id org-small-cell-92559349 --project-id morning-mouse-28359467 \
  --branch rewards-preview --no-env-pull --no-config -y
```

Usare il database `rewards_preview`. La sessione operativa usa `REWARDS_MIGRATION_URL` con connessione diretta e `sslmode=verify-full`, `REWARDS_DB_ENV=preview` e `REWARDS_DB_SHOP` vuota. Iniettare l'URL diretto e l'eventuale password iniziale del ruolo dal gestore dei segreti, tenendoli fuori dal repository e da Vercel.

1. Eseguire `node scripts/rewards-migrate.cjs`.
2. Eseguire `node scripts/rewards-preview-role.cjs`. Per creare `rewards_preview_runtime` fornire una password nuova di 32 byte in esadecimale tramite `REWARDS_RUNTIME_PASSWORD`. Le esecuzioni successive verificano i privilegi e conservano la password del ruolo.
3. Verificare la connessione pooled del ruolo runtime con `REWARDS_PREVIEW_DATABASE_URL` e `sslmode=verify-full`. Eseguire `env -u REWARDS_MIGRATION_URL node scripts/rewards-db-check.cjs` per controllare il database dal ruolo usato dall'applicazione.
4. Nelle impostazioni Vercel aggiungere i valori mancanti selezionando solo **Preview** e il branch Git `feature/kilomystery-rewards`. In modalità demo usare `REWARDS_DEMO=true` e `REWARDS_ENABLED=false`, con `REWARDS_ADMIN=true`, l'impronta della password amministrativa e la chiave dati dedicata alla preview. Dopo il salvataggio eseguire il redeploy della Preview.

## Integrazione Shopify e prova isolata

Il 28 novembre 2026 sono state verificate via Storefront API 2026-07 cinque varianti Standard, cinque Premium e la variante Explorer. Explorer pesa 15 kg nel catalogo e include 1 kg omaggio distinto. Le due varianti upsell da 1 kg restano fuori dalla selezione di riferimento. Nella Preview demo, **Configurazione e pubblicazione → Varianti Shopify aderenti** mostra la copia verificata del catalogo con prezzi indicativi e ricerca per nome, SKU o ID. In uno shop dev abilitato legge il relativo Storefront. Il salvataggio modifica soltanto la bozza selezionata.

L'app Admin esistente espone gli scope ordini e non ha sottoscrizioni visibili nel risultato API. Eseguire `npm run rewards:shopify -- check` per ricontrollare installazione, scope e topic in lettura. Senza `REWARDS_SHOPIFY_TEST_ORDER_ID` lo script non legge ordini. Il collaudo end-to-end con Shopify reale richiede un negozio dev autorizzato, token e firma dedicati e un altro database di collaudo con l'identità di quello shop. Conservare l'attuale database demo e la bozza #001. Pianificare la registrazione dei webhook e il cron sullo shop dev solo dopo l'autorizzazione per quel test. Tenere `REWARDS_ENABLED=false` nel deployment corrente.

### Resend e rotazione dei segreti

- In [Resend → Domains](https://resend.com/domains) premere **Add Domain**, inserire `kilomystery.com`, aggiungere nel gestore DNS i record indicati da Resend e premere **Verify DNS Records**. In [Resend → API Keys](https://resend.com/api-keys) premere **Create API Key**, scegliere **Sending access** e limitare la chiave al dominio verificato. Nello scope Preview del branch configurare `REWARDS_RESEND_API_KEY` come Secret e `REWARDS_EMAIL_FROM` come `KiloMystery Rewards <rewards@kilomystery.com>`. Tenere `REWARDS_EMAIL=false` durante il collaudo sintetico. Per un futuro collaudo autorizzato, compilare `REWARDS_PREVIEW_EMAIL_ALLOWLIST` con soli destinatari di test e verificare l'esito in [Resend → Emails](https://resend.com/emails).
- Se una credenziale Shopify o Resend è confermata esposta, creare quella sostitutiva nel servizio, installarla nello scope Preview del branch e verificare l'accesso autorizzato. Revocare la precedente dopo il passaggio delle sole integrazioni che la usano. Per il segreto webhook coordinare il passaggio tra Shopify, relay e ricevitore, con prova HMAC firmata. Le eventuali credenziali condivise da altre integrazioni richiedono una finestra concordata con i rispettivi responsabili.
- `REWARDS_DATA_KEY` firma le chiavi di ricerca e cifra le email e le richieste in coda. In caso di compromissione, prevedere una pausa delle scritture e del worker, un backup ripristinabile e una prova su una copia isolata. Un intervento di migrazione deve decifrare con la chiave precedente, ricifrare con quella nuova, ricalcolare le chiavi di ricerca e invalidare le sessioni cliente e i link in corso. Verificare ricerche, conteggi e idempotenza degli ordini prima del cambio di configurazione e conservare la chiave precedente in un gestore dei segreti fino al completamento della verifica del ripristino.

### Email di prova e durata della campagna

- La scheda **Email di prova** richiede la sessione amministrativa sulla Preview protetta del branch Rewards, `REWARDS_DEMO=true`, `REWARDS_ENABLED=false` e un solo indirizzo di prova in allowlist. Il test usa l'ordine sintetico da 5 kg e dieci codici dimostrativi. Il registro invii è separato da ordini, partecipazioni e coda email ufficiale. **Riprova** riusa la richiesta e la chiave idempotente, entro 23 ore e tre tentativi. L'accettazione da parte di Resend e la consegna al server destinatario sono stati distinti. Il destinatario conferma la ricezione effettiva nella propria casella. Con una chiave Sending access, consultare anche [Resend → Emails](https://resend.com/emails) se l'API non permette di leggere lo stato.
- Il selettore di apertura usa l'ora di Roma e la chiusura si calcola aggiungendo la durata in giorni di calendario. Il valore iniziale è 30 giorni con un obiettivo di 2.000 kg. In caso di cambio d'ora, scegliere un orario valido se quello proposto compare due volte o non esiste. Il comportamento del premio sotto obiettivo è da confermare nel regolamento prima dell'autorizzazione. Il raggiungimento dell'obiettivo o la scadenza avviano la verifica. L'assegnazione richiede l'esito registrato dall'amministratore.
- Per ruotare una credenziale di connessione Neon senza cambiare i dati cifrati, mantenere `REWARDS_DATA_KEY`. Predisporre un nuovo ruolo runtime con gli stessi privilegi limitati, verificare migrazioni e registro con l'URL pooled nuovo, aggiornare solo la Preview del branch e verificare l'accesso online. Revocare il vecchio ruolo e verificare da una nuova connessione che la credenziale precedente venga respinta. Gestire la credenziale diretta delle migrazioni separatamente. Conservare il backup fino alla verifica finale.

## Sequenza di collaudo reale

1. Su Shopify dev creare la variante **Standard 1 kg / STD-1KG** a un prezzo di prova in EUR. In **Settings → Payments** attivare il gateway di test soltanto sullo shop dev. Confermare col comando `rewards:shopify -- check` che `partnerDevelopment=true` e che l'email è leggibile dopo la creazione del primo ordine di prova.
2. Aprire la dashboard protetta. Lasciare #001 in bozza. In **Configurazione e pubblicazione → Duplica** creare #002 per il test. Impostare titolo «COLLAUDO», obiettivo sopra 1 kg, variante dev 1 kg, canale online effettivo restituito dallo shop, apertura futura, chiusura e regolamento fittizio di test. Selezionare per confezione e un'opzione di eccedenza. Caricare immagine e PDF dimostrativi, salvare e programmare solo nell'ambiente protetto. Lo shop, il database e i segreti del test sono separati da quelli ufficiali.
3. Attendere l'apertura. In preview aggiungere 1 kg e pagare tramite gateway di test con email presente nell'allowlist. Verificare Shopify **Orders → ordine → Timeline**. In dashboard **Partecipazioni e riconciliazione**, verificare l'evento `orders/paid` e l'ID. In Vercel scegliere **Schedules → rewards-reconciliation-preview → Run Schedule** se non si vuole attendere. Misurare il passaggio 0 → 1 kg e una partecipazione.
4. Verificare il messaggio ricevuto. Aprire `/it/rewards/tickets`, richiedere il link, eseguire **Run Schedule** se necessario e verificare accesso al proprio codice. Riutilizzare il link per confermare che sia monouso.
5. In Shopify dev **Orders → ordine → Refund** selezionare l'unità e completare il rimborso di test. Controllare `refunds/create`, ritorno a 0 kg e ticket revocato. Ripetere l'esecuzione del worker e verificare che il saldo resti 0.
6. In [Meta Events Manager](https://business.facebook.com/events_manager2/) scegliere il dataset esclusivamente di test → **Test Events**, copiare il codice in `META_TEST_EVENT_CODE`, ridistribuire e aprire la preview dal test browser. Accettare i cookie e fare un nuovo checkout pagato dev. Visitare la pagina di ritorno `/it/reward?sid=...` generata dal checkout se Shopify non ritorna al sito automaticamente. Verificare **Purchase** browser e server, identici SID, valore e valuta. Verificare assenza di Purchase su un ordine pending. Lasciare disattivate le integrazioni native concorrenti sullo shop di test.
7. Dopo il collaudo disabilitare la schedule dalla sua scheda tramite **Disable** e conservare audit, stato delivery e ID Meta in un'area privata. Il test non richiede operazioni sullo shop ufficiale.

## Vincolo framework

Il branch aggiorna Next.js alla patch 14.2.35 della serie esistente. Il provider ha pubblicato correzioni successive che richiedono Next.js 15 o 16. Per questa fase usare la protezione Vercel a monte e soli dati sintetici. Prima di ospitare dati ufficiali, migrare a una release supportata e ripetere il collaudo di checkout, autenticazione e webhook. [Avviso di sicurezza Next.js](https://vercel.com/changelog/next-js-may-2026-security-release)

## Costi da confermare

| Servizio | Riferimento |
| --- | --- |
| Neon | Free $0 per il collaudo entro quota. Launch a consumo, stima tipica pubblicata $15/mese |
| Resend | Free $0 fino a 3.000 email/mese e 100 al giorno. Pro pubblicato $20/mese |
| Vercel | Il piano attuale richiede conferma in **Billing**. Schedules è disponibile in beta, le invocazioni usano la quota di Functions. L'uso commerciale sul piano Hobby deve rispettare i termini del piano |
| Shopify | Grow solo se necessario per accedere al livello 2 su app legacy. Listino Italia consultato $79/mese equivalenti con fatturazione annuale o $105 mensile, verifica prezzo negozio e imposte prima di cambiare |
| PostgreSQL in Italia e relay | Preventivo su regioni, istanza, traffico, backup e piano effettivo. Valutare il relay con il servizio già disponibile |

[Neon Pricing](https://neon.com/pricing) · [Resend Pricing](https://resend.com/pricing) · [Vercel Pricing](https://vercel.com/pricing) · [Shopify Pricing Italia](https://www.shopify.com/it/prezzi)
