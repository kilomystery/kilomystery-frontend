const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createHmac } = require("node:crypto");
const { readFileSync } = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(readFileSync(filename,"utf8"),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
}).outputText,filename);
const { restrictRewardsPreview } = require("../app/lib/rewards/preview-gate.ts");
const { isLive, isSandbox } = require("../app/lib/rewards/environment.ts");
const { catalogVariants, readOrder } = require("../app/lib/rewards/shopify.ts");
const url = "https://rewards-preview.vercel.app";

test("Preview uses Vercel Authentication, closes legacy writes and excludes the production domain", () => {
  process.env.VERCEL_ENV = "preview";
  process.env.VERCEL = "1";
  process.env.REWARDS_PREVIEW_ACCESS_SECRET = "unused-by-this-deployment";
  assert.equal(restrictRewardsPreview(new Request(url+"/it/rewards"),"/it/rewards"),null);
  assert.equal(restrictRewardsPreview(new Request(url+"/it/rewards/admin"),"/it/rewards/admin"),null);
  assert.equal(restrictRewardsPreview(new Request(url+"/api/checkout/create"),"/api/checkout/create").status,404);
  assert.equal(restrictRewardsPreview(new Request(url+"/api/rewards/webhook"),"/api/rewards/webhook"),null);
  assert.equal(restrictRewardsPreview(new Request("https://www.kilomystery.com/it/rewards"),"/it/rewards").status,404);
  Object.assign(process.env,{SHOPIFY_STORE_DOMAIN:"kilomystery.myshopify.com",SHOPIFY_SHOP:"kilomystery",
    REWARDS_PREVIEW_SHOP_DOMAIN:"kilomystery.myshopify.com",REWARDS_SHOPIFY_NONPRODUCTION:"true",REWARDS_ENABLED:"true"});
  assert.equal(isSandbox(),false);
  assert.equal(isLive(),false);
  Object.assign(process.env,{SHOPIFY_STORE_DOMAIN:"separate-fixture.myshopify.com",SHOPIFY_SHOP:"separate-fixture",
    REWARDS_PREVIEW_SHOP_DOMAIN:"separate-fixture.myshopify.com"});
  assert.equal(isSandbox(),true);
  assert.equal(isLive(),false);
  Object.assign(process.env,{REWARDS_ENABLED:"false",REWARDS_SANDBOX_RUN:"true",VERCEL_GIT_COMMIT_REF:"feature/kilomystery-rewards",
    REWARDS_PREVIEW_DATABASE_URL:"postgresql://fixture@host.invalid/rewards_preview"});
  assert.equal(isLive(),false);
  process.env.REWARDS_PREVIEW_DATABASE_URL="postgresql://fixture@host.invalid/rewards_shopify_sandbox";
  assert.equal(isLive(),true);
  process.env.VERCEL_ENV = "production";
  assert.equal(isLive(),false);
  assert.equal(restrictRewardsPreview(new Request(url+"/it/rewards"),"/it/rewards"),null);
});

test("Il catalogo demo è isolato e Shopify sandbox richiede token dedicati", async () => {
  Object.assign(process.env, {
    VERCEL_ENV:"preview", REWARDS_DEMO:"true", REWARDS_SHOPIFY_NONPRODUCTION:"true",
    SHOPIFY_SHOP:"separate-fixture", SHOPIFY_STORE_DOMAIN:"separate-fixture.myshopify.com",
    REWARDS_PREVIEW_SHOP_DOMAIN:"separate-fixture.myshopify.com", SHOPIFY_ADMIN_ACCESS_TOKEN:"shared-fixture",
    SHOPIFY_STOREFRONT_TOKEN:"shared-fixture",
  });
  const original=global.fetch;
  global.fetch=async ()=>assert.fail("La Preview ha tentato di usare una credenziale Shopify condivisa");
  try {
    const sample=await catalogVariants("EXP-15KG");
    assert.equal(sample.source,"snapshot");
    assert.deepEqual(sample.variants.map(v=>[v.grams,v.price.amount]),[[15000,"329.90"]]);
    process.env.REWARDS_DEMO="false";
    await assert.rejects(catalogVariants("Explorer"),/Storefront configuration missing/);
    await assert.rejects(readOrder("gid://shopify/Order/1"),/sandbox Admin token missing/);
  } finally { global.fetch=original; }
});

test("Relay restricts forwarding to signed sandbox messages and passes bypass only as a header",async () => {
  const {default: relay}=await import("../infra/rewards/shopify-relay.mjs");
  const env={VERCEL_PREVIEW_ORIGIN:url,VERCEL_AUTOMATION_BYPASS_SECRET:"automation-test",
    SHOPIFY_SIGNING_SECRET:"test-event-signing",SHOPIFY_TEST_DOMAIN:"separate-fixture.myshopify.com"};
  const body='{"id":1}';
  const headers={"x-shopify-shop-domain":env.SHOPIFY_TEST_DOMAIN,"x-shopify-topic":"orders/paid",
    "x-shopify-hmac-sha256":createHmac("sha256",env.SHOPIFY_SIGNING_SECRET).update(body).digest("base64")};
  const options={method:"POST",headers,body};
  const original=global.fetch;
  let calls=0;
  global.fetch=async (target, forwarded)=>{
    assert.equal(target.href,url+"/api/rewards/webhook");
    assert.equal(forwarded.headers.get("x-vercel-protection-bypass"),env.VERCEL_AUTOMATION_BYPASS_SECRET);
    assert.equal(Buffer.from(forwarded.body).toString(),body);
    calls++;
    return new Response(null,{status:202});
  };
  try {
    const endpoint="https://relay.example.test/api/rewards/webhook";
    assert.equal((await relay.fetch(new Request(endpoint,{...options,body:'{"id":2}'}),env)).status,401);
    assert.equal((await relay.fetch(new Request(endpoint,options),env)).status,202);
    assert.equal(calls,1);
  } finally { global.fetch=original; }
});
