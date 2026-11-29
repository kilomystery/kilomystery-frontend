const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync, mkdtempSync, rmdirSync } = require("node:fs");
const { createHmac, createHash, scryptSync } = require("node:crypto");
const path = require("node:path");
const os = require("node:os");
const ts = require("typescript");
const Module = require("node:module");
const { PGlite } = require("@electric-sql/pglite");
const { PGLiteSocketServer } = require("@electric-sql/pglite-socket");
const { NextRequest } = require("next/server");
const root = path.resolve(__dirname, "..");
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(readFileSync(filename,"utf8"), {
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true},
}).outputText,filename);
const originalLoad = Module._load;
let adminAuthenticated = false;

Module._load = function(name, parent, main) {
  if (name === "next/headers") return {
    cookies: () => ({get: name => name === "km_rewards_admin" && adminAuthenticated ? {value:adminAuthenticated} : undefined}),
    headers: () => new Headers(),
  };
  return originalLoad.call(this, name.startsWith("@/") ? path.join(root,name.slice(2)) : name,parent,main);
};
const { database, transaction } = require("../app/lib/rewards/db.ts");
const { campaignConfig, estimate, allocation } = require("../app/lib/rewards/rules.ts");
const { aggregateTicketMode } = require("../app/lib/rewards/aggregate-tickets.ts");
const { defaultPrizeLevels, prizeProgress } = require("../app/lib/rewards/mega.ts");
const { syncOrder, advanceClock } = require("../app/lib/rewards/ledger.ts");
const { participantIds } = require("../app/lib/rewards/registry.ts");
const { digest } = require("../app/lib/rewards/crypto.ts");
const { runCommand, adminCommand } = require("../app/lib/rewards/admin.ts");
const { runWorker } = require("../app/lib/rewards/worker.ts");
const { ticketReceipt } = require("../app/lib/rewards/mail.ts");
const { emailTestAllowed, sendTestEmail, refreshTestEmail, testEmailOverview } = require("../app/lib/rewards/test-email.ts");
const { fromRomeInput, closeInRome, romeInput, campaignPace } = require("../app/lib/rewards/timing.ts");
const webhook = require("../app/api/rewards/webhook/route.ts");
const customer = require("../app/api/rewards/customer/route.ts");
const campaign = require("../app/api/rewards/campaign/route.ts");
const admin = require("../app/api/rewards/admin/route.ts");
const adminSession = require("../app/api/rewards/admin/session/route.ts");
const { checkAdminToken } = require("../app/lib/rewards/admin-session.ts");
const passwordHash = password => `scrypt$${"ef".repeat(16)}$${scryptSync(password,Buffer.from("ef".repeat(16),"hex"),64).toString("hex")}`;
const login = (password, extra={}) => adminSession.POST(new NextRequest(origin+"/api/rewards/admin/session",{
  method:"POST",headers:{origin,host:"localhost:3101","content-type":"application/json",...extra},body:JSON.stringify({password}),
}));
const cron = require("../app/api/rewards/cron/route.ts");
const health = require("../app/api/rewards/health/route.ts");

const origin = "http://localhost:3101";
const id = "e0c79620-315b-4c97-8c9f-29c35e824001";
const standard = ["52045370360146","52045370458450","52045370491218"];
const premium2kg = "52045402603858";
const premium5kg = "52045402669394";
const explorer = "52089141363026";
const orderId = order => `gid://shopify/Order/${order}`;
const now = Date.now();
const minute = 60_000;
const date = offset => new Date(now + offset * minute);
const migration = name => readFileSync(path.join(root,"db/rewards",name),"utf8");
const asLines = (id,quantity=1) => [{variantId:id,quantity}];
const order = (n, lines, changes={}) => ({
  id:orderId(n),name:`#${n}`,createdAt:date(-45),updatedAt:date(-44),paidAt:date(-44),email:"ticket@example.test",
  customerId:"gid://shopify/Customer/1",channel:"297072918529",eligiblePayment:true,allowsIncrease:true,grossCents:9000,netCents:9000,lines,...changes,
});
const rawRequest = (n, event, topic="orders/paid", signature) => {
  const raw = topic === "refunds/create" ? `{"id":3,"order_id":${n}}`
    : topic === "orders/edited" ? `{"order_edit":{"order_id":${n}}}` : `{"admin_graphql_api_id":"${orderId(n)}","id":${n}}`;
  return new Request(origin+"/api/rewards/webhook", {method:"POST",headers:{
    "x-shopify-hmac-sha256":signature ?? createHmac("sha256","fixture-hmac").update(raw).digest("base64"),
    "x-shopify-shop-domain":"rewards-fixture.myshopify.com","x-shopify-topic":topic,"x-shopify-event-id":event,
  },body:raw});
};
const postCustomer = (input, headers={}) => customer.POST(new NextRequest(origin+"/api/rewards/customer",{
  method:"POST",headers:{host:"localhost:3101",origin,"content-type":"application/json",...headers},body:JSON.stringify(input),
}));

