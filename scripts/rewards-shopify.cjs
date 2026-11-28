const requiredTopics = {
  ORDERS_PAID:"orders/paid", ORDERS_EDITED:"orders/edited", ORDERS_UPDATED:"orders/updated",
  ORDERS_CANCELLED:"orders/cancelled", REFUNDS_CREATE:"refunds/create",
};

async function main() {
  const mode = process.argv[2] || "check";
  if (!["check","plan","apply"].includes(mode)) throw new Error("Usa check, plan o apply");
  const shop = process.env.SHOPIFY_STORE_DOMAIN;
  if (!shop || !/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(shop) || shop !== `${process.env.SHOPIFY_SHOP}.myshopify.com`) {
    throw new Error("Identificativi shop assenti o incoerenti");
  }
  let token = process.env.REWARDS_SHOPIFY_ADMIN_TOKEN || process.env.SHOPIFY_ADMIN_ACCESS_TOKEN;
  const credentials = process.env.REWARDS_SHOPIFY_AUTH === "client_credentials" || !token;
  if (credentials) {
    const oauth = await fetch(`https://${shop}/admin/oauth/access_token`, {
      method:"POST", headers:{"Content-Type":"application/json"}, signal:AbortSignal.timeout(8000),
      body:JSON.stringify({grant_type:"client_credentials",client_id:process.env.SHOPIFY_CLIENT_ID,client_secret:process.env.SHOPIFY_CLIENT_SECRET}),
    });
    token = (await oauth.json()).access_token;
    if (!oauth.ok || !token) throw new Error("Autenticazione Shopify non riuscita");
  }
  async function query(document, variables = {}) {
    const response = await fetch(`https://${shop}/admin/api/2026-07/graphql.json`, {
      method:"POST", headers:{"Content-Type":"application/json","X-Shopify-Access-Token":token},
      body:JSON.stringify({query:document,variables}), signal:AbortSignal.timeout(8000),
    });
    const answer = await response.json();
    if (!response.ok) throw new Error(`Shopify HTTP ${response.status}`);
    return {data:answer.data,errors:answer.errors ?? [],version:response.headers.get("x-shopify-api-version")};
  }
  const identity = await query(`query { currentAppInstallation { id app { id title handle } accessScopes { handle } }
    shop { plan { displayName partnerDevelopment } } }`);
  const installation = identity.data?.currentAppInstallation;
  if (!installation) throw new Error("Installazione Shopify non verificabile");
  const scopes = installation.accessScopes.map(x => x.handle).sort();
  const plan = identity.data.shop.plan;
  console.log(JSON.stringify({version:identity.version,auth:credentials?"client_credentials":"admin_token",
    app:installation.app,installation:installation.id,plan,scopes}));
  if (!scopes.includes("read_orders") && !scopes.includes("write_orders")) throw new Error("Scope read_orders mancante");

  const testOrder = process.env.REWARDS_SHOPIFY_TEST_ORDER_ID;
  if (testOrder) {
    if (!plan.partnerDevelopment || process.env.REWARDS_PREVIEW_SHOP_DOMAIN !== shop ||
        !/^gid:\/\/shopify\/Order\/[1-9][0-9]{0,19}$/.test(testOrder)) throw new Error("Usa un ordine sintetico dello shop dev per verificare l’accesso email");
    const probe = await query("query($id:ID!){ order(id:$id) { test } }", {id:testOrder});
    if (probe.data?.order?.test !== true) throw new Error("Usa un ordine sintetico dello shop dev per verificare l’accesso email");
    const access = await query("query($id:ID!){ order(id:$id) { email } }", {id:testOrder});
    console.log(JSON.stringify({orderEmail:access.errors.some(error => error.path?.at(-1)==="email" || error.extensions?.code==="ACCESS_DENIED")
      ? "access_denied" : access.errors.length ? "unknown" : access.data?.order?.email ? "available" : "empty"}));
  } else {
    console.log(JSON.stringify({orderEmail:"skipped_without_sandbox_fixture"}));
  }

  const subscriptions = [];
  let after = null;
  do {
    const page = await query(`query($after:String) { webhookSubscriptions(first:100,after:$after) {
      nodes { topic uri } pageInfo { hasNextPage endCursor } } }`, {after});
    if (page.errors.length || !page.data?.webhookSubscriptions) throw new Error("Sottoscrizioni Shopify non verificabili");
    const results = page.data.webhookSubscriptions;
    subscriptions.push(...results.nodes);
    after = results.pageInfo.hasNextPage ? results.pageInfo.endCursor : null;
  } while (after);
  if (mode === "check") {
    for (const [topic, label] of Object.entries(requiredTopics)) console.log(`${label}: ${subscriptions.filter(row => row.topic===topic).length} nell’app`);
    return;
  }

  const target = new URL(process.env.REWARDS_SHOPIFY_WEBHOOK_URL || "about:blank");
  if (target.protocol !== "https:" || target.username || target.password || target.search || target.hash || target.port ||
      target.pathname !== "/api/rewards/webhook") throw new Error("Endpoint richiesto: HTTPS con percorso /api/rewards/webhook e senza credenziali o query");
  const meta = process.env.REWARDS_SHOPIFY_META_TEST_WEBHOOK_URL ? new URL(process.env.REWARDS_SHOPIFY_META_TEST_WEBHOOK_URL) : null;
  if (meta && (meta.origin !== target.origin || meta.pathname !== "/api/shopify/webhooks/order-paid" ||
      meta.username || meta.password || meta.hash || meta.search)) throw new Error("Endpoint Meta di test non valido");
  const needsMeta = meta && !subscriptions.some(row => row.topic === "ORDERS_PAID" && row.uri === meta.href);
  if (needsMeta) console.log("Previsto: orders/paid su endpoint Meta di test separato");
  const pending = Object.entries(requiredTopics).filter(([topic]) => !subscriptions.some(row => row.topic===topic && row.uri===target.href));
  for (const [topic,label] of pending) console.log(`Previsto: ${label}`);
  console.log(`Già presenti sul target: ${Object.keys(requiredTopics).length-pending.length}`);
  if (mode !== "apply" || (!pending.length && !needsMeta)) return;

  // This setup command is restricted to the current phase: only a Shopify development store.
  if (!plan.partnerDevelopment || shop === "kilomystery.myshopify.com" || process.env.REWARDS_PREVIEW_SHOP_DOMAIN !== shop) {
    throw new Error("Apply consentito soltanto sullo store di sviluppo dedicato in questa fase");
  }
  const signing = process.env.REWARDS_SHOPIFY_WEBHOOK_SECRET;
  if (!signing || signing.length < 16) throw new Error("Segreto HMAC dell’app Shopify mancante");
  const body = JSON.stringify({id:1});
  const hmac = require("node:crypto").createHmac("sha256",signing).update(body).digest("base64");
  const probe = await fetch(target,{
    method:"POST",redirect:"error",signal:AbortSignal.timeout(7000),
    headers:{"Content-Type":"application/json","x-shopify-shop-domain":shop,"x-shopify-topic":"orders/paid","x-shopify-hmac-sha256":hmac,
      "x-shopify-event-id":"rewards-infrastructure-probe","x-km-rewards-probe":"1"},
    body,
  });
  if (probe.status !== 204) throw new Error(`Endpoint HMAC non verificato (HTTP ${probe.status})`);
  async function add(topic,label,uri,includeFields) {
    const result = await query(`mutation($topic:WebhookSubscriptionTopic!,$input:WebhookSubscriptionInput!) {
      webhookSubscriptionCreate(topic:$topic,webhookSubscription:$input) { webhookSubscription { id } userErrors { field } }
    }`, {topic,input:{uri,format:"JSON",name:`KiloMystery Rewards ${label}`,includeFields}});
    if (result.errors.length || !result.data?.webhookSubscriptionCreate?.webhookSubscription)
      throw new Error(`Registrazione non riuscita per ${label}. Ripeti plan per riprendere senza duplicati.`);
    console.log(`Registrato: ${label}`);
  }
  for (const [topic,label] of pending) {
    const fields = topic === "ORDERS_EDITED" ? ["order_edit"] :
      topic === "REFUNDS_CREATE" ? ["order_id"] : ["id","admin_graphql_api_id"];
    await add(topic,label,target.href,fields);
  }
  if (needsMeta) await add("ORDERS_PAID","Meta Sandbox",meta.href,[
    "id","order_number","admin_graphql_api_id","note","note_attributes","financial_status",
    "created_at","processed_at","total_price","currency","cancelled_at","test","line_items",
  ]);
}

main().catch(error => {
  console.error(/^(Usa|Identificativi|Autenticazione|Shopify HTTP|Installazione|Scope|Sottoscrizioni|Endpoint|Apply|Segreto|Registrazione)/.test(error.message) ?
    error.message : `Controllo Shopify non riuscito (${error.cause?.code || error.name})`);
  process.exitCode = 1;
});