test("Rewards persistence, Shopify ingestion, permissions, lifecycle and email", async t => {
  const nativeUrl = process.env.REWARDS_TEST_LOCAL_DATABASE_URL;
  let db, server, temp;
  if (nativeUrl) {
    const url = new URL(nativeUrl);
    assert.ok(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname === "/rewards_fixture");
    const { Client } = require("pg");
    const client = new Client({ connectionString: nativeUrl });
    await client.connect();
    assert.equal((await client.query("SELECT to_regclass('rewards_campaigns') AS table_name")).rows[0].table_name, null);
    db = { query: client.query.bind(client), exec: client.query.bind(client), close: client.end.bind(client) };
  } else {
    db = await PGlite.create();
    temp = mkdtempSync(path.join(os.tmpdir(),"km-rw-"));
    server = new PGLiteSocketServer({db,path:path.join(temp,".s.PGSQL.5432"),maxConnections:12});
    await server.start();
  }
  Object.assign(process.env,{
    VERCEL:"",VERCEL_ENV:"",REWARDS_LOCAL_DEMO:"false",REWARDS_DATABASE_URL:nativeUrl || `postgresql:///postgres?host=${encodeURIComponent(temp)}&user=fixture&sslmode=disable`,
    REWARDS_DATA_KEY:"89".repeat(32),REWARDS_ADMIN:"true",REWARDS_ENABLED:"true",REWARDS_SHOPIFY_NONPRODUCTION:"true",
    REWARDS_PUBLISH:"true",REWARDS_TICKETS:"true",REWARDS_COUNTER:"true",REWARDS_SHOPIFY_WEBHOOK_SECRET:"fixture-hmac",
    REWARDS_SHOPIFY_READ_EMAIL:"true",SHOPIFY_SHOP:"rewards-fixture",SHOPIFY_STORE_DOMAIN:"rewards-fixture.myshopify.com",
    SHOPIFY_ADMIN_ACCESS_TOKEN:"fixture-administration", REWARDS_SITE_URL:origin,
    POPORAMA_ACCESS_PIN:"test-fixture-pin",POPORAMA_SESSION_SECRET:"test-fixture-key".repeat(3), CRON_SECRET:"c".repeat(35),
  });
  const originalFetch = global.fetch;
  let config;
  let poolEnded = false;
  const ledger = () => db.query("SELECT grams,state FROM rewards_campaigns WHERE id=$1",[id]).then(r=>r.rows[0]);
  let count = 0;
  function record(o) {
    const eventId = "test:" + (++count);
    return transaction(async client => {
      await client.query("INSERT INTO rewards_events(id,topic,shopify_id,processed_at) VALUES ($1,'test',$2,now())",[eventId,o.id]);
      await syncOrder(client,eventId,o);
    });
  }
  async function restart(options={}) {
    await db.exec("UPDATE rewards_sync SET watermark=NULL,window_end=NULL,cursor=NULL,last_error=NULL");
    await db.exec("TRUNCATE rewards_movements,rewards_results,rewards_snapshots,rewards_tickets,rewards_orders,rewards_events,rewards_audit,rewards_outbox,rewards_campaigns,rewards_assets CASCADE");
    config = campaignConfig.parse(config);
    await db.query(`INSERT INTO rewards_campaigns(id,edition,config,opens_at,ends_at,authorized_at,state,grams)
      VALUES($1,1,$2,$3,$4,$5,$6,$7)`,[id,{...config,...options.config},
      options.opens ?? date(-60),options.ends ?? date(60),options.state==="draft"?null:date(-70),options.state??"active",options.grams??0]);
  }

  try {
    await db.exec(migration("001_schema.sql"));
    await db.exec(migration("002_edition_001.sql"));
    await db.exec(migration("003_infrastructure.sql"));
    await db.exec(migration("004_test_email.sql"));
    await db.query("INSERT INTO rewards_environment(environment,shop) VALUES ('local',$1)",[process.env.SHOPIFY_STORE_DOMAIN]);
    const seeded = (await db.query("SELECT config,state,grams FROM rewards_campaigns")).rows[0];
    assert.equal(seeded.state,"draft");
    assert.equal(seeded.grams,0);
    assert.equal(seeded.config.goalGrams,2_000_000);
    assert.equal(seeded.config.prize,"iPhone 18 Pro");
    config = {...seeded.config,ticketMode:"per_box",overflow:"include",reviewHours:1};

    await t.test("1 kg, 5 kg, più confezioni, SKU Explorer e aggregazione esplicita", () => {
      for (const [lines, wanted] of [
        [asLines(standard[0]),[1000,1]], [asLines(standard[1]),[5000,10]],
        [[...asLines(standard[1],2),...asLines(standard[0])],[11000,21]],
        [[{variantId:"",sku:"EXP-15KG",quantity:1}],[15000,50]],
      ]) {
        const result=estimate(config,lines);
        assert.deepEqual([result.grams,result.tickets],wanted);
      }
      assert.equal(estimate({...config,ticketMode:"combined_weight"},asLines(standard[1],2)).tickets,30);
      assert.deepEqual(allocation(5000,10,2000,"prorate_tickets"),{grams:2000,tickets:4});
    });

    await t.test("Ordini fuori campagna, POS, test, non pagati e non aderenti", async () => {
      await restart();
      for (const item of [
        order(101,asLines(standard[0]),{eligiblePayment:false}),
        order(102,asLines(standard[1]),{allowsIncrease:false}),
        order(103,asLines(standard[1]),{channel:"pos"}),
        order(104,asLines(standard[1]),{createdAt:date(-65)}),
        order(105,asLines("123456")),
      ]) await record(item);
      assert.equal((await ledger()).grams,0);
      assert.equal((await db.query("SELECT count(*)::int AS n FROM rewards_orders")).rows[0].n,0);
    });

    await t.test("HMAC, duplicati, ID oltre precisione JS e accesso cron", async () => {
      assert.equal((await webhook.POST(rawRequest(100,"bad","orders/paid","bad"))).status,401);
      assert.equal((await webhook.POST(rawRequest("9007199254740999","refund1","refunds/create"))).status,202);
      assert.equal((await webhook.POST(rawRequest("9007199254740999","refund1","refunds/create"))).status,202);
      assert.deepEqual((await db.query("SELECT shopify_id FROM rewards_events WHERE id LIKE 'webhook:%'")).rows,
        [{shopify_id:orderId("9007199254740999")}]);
      assert.equal((await cron.GET(new Request(origin))).status,401);
    });

    await t.test("Eventi Shopify sintetici, fasce esatte, Explorer misto, rimborsi e contatore pubblico", async () => {
      await restart({config:{ticketMode:"combined_weight"}});
      process.env.REWARDS_SHOPIFY_VARIANT_IDS="true";
      const money = amount => ({shopMoney:{amount,currencyCode:"EUR"}});
      const snapshots = new Map();
      const fixture = (n, lines, overrides={}) => ({
        id:orderId(n),name:`#${n}`,createdAt:date(-45).toISOString(),updatedAt:date(-44).toISOString(),
        cancelledAt:null,email:"phase5@example.test",sourceName:"297072918529",test:false,displayFinancialStatus:"PAID",
        totalReceivedSet:money("90.00"),totalRefundedSet:money("0.00"),customer:null,
        transactions:[{status:"SUCCESS",kind:"SALE",processedAt:date(-44).toISOString()}],
        lineItems:{nodes:lines.map(line=>({variant:{id:`gid://shopify/ProductVariant/${line.variantId}`},
          currentQuantity:line.quantity})),pageInfo:{hasNextPage:false}},
        ...overrides,
      });
      const orderStats = async n => {
        const {rows:[row]}=await db.query(`SELECT o.grams,
          (SELECT count(*)::int FROM rewards_tickets t WHERE t.shopify_id=o.shopify_id AND t.status='provisional') active,
          (SELECT count(*)::int FROM rewards_tickets t WHERE t.shopify_id=o.shopify_id AND t.status='revoked') revoked
          FROM rewards_orders o WHERE o.shopify_id=$1`,[orderId(n)]);
        return row;
      };
      const view = async () => (await (await campaign.GET()).json()).campaign;
      global.fetch=async (url, options) => {
        assert.match(url,/^https:\/\/rewards-fixture\.myshopify\.com\/admin\//);
        const {query,variables}=JSON.parse(options.body);
        if (query.includes("RewardsReconcile")) return Response.json({data:{orders:{nodes:[],pageInfo:{hasNextPage:false,endCursor:null}}}});
        assert.ok(query.includes("variant { id }"));
        assert.ok(snapshots.has(variables.id));
        return Response.json({data:{order:snapshots.get(variables.id)}});
      };
      try {
        const cases=[
          [601,asLines(standard[0]),1000,1], [602,asLines(standard[1]),5000,10],
          [603,asLines(standard[2]),10000,30], [604,asLines(standard[1],2),10000,30],
          [605,[...asLines(standard[0]),...asLines(premium2kg)],3000,5],
          [606,asLines(explorer),15000,50],
          [607,[...asLines(explorer),...asLines(premium5kg)],20000,60],
        ];
        for (const [n,lines] of cases) snapshots.set(orderId(n),fixture(n,lines));
        for (const [n,,grams,tickets] of cases) {
          assert.equal((await webhook.POST(rawRequest(n,`p5-paid-${n}`))).status,202);
          await runWorker();
          assert.deepEqual(await orderStats(n),{grams,active:tickets,revoked:0},`ordine ${n}`);
        }
        for (const [n,overrides] of [
          [608,{createdAt:date(-65).toISOString()}],
          [609,{displayFinancialStatus:"PENDING",transactions:[]}],
          [610,{test:true}],
          [611,{}],
        ]) {
          snapshots.set(orderId(n),fixture(n,asLines(n===611?"456123":standard[0]),overrides));
          assert.equal((await webhook.POST(rawRequest(n,`p5-ineligible-${n}`))).status,202);
        }
        assert.equal((await webhook.POST(rawRequest(601,"p5-paid-601"))).status,202);
        assert.equal((await webhook.POST(rawRequest(601,"p5-paid-601-replay","orders/updated"))).status,202);
        await runWorker();
        for (const n of [608,609,610,611]) assert.equal(await orderStats(n),undefined);
        const afterSales=await view();
        assert.deepEqual([afterSales.grams,afterSales.remaining,afterSales.percent,afterSales.state],[64000,1936000,3.2,"active"]);
        assert.ok(!JSON.stringify(afterSales).includes("phase5@example.test"));
        assert.equal(afterSales.config,undefined);
        assert.equal((await db.query("SELECT count(*)::int AS n FROM rewards_movements WHERE shopify_id=$1",[orderId(601)])).rows[0].n,1);
        assert.equal((await db.query("SELECT count(*)::int AS n FROM rewards_events WHERE id LIKE 'webhook:p5-paid-601:%'")).rows[0].n,1);

        snapshots.set(orderId(604),fixture(604,asLines(standard[1]),{updatedAt:date(-43).toISOString(),
          displayFinancialStatus:"PARTIALLY_REFUNDED",totalRefundedSet:money("45.00")}));
        assert.equal((await webhook.POST(rawRequest(604,"p5-partial","refunds/create"))).status,202);
        await runWorker();
        assert.deepEqual(await orderStats(604),{grams:5000,active:10,revoked:20});
        assert.equal((await view()).grams,59000);
        snapshots.set(orderId(604),fixture(604,[],{updatedAt:date(-42).toISOString(),
          displayFinancialStatus:"REFUNDED",totalRefundedSet:money("90.00")}));
        assert.equal((await webhook.POST(rawRequest(604,"p5-full","refunds/create"))).status,202);
        await runWorker();
        assert.deepEqual(await orderStats(604),{grams:0,active:0,revoked:30});
        assert.equal((await view()).grams,54000);
        assert.equal((await db.query("SELECT count(*)::int AS n FROM rewards_audit WHERE action='shopify_order_synced'")).rows[0].n,9);
        assert.equal((await db.query("SELECT count(*)::int AS n FROM rewards_outbox WHERE sent_at IS NOT NULL")).rows[0].n,0);
      } finally {
        delete process.env.REWARDS_SHOPIFY_VARIANT_IDS;
        global.fetch=originalFetch;
      }
    });

    await t.test("Flusso Shopify sandbox simulato: test order, annullamento e recupero senza webhook", async () => {
      await restart({config:{prizeLevels:defaultPrizeLevels,goalGrams:2_000_000,ticketMode:"combined_weight"}});
      Object.assign(process.env,{VERCEL_ENV:"preview",REWARDS_PREVIEW_SHOP_DOMAIN:process.env.SHOPIFY_STORE_DOMAIN,
        REWARDS_SHOPIFY_ADMIN_TOKEN:"mock-dev-token",REWARDS_SHOPIFY_VARIANT_IDS:"true",REWARDS_EMAIL:"false",
        REWARDS_ENABLED:"false",REWARDS_SANDBOX_RUN:"true",VERCEL_GIT_COMMIT_REF:"feature/kilomystery-rewards",
        REWARDS_PREVIEW_DATABASE_URL:"postgresql://fixture@host.invalid/rewards_shopify_sandbox",
        REWARDS_SITE_URL:"https://rewards-sandbox.vercel.app",REWARDS_SANDBOX_EMAIL_CAPTURE:"true",
        REWARDS_PREVIEW_EMAIL_ALLOWLIST:"sandbox@example.test"});
      const at = offset => date(offset).toISOString();
      const money = amount => ({shopMoney:{amount,currencyCode:"EUR"}});
      let cancelled=false;
      let ShopifyReads=0;
      global.fetch=async (url,options) => {
        assert.equal(new URL(url).hostname,"rewards-fixture.myshopify.com");
        const {query,variables}=JSON.parse(options.body);
        if (query.includes("RewardsReconcile")) return Response.json({data:{orders:{
          nodes:[{id:orderId(621),updatedAt:at(-40)},{id:orderId(622),updatedAt:at(-39)}],
          pageInfo:{hasNextPage:false,endCursor:null},
        }}});
        ShopifyReads++;
        const revoked=cancelled && variables.id===orderId(621);
        const order={id:variables.id,name:"#sandbox",createdAt:at(-45),updatedAt:at(revoked?-40:-44),
          cancelledAt:revoked?at(-40):null,email:"sandbox@example.test",sourceName:"297072918529",
          test:variables.id!==orderId(623),displayFinancialStatus:revoked?"REFUNDED":"PAID",
          totalReceivedSet:money("15.00"),totalRefundedSet:money(revoked?"15.00":"0.00"),
          transactions:[{status:"SUCCESS",kind:"SALE",processedAt:at(-44)}],
          lineItems:{nodes:[{variant:{id:`gid://shopify/ProductVariant/${standard[0]}`},currentQuantity:1}],
            pageInfo:{hasNextPage:false}},
        };
        return Response.json({data:{order}});
      };
      try {
        assert.equal((await webhook.POST(rawRequest(621,"sandbox-paid"))).status,202);
        assert.equal((await webhook.POST(rawRequest(621,"sandbox-paid"))).status,202);
        assert.equal((await webhook.POST(rawRequest(623,"sandbox-real-order-excluded"))).status,202);
        // The first run has no reconciliation discoveries.
        const fetchFixture=global.fetch;
        global.fetch=async (url,options) => {
          if (JSON.parse(options.body).query.includes("RewardsReconcile"))
            return Response.json({data:{orders:{nodes:[],pageInfo:{hasNextPage:false,endCursor:null}}}});
          return fetchFixture(url,options);
        };
        await runWorker();
        assert.equal((await ledger()).grams,1000);
        assert.equal(ShopifyReads,2);
        assert.equal((await db.query("SELECT count(*)::int AS n FROM rewards_outbox WHERE payload->>'sandboxCaptured'='true' AND sent_at IS NULL")).rows[0].n,1);
        global.fetch=fetchFixture;
        cancelled=true;
        assert.equal((await webhook.POST(rawRequest(621,"sandbox-cancel","orders/cancelled"))).status,202);
        await runWorker();
        const {rows}=await db.query("SELECT shopify_id,grams FROM rewards_orders ORDER BY shopify_id");
        assert.deepEqual(rows,[{shopify_id:orderId(621),grams:0},{shopify_id:orderId(622),grams:1000}]);
        assert.equal((await db.query("SELECT count(*)::int AS n FROM rewards_audit WHERE detail->>'topic'='orders/cancelled' AND detail->>'cancelled'='true'")).rows[0].n,1);
        assert.equal((await db.query("SELECT count(*)::int AS n FROM rewards_events WHERE topic='reconciliation' AND processed_at IS NOT NULL")).rows[0].n,2);
      } finally {
        global.fetch=originalFetch;
        process.env.VERCEL_ENV="";
        process.env.REWARDS_ENABLED="true";
        process.env.REWARDS_SITE_URL=origin;
        for(const name of ["REWARDS_PREVIEW_SHOP_DOMAIN","REWARDS_SHOPIFY_ADMIN_TOKEN","REWARDS_SHOPIFY_VARIANT_IDS","REWARDS_EMAIL",
          "REWARDS_SANDBOX_RUN","REWARDS_PREVIEW_DATABASE_URL","REWARDS_SANDBOX_EMAIL_CAPTURE","REWARDS_PREVIEW_EMAIL_ALLOWLIST","VERCEL_GIT_COMMIT_REF"])
          delete process.env[name];
      }
    });

    await t.test("I riferimenti obbligatori e il preavviso bloccano l’autorizzazione Mega", async () => {
      await restart({opens:date(60),ends:date(60+30*24*60),state:"draft",config:{
        prizeLevels:defaultPrizeLevels,goalGrams:2_000_000,durationDays:30,
      }});
      assert.equal(adminCommand.safeParse({action:"save",edition:2,opensAt:null,endsAt:null,
        config:{...config,rules:{...config.rules,date:"2026-02-30"}}}).success,false);
      const activate=()=>runCommand({action:"authorize",id,reference:"Protocollo di collaudo interno",confirmed:true});
      await assert.rejects(activate(),/validazione legale/);
      process.env.REWARDS_MEGA_LEGAL_APPROVED="true";
      try {
        await assert.rejects(activate(),/cauzione/);
        await db.query(`UPDATE rewards_campaigns SET config=config || $2::jsonb WHERE id=$1`,[id,{
          rules:{...config.rules,date:romeInput(new Date()).slice(0,10)},
          compliance:{filingReference:"CO1 demo",filingDate:romeInput(new Date()).slice(0,10),guaranteeReference:"demo",
            reviewReference:"demo",hostingReference:"demo",fiscalReference:"demo"},
        }]);
        await assert.rejects(activate(),/15 giorni/);
        assert.deepEqual(await ledger(),{grams:0,state:"draft"});
        const dated = closeInRome(new Date(), -20);
        const opensAt = closeInRome(new Date(), 3);
        const { PDFDocument } = require("pdf-lib");
        const pdf = await PDFDocument.create();
        pdf.addPage().drawText("PDF sintetico: regolamento di collaudo");
        process.env.REWARDS_ADMIN_PASSWORD_HASH=passwordHash("temporary-fixture-passphrase");
        const auth=await login("temporary-fixture-passphrase");
        assert.equal(auth.status,200);
        adminAuthenticated=auth.headers.get("set-cookie").split(";")[0].split("=")[1];
        let assets;
        try {
          const upload=async (content,type,filename)=>{
            const form=new FormData();
            form.set("asset",new Blob([content],{type}),filename);
            const response=await admin.POST(new Request(origin+"/api/rewards/admin",{method:"POST",body:form}));
            assert.equal(response.status,200);
            return response.json();
          };
          assets={
            pdf:await upload(await pdf.save(),"application/pdf","fixture.pdf"),
            image:await upload(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y+9oLUAAAAASUVORK5CYII=","base64"),"image/png","fixture.png"),
          };
        } finally {
          adminAuthenticated=false;
        }
        const {rows:[draft]}=await db.query("SELECT config FROM rewards_campaigns WHERE id=$1",[id]);
        const dateField=romeInput(dated).slice(0,10);
        const validConfig={...draft.config,ticketMode:aggregateTicketMode,description:"Campagna interna di test",rules:{
          version:"fixture-valid",date:dateField,url:assets.pdf.url,sha256:"a".repeat(64),
        },compliance:{...draft.config.compliance,filingDate:dateField},
        prizeLevels:defaultPrizeLevels.map(level=>({...level,valueCents:100,costCents:100,image:assets.image.url}))};
        await runCommand({action:"save",id,edition:1,config:validConfig,opensAt,endsAt:null});
        await assert.rejects(runCommand({action:"save",id,edition:1,config:{...validConfig,ticketMode:"combined_weight"},
          opensAt,endsAt:null}),/formula ticket/);
        await assert.rejects(activate(),/impronta/);
        await runCommand({action:"save",id,edition:1,config:{...validConfig,rules:{...validConfig.rules,sha256:assets.pdf.sha256}},
          opensAt,endsAt:null});
        await activate();
        assert.equal((await ledger()).state,"scheduled");
        await assert.rejects(runCommand({action:"save",id,edition:1,config:validConfig,opensAt,endsAt:null}),/bloccata/);
      } finally {
        delete process.env.REWARDS_MEGA_LEGAL_APPROVED;
      }
    });

    await t.test("Modifica, rimborso parziale e totale, annullamento e consegna fuori sequenza", async () => {
      await restart();
      await record(order(201,asLines(standard[1],2)));
      assert.equal((await ledger()).grams,10000);
      await record(order(201,asLines(standard[1]),{updatedAt:date(-43),netCents:4500}));
      await record(order(201,asLines(standard[1],2)));
      assert.equal((await ledger()).grams,5000);
      await record(order(201,[...asLines(standard[1]),...asLines(standard[0])],{updatedAt:date(-42)}));
      assert.equal((await ledger()).grams,6000);
      await record(order(201,[],{updatedAt:date(-41),eligiblePayment:false,netCents:0}));
      assert.equal((await ledger()).grams,0);
      await record(order(202,asLines(standard[0])));
      await record(order(202,asLines(standard[0]),{updatedAt:date(-40),eligiblePayment:false}));
      assert.equal((await ledger()).grams,0);
      const {rows:[tickets]} = await db.query("SELECT count(DISTINCT code)::int AS unique,count(*)::int AS total,count(*) FILTER(WHERE status='revoked')::int AS revoked FROM rewards_tickets");
      assert.deepEqual(tickets,{unique:22,total:22,revoked:22});
      await assert.rejects(db.query("UPDATE rewards_movements SET grams_delta=999"));
    });

    await t.test("Extra escluso dai ticket, peso e quantità residue conservati", async () => {
      const extra = {label:"Extra 1 kg",sku:"UP-STD-1KG",grams:1000,ticketKey:"1000",ticketExcluded:true};
      const extraId = "52089042993490";
      await restart({config:{variants:{...config.variants,[extraId]:extra},ticketMode:aggregateTicketMode,
        rules:{...config.rules,version:"bozza-12"}}});
      const active = async n => (await db.query(`SELECT count(*)::int AS n FROM rewards_tickets
        WHERE shopify_id=$1 AND status='provisional'`,[orderId(n)])).rows[0].n;
      await record(order(220,[...asLines(premium5kg),{variantId:"",sku:"UP-STD-1KG",quantity:1}]));
      assert.equal((await ledger()).grams,6000);
      assert.equal(await active(220),10);
      await record(order(220,asLines(premium5kg),{updatedAt:date(-43),netCents:6800}));
      assert.equal((await ledger()).grams,5000);
      assert.equal(await active(220),10);
      await record(order(220,[],{updatedAt:date(-42),netCents:0,eligiblePayment:false}));
      assert.equal((await ledger()).grams,0);
      assert.equal(await active(220),0);
      await record(order(221,asLines(premium5kg)));
      await record(order(222,asLines(premium2kg)));
      assert.equal((await ledger()).grams,7000);
      assert.deepEqual([await active(221),await active(222)],[10,3]);
      await record(order(223,[...asLines(premium5kg,2),...asLines(extraId)]));
      assert.equal(await active(223),30);
      await record(order(223,[...asLines(premium5kg),...asLines(extraId)],{updatedAt:date(-43),netCents:8000}));
      assert.equal(await active(223),10);
      const {rows: [result]} = await db.query(`SELECT count(*)::int AS revoked,
        count(*) FILTER (WHERE rule_version='bozza-12')::int AS versioned FROM rewards_tickets
        WHERE shopify_id=$1 AND status='revoked'`,[orderId(223)]);
      assert.deepEqual(result,{revoked:20,versioned:20});
      await assert.rejects(runCommand({action:"save",id,edition:1,opensAt:null,endsAt:null,config}),/bloccata/);
    });

    await t.test("2.000 kg esatti, concorrenza e configurazione eccedenze", async () => {
      await restart({grams:1_999_000});
      if (nativeUrl) {
        await Promise.all([record(order(301,asLines(standard[1]))),record(order(302,asLines(standard[1])))]);
      } else {
        await record(order(301,asLines(standard[1])));
        await record(order(302,asLines(standard[1])));
      }
      assert.deepEqual(await ledger(),{grams:2_004_000,state:"goal_reached"});
      assert.equal((await db.query("SELECT count(*)::int AS n FROM rewards_orders")).rows[0].n,1);
      assert.equal((await db.query("SELECT count(*)::int AS n FROM rewards_tickets WHERE status='provisional'")).rows[0].n,10);
      await restart({grams:1_999_000,config:{overflow:"include"}});
      await record(order(303,asLines(standard[1])));
      assert.equal((await ledger()).grams,2_004_000);
      await restart({grams:1_999_000,config:{overflow:"prorate_tickets"}});
      await record(order(304,asLines(standard[1])));
      assert.equal((await ledger()).grams,2_000_000);
      assert.equal((await db.query("SELECT count(*)::int AS n FROM rewards_tickets")).rows[0].n,2);
      await record(order(304,[],{updatedAt:date(-39),eligiblePayment:false,netCents:0}));
      assert.deepEqual(await ledger(),{grams:1_999_000,state:"goal_reached"});
    });

    await t.test("Mega oltre 2.000 kg, rimborso, scadenza e montepremi congelato", async () => {
      const opening = date(-300);
      const paid = date(-160);
      await restart({opens:opening, ends:date(-90), grams:1_990_000, config:{
        prizeLevels:defaultPrizeLevels, goalGrams:2_000_000, durationDays:30,
      }});
      await record(order(410,asLines(standard[2],201),{createdAt:date(-180),paidAt:paid,updatedAt:paid}));
      assert.deepEqual(await ledger(),{grams:4_000_000,state:"active"});
      assert.equal(prizeProgress(defaultPrizeLevels,(await ledger()).grams).current.key,"iphone");
      assert.equal((await db.query("SELECT count(*)::int AS n FROM rewards_tickets")).rows[0].n,6030);
      await transaction(advanceClock);
      assert.equal((await ledger()).state,"verification");
      await record(order(410,[],{createdAt:date(-180),paidAt:paid,updatedAt:date(-70),eligiblePayment:false,netCents:0}));
      assert.deepEqual(await ledger(),{grams:1_990_000,state:"verification"});
      assert.equal(prizeProgress(defaultPrizeLevels,(await ledger()).grams).current.key,"ps5");
      await db.query("UPDATE rewards_sync SET watermark=$1",[date(-10)]);
      await assert.rejects(runCommand({action:"freeze",id,reference:"Verbale Mega dimostrativo"}), /totali/);
    });

    await t.test("Consolidamento Mega, identità collegate, esportazioni e riserve", async () => {
      const datePast = date(-160);
      await restart({opens:date(-300),ends:date(-90),config:{
        prizeLevels:defaultPrizeLevels, goalGrams:2_000_000, durationDays:30,
        rules:{version:"fixture-v3",date:"2026-01-20",url:"/fixture.pdf",sha256:"a".repeat(64)},
      }});
      const times={createdAt:date(-180),paidAt:datePast,updatedAt:datePast};
      await record(order(411,asLines(standard[1],2),times));
      await record(order(412,asLines(standard[0]),{...times,customerId:null}));
      await record(order(413,asLines(standard[0]),{...times,customerId:"gid://shopify/Customer/3",email:"other@example.test"}));
      await record(order(414,asLines(standard[0]),{...times,customerId:null,email:null}));
      await transaction(advanceClock);
      await record(order(411,asLines(standard[1]),{...times,updatedAt:date(-70),netCents:4500}));
      await db.query("UPDATE rewards_sync SET watermark=$1",[date(-10)]);
      await assert.rejects(runCommand({action:"freeze",id,reference:"Verbale Mega dimostrativo"}),/identità/);
      await record(order(414,[],{...times,updatedAt:date(-69),customerId:null,email:null,eligiblePayment:false,netCents:0}));
      const identities=await participantIds(db,id);
      assert.equal(identities.participants,2);
      assert.equal(identities.ids.get(orderId(411)),identities.ids.get(orderId(412)));
      await runCommand({action:"freeze",id,reference:"Verbale Mega dimostrativo"});
      const {rows:[snapshot]} = await db.query("SELECT body,sha256 FROM rewards_snapshots");
      const report=JSON.parse(snapshot.body);
      assert.equal(digest(snapshot.body),snapshot.sha256);
      assert.equal(report.schema,3);
      assert.equal(report.campaign.grams,7000);
      assert.equal(report.campaign.finalPrize.key,"airpods");
      assert.equal(report.reconciliation.participants,2);
      assert.equal(report.tickets.filter(ticket=>ticket.status==="valid").length,12);
      assert.ok(report.tickets.every(ticket => ticket.ruleVersion==="fixture-v3"));
      await record(order(411,[],{...times,updatedAt:date(-40),eligiblePayment:false,netCents:0}));
      assert.deepEqual(await ledger(),{grams:7000,state:"closed"});
      assert.equal((await db.query("SELECT count(*)::int AS n FROM rewards_audit WHERE action='shopify_after_freeze'")).rows[0].n,1);
      const ticket = n => report.tickets.find(ticket=>ticket.status==="valid" && ticket.orderId===orderId(n)).code;
      const result = (n,role) => runCommand({action:"result",id,code:ticket(n),role,reference:"Verbale Mega di collaudo",
        acceptedAt:null,deliveredAt:null,publicName:null});
      await result(411,"winner");
      await assert.rejects(result(412,"reserve"),/già registrata/);
      await result(413,"reserve");
      await assert.rejects(result(413,"winner"),/già raggiunto/);
      await result(411,"withdrawn");
      await result(413,"winner");
      assert.equal((await ledger()).state,"awarded");
      process.env.REWARDS_ADMIN_PASSWORD_HASH=passwordHash("temporary-fixture-passphrase");
      const loginResponse=await login("temporary-fixture-passphrase");
      assert.equal(loginResponse.status,200);
      adminAuthenticated=loginResponse.headers.get("set-cookie").split(";")[0].split("=")[1];
      try {
        const get = format => admin.GET(new Request(origin+`/api/rewards/admin?id=${id}&export=${format}`));
        const valid=await get("valid"), orders=await get("orders"), reconciliation=await get("reconciliation");
        assert.deepEqual([valid.status,orders.status,reconciliation.status],[200,200,200]);
        assert.equal(valid.headers.get("X-Rewards-SHA256"),snapshot.sha256);
        assert.equal((await valid.text()).split("\r\n").length,13);
        const csv=await orders.text();
        assert.equal(csv.split("\r\n").length,4);
        assert.match(csv,/fixture-v3.*2026-01-20/);
        assert.ok(!csv.includes("example.test"));
        const sync=await reconciliation.json();
        assert.equal(sync.integrity.consistent,true);
        assert.equal(sync.orders.length,4);
      } finally {
        adminAuthenticated=false;
      }
    });

    await t.test("Scadenza, freeze, snapshot e risultato ufficiale", async () => {
      await restart({opens:date(-300),ends:date(-90),config:{rules:{version:"fixture-v1",url:"/fixture.pdf",sha256:""}}});
      await transaction(advanceClock);
      assert.equal((await ledger()).state,"verification");
      await record(order(401,asLines(explorer),{createdAt:date(-180),paidAt:date(-160),updatedAt:date(-160),returnPending:true}));
      await record(order(402,asLines(explorer),{createdAt:date(-120),paidAt:date(-85),updatedAt:date(-85)}));
      assert.equal((await ledger()).grams,15000);
      await assert.rejects(runCommand({action:"freeze",id,reference:"Verbale di prova standard"}));
      await db.query("UPDATE rewards_sync SET watermark=$1",[date(-10)]);
      await assert.rejects(runCommand({action:"freeze",id,reference:"Verbale di prova standard"}), /resi in corso/);
      await record(order(401,asLines(explorer),{createdAt:date(-180),paidAt:date(-160),updatedAt:date(-60),returnPending:false}));
      await runCommand({action:"freeze",id,reference:"Verbale di prova standard"});
      const {rows:[snapshot]} = await db.query("SELECT body,sha256 FROM rewards_snapshots");
      assert.equal(digest(snapshot.body),snapshot.sha256);
      const ticket=JSON.parse(snapshot.body).tickets[0];
      assert.equal(ticket.status,"valid");
      await runCommand({action:"result",id,code:ticket.code,role:"winner",reference:"Esito ufficiale di test",
        acceptedAt:date(-5),deliveredAt:date(-1),publicName:"Nome dimostrativo"});
      assert.equal((await ledger()).state,"awarded");
      await record(order(401,[],{eligiblePayment:false}));
      assert.equal((await ledger()).grams,15000);
      await assert.rejects(db.query("UPDATE rewards_campaigns SET config='{}' WHERE id=$1",[id]));
    });

    await t.test("Protezione dashboard, campagna spenta e assenza di dati riservati pubblici", async () => {
      assert.equal((await admin.GET(new Request(origin+"/api/rewards/admin"))).status,401);
      assert.equal((await admin.POST(new Request(origin+"/api/rewards/admin",{method:"POST",body:"{}"}))).status,401);
      assert.equal((await customer.GET(new NextRequest(origin+"/api/rewards/customer?email=ticket@example.test"))).status,401);
      assert.equal((await postCustomer({action:"request",email:"ticket@example.test"},{origin:"https://other.test"})).status,403);
      let response=await campaign.GET();
      assert.equal(response.status,200);
      const shared=(await response.json()).campaign;
      assert.equal(shared.grams,15000);
      assert.equal(shared.state,"awarded");
      assert.equal(shared.config,undefined);
      process.env.REWARDS_PUBLISH="false";
      assert.deepEqual(await (await campaign.GET()).json(),{campaign:null});
      process.env.REWARDS_PUBLISH="true";
      assert.equal(adminCommand.safeParse({action:"authorize",id,confirmed:false,reference:"Verbale di esempio"}).success,false);
    });

    await t.test("Ordine Shopify autorevole, email con retry stabile e magic link monouso", async () => {
      await restart();
      Object.assign(process.env,{REWARDS_EMAIL:"true",RESEND_API_KEY:"re_fixture",REWARDS_EMAIL_FROM:"rewards@example.test"});
      let shouldFail=true;
      const emails=[];
      let reads=0;
      let shopifyUnavailable=true;
      global.fetch=async (url,options) => {
        if (url==="https://api.resend.com/emails") {
          emails.push([options.headers["Idempotency-Key"],options.body]);
          return new Response(null,{status:shouldFail ? 503:200});
        }
        assert.match(url,/rewards-fixture\.myshopify\.com\/admin\/api\/2026-07/);
        const {query,variables}=JSON.parse(options.body);
        if (query.includes("RewardsReconcile")) return Response.json({data:{orders:{nodes:[],pageInfo:{hasNextPage:false,endCursor:null}}}});
        assert.equal(variables.id,orderId(501));
        reads++;
        if (shopifyUnavailable) return new Response(null,{status:503});
        const money=amount=>({shopMoney:{amount,currencyCode:"EUR"}});
        return Response.json({data:{order:{
          id:orderId(501),name:"#501",createdAt:date(-45).toISOString(),updatedAt:date(-44).toISOString(),
          cancelledAt:null,email:"ticket@example.test",sourceName:"297072918529",test:false,displayFinancialStatus:"PAID",
          totalReceivedSet:money("90.00"),totalRefundedSet:money("0.00"),customer:{id:"gid://shopify/Customer/501"},
          transactions:[{status:"SUCCESS",kind:"SALE",processedAt:date(-44).toISOString()}],
          lineItems:{nodes:[{sku:"STD-5KG",currentQuantity:1}],pageInfo:{hasNextPage:false}},
        }}});
      };
      assert.equal((await webhook.POST(rawRequest(501,"paid-order"))).status,202);
      await runWorker();
      assert.equal((await ledger()).grams,0);
      assert.equal((await db.query("SELECT attempts FROM rewards_events WHERE last_error IS NOT NULL")).rows[0].attempts,1);
      shopifyUnavailable=false;
      await db.query("UPDATE rewards_events SET retry_at=now() WHERE last_error IS NOT NULL");
      await runWorker();
      assert.equal((await ledger()).grams,5000);
      assert.equal(emails.length,1);
      await db.query("UPDATE rewards_outbox SET retry_at=now() WHERE last_error IS NOT NULL");
      shouldFail=false;
      await runWorker();
      assert.equal(reads,2);
      assert.equal(emails.length,2);
      assert.deepEqual(emails[0],emails[1]);
      assert.match(JSON.parse(emails[1][1]).html,/KM-[A-F0-9]{32}/);
      assert.match(JSON.parse(emails[1][1]).html,/Peso utile dell’ordine/);
      assert.match(JSON.parse(emails[1][1]).html,/Provvisorio/);
      assert.equal((await postCustomer({action:"request",email:"absent@example.test"})).status,202);
      assert.equal((await postCustomer({action:"request",email:"ticket@example.test"})).status,202);
      await runWorker();
      assert.equal(emails.length,3);
      const access = /accesso#([\w-]{32})/.exec(JSON.parse(emails[2][1]).html)[1];
      const result = await postCustomer({action:"redeem",token:access});
      assert.equal(result.status,200);
      assert.equal((await postCustomer({action:"redeem",token:access})).status,401);
      const cookie=result.headers.get("set-cookie").split(";")[0];
      const ticketResponse=await customer.GET(new NextRequest(origin+"/api/rewards/customer?email=absent@example.test",{headers:{cookie}}));
      const tickets=(await ticketResponse.json()).tickets;
      assert.equal(tickets.length,10);
      assert.ok(tickets.every(ticket=>ticket.order_name==="#501" && ticket.status==="provisional"));
      assert.equal((await postCustomer({action:"logout"},{cookie})).status,200);
      assert.equal((await customer.GET(new NextRequest(origin+"/api/rewards/customer",{headers:{cookie}}))).status,401);
    });

    await t.test("Autorizzazione vincolata a file immutabili, validazione e sessione amministrativa",async () => {
      await restart({state:"draft",opens:date(90),ends:date(120)});
      await assert.rejects(runCommand({action:"authorize",id,reference:"Procedura di test",confirmed:true}));
      const password="fixture-security-sixteen-characters";
      process.env.REWARDS_ADMIN_PASSWORD_HASH=passwordHash(password);
      const loggedIn=await login(password);
      assert.equal(loggedIn.status,200);
      assert.match(loggedIn.headers.get("set-cookie"),/HttpOnly; SameSite=strict/i);
      adminAuthenticated=loggedIn.headers.get("set-cookie").split(";")[0].split("=")[1];
      const dashboard=await admin.GET(new Request(origin+"/api/rewards/admin"));
      assert.equal(dashboard.status,200);
      assert.equal((await dashboard.json()).selected.state,"draft");
      const hash = value => createHash("sha256").update(value).digest("hex");
      const pdf = Buffer.from("%PDF-1.7 fixture");
      const png = Buffer.from("89504e470d0a1a0a","hex");
      for (const [file,ext,type] of [[pdf,"pdf","application/pdf"],[png,"png","image/png"]]) {
        await db.query("INSERT INTO rewards_assets(name,type,sha256,body) VALUES($1,$2,$3,$4)",[`${hash(file)}.${ext}`,type,hash(file),file]);
      }
      const configured={...config,description:"Campagna per collaudo",prizeValueCents:150000,images:[`/api/rewards/assets/${hash(png)}.png`],
        rules:{version:"test-v1",url:`/api/rewards/assets/${hash(pdf)}.pdf`,sha256:hash(pdf)}};
      await runCommand({action:"save",id,edition:1,config:configured,opensAt:date(90),endsAt:date(120)});
      await assert.rejects(runCommand({action:"authorize",id,reference:"Procedura di test",confirmed:true}), /gestione del premio/);
      await runCommand({action:"save",id,edition:1,config:{...configured,prizeGuarantee:"guaranteed",durationDays:30},opensAt:date(90),endsAt:null});
      await runCommand({action:"authorize",id,reference:"Procedura di test",confirmed:true});
      assert.equal((await ledger()).state,"scheduled");
      const saved = (await db.query("SELECT opens_at,ends_at,config FROM rewards_campaigns WHERE id=$1",[id])).rows[0];
      assert.equal(+saved.ends_at,+closeInRome(saved.opens_at,30));
      assert.equal(saved.config.prizeGuarantee,"guaranteed");
      await assert.rejects(runCommand({action:"save",id,edition:1,config:configured,opensAt:date(90),endsAt:date(120)}));
    });
    await t.test("Email di prova isolata con retry idempotente e stato del provider",async () => {
      const saved = { ...process.env };
      const sendId = "df05fa48-1a45-41bf-8140-1712b11232a0";
      const provider = "8e162ae2-88eb-466e-be8a-ae486c1511d6";
      const requests = [];
      try {
        Object.assign(process.env,{VERCEL_ENV:"preview",VERCEL_GIT_COMMIT_REF:"feature/kilomystery-rewards",REWARDS_DEMO:"true",REWARDS_ENABLED:"false",
          REWARDS_RESEND_API_KEY:"fixture-only",REWARDS_EMAIL_FROM:"Rewards <rewards@kilomystery.com>",
          REWARDS_PREVIEW_EMAIL_ALLOWLIST:"fixture@example.test,client@example.test",VERCEL_BRANCH_URL:"fixture.vercel.app"});
        assert.equal(emailTestAllowed(),true);
        assert.equal((await sendTestEmail(sendId)).status,409);
        process.env.REWARDS_PREVIEW_EMAIL_ALLOWLIST="fixture@example.test";
        global.fetch=async (url,init)=>{
          if (url.endsWith(provider)) return Response.json({ last_event:"delivered" });
          assert.equal(url,"https://api.resend.com/emails");
          requests.push([init.headers["Idempotency-Key"],init.body]);
          return requests.length===1 ? new Response(null,{status:503}) : Response.json({id:provider});
        };
        assert.equal((await sendTestEmail(sendId)).status,502);
        assert.equal((await testEmailOverview()).sends[0].state,"failed");
        assert.equal((await sendTestEmail(sendId)).status,200);
        assert.equal((await sendTestEmail(sendId)).status,200);
        assert.equal(requests.length,2);
        assert.deepEqual(requests[0],requests[1]);
        const mail=JSON.parse(requests[1][1]);
        assert.equal(mail.to,"fixture@example.test");
        assert.equal((mail.html.match(/DEMO-\d{4}/g)||[]).length,10);
        assert.match(mail.html,/fixture\.vercel\.app\/it\/rewards\/email-demo/);
        assert.equal((await refreshTestEmail(sendId)).status,200);
        assert.equal((await testEmailOverview()).sends[0].state,"delivered");
        process.env.VERCEL_ENV="production";
        assert.equal(emailTestAllowed(),false);
      } finally {
        global.fetch=originalFetch;
        for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key];
        Object.assign(process.env,saved);
      }
    });
    await t.test("Accesso amministrativo separato, blocco del PIN online, rate limit e revoca",async () => {
      const password="fixture-administrator-long-password";
      process.env.REWARDS_LOCAL_DEMO="true";
      process.env.REWARDS_ADMIN_PASSWORD_HASH=passwordHash("314159");
      const secureOrigin="https://preview.example.test";
      const online={origin:secureOrigin,host:"preview.example.test","x-vercel-forwarded-for":"192.0.2.50"};
      assert.equal((await login("314159",online)).status,401);
      assert.equal((await login("314159",{origin:"https://external.example.test",host:"preview.example.test"})).status,403);
      process.env.REWARDS_LOCAL_DEMO="false";
      process.env.REWARDS_ADMIN_PASSWORD_HASH=passwordHash(password);
      assert.equal(await checkAdminToken(adminAuthenticated),false);
      for (let attempt=0; attempt<7; attempt++) assert.equal((await login("wrong-password",online)).status,401);
      assert.equal((await login(password,online)).status,429);
      const accepted=await login(password,{...online,"x-vercel-forwarded-for":"192.0.2.51"});
      assert.equal(accepted.status,200);
      const cookie=accepted.headers.get("set-cookie");
      assert.match(cookie,/Secure; HttpOnly; SameSite=strict/i);
      const value=cookie.split(";")[0].split("=")[1];
      assert.equal(await checkAdminToken(value),true);
      const out=await adminSession.DELETE(new NextRequest(secureOrigin+"/api/rewards/admin/session",{method:"DELETE",
        headers:{...online,cookie:`km_rewards_admin=${value}`}}));
      assert.equal(out.status,200);
      assert.equal(await checkAdminToken(value),false);
    });

    await t.test("Controllo connessione senza dati cliente e blocco identità errata del database",async () => {
      const request = new Request(origin+"/api/rewards/health",{headers:{authorization:`Bearer ${process.env.CRON_SECRET}`}});
      assert.equal((await health.GET(new Request(origin+"/api/rewards/health"))).status,401);
      const first = await health.GET(request);
      assert.equal(first.status,200);
      assert.equal((await first.json()).ok,true);
      await db.query("UPDATE rewards_environment SET environment='production' WHERE singleton");
      try {
        assert.equal((await health.GET(request)).status,503);
        assert.equal((await webhook.POST(rawRequest(600,"wrong-environment"))).status,503);
      } finally {
        await db.query("UPDATE rewards_environment SET environment='local' WHERE singleton");
      }
    });

    await t.test("Database indisponibile: webhook da riprovare e contatore senza valori inventati",async () => {
      await database().end();
      poolEnded = true;
      assert.equal((await webhook.POST(rawRequest(601,"database-failure"))).status,503);
      const publicResponse=await campaign.GET();
      assert.equal(publicResponse.status,503);
      assert.equal(publicResponse.headers.get("cache-control"),"no-store");
      assert.equal((await publicResponse.json()).campaign,undefined);
    });
  } finally {
    global.fetch=originalFetch;
    if (!poolEnded) await database().end();
    if (server) await server.stop();
    await db.close();
    if (temp) rmdirSync(temp);
  }
});

test("Ricevuta Rewards con stati validi e revocati distinti", () => {
  const html=ticketReceipt({prize:"Premio",order:"#fixture<1>",grams:1000,boxes:[],
    codes:[{code:"KM-PROVISIONAL",status:"provisional"},{code:"KM-VALID",status:"valid"},{code:"KM-REVOKED",status:"revoked"}],
    ticketsUrl:"https://fixture.test/it/rewards/tickets",rulesUrl:"https://fixture.test/regolamento.pdf"});
  assert.match(html,/#fixture&lt;1&gt;/);
  assert.match(html,/KM-PROVISIONAL.*Provvisorio/);
  assert.match(html,/KM-VALID.*Valido/);
  assert.match(html,/<h2[^>]*>Codici revocati<\/h2>.*KM-REVOKED.*Revocato/);
  assert.match(html,/href="https:\/\/fixture.test\/it\/rewards\/tickets"/);
  assert.match(html,/href="https:\/\/fixture.test\/regolamento.pdf"/);
});

test("Durata in giorni di Roma e previsione dalle vendite effettive", () => {
  const spring = fromRomeInput("2027-03-12T10:30");
  assert.equal(spring.toISOString(),"2027-03-12T09:30:00.000Z");
  const closure = closeInRome(spring,30);
  assert.equal(romeInput(closure),"2027-04-11T10:30");
  assert.equal(closure.toISOString(),"2027-04-11T08:30:00.000Z");
  assert.throws(()=>fromRomeInput("2027-03-28T02:30"),/cambio d’ora/);
  assert.throws(()=>fromRomeInput("2027-10-31T02:30"),/cambio d’ora/);
  const day=86400000;
  assert.deepEqual(campaignPace(500000,2000000,0,30*day,5*day),
    {daysLeft:25,gramsPerDay:60000,forecast:20*day});
  assert.equal(campaignPace(0,2000000,0,30*day,5*day).forecast,null);
  assert.equal(campaignPace(1000,2000000,0,30*day,31*day).gramsPerDay,null);
});
