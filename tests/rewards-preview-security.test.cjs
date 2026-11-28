const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createHmac, webcrypto } = require("node:crypto");
const { readFileSync } = require("node:fs");
const ts = require("typescript");
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(readFileSync(filename,"utf8"),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
}).outputText,filename);
global.crypto ||= webcrypto;
const { protectRewardsPreview } = require("../app/lib/rewards/preview-gate.ts");
const { isLive, isSandbox } = require("../app/lib/rewards/environment.ts");
const url = "https://rewards-preview.vercel.app";
const secret = "53".repeat(32);

test("Preview requires separate access, closes legacy writes and keeps production Rewards disabled",async () => {
  process.env.VERCEL_ENV = "preview";
  assert.equal((await protectRewardsPreview(new Request(url+"/it/rewards"),"/it/rewards")).status,503);
  process.env.REWARDS_PREVIEW_ACCESS_SECRET=secret;
  assert.equal((await protectRewardsPreview(new Request(url+"/it/rewards"),"/it/rewards")).status,401);
  const headers={authorization:`Basic ${Buffer.from("rewards:"+secret).toString("base64")}`};
  assert.equal(await protectRewardsPreview(new Request(url+"/it/rewards",{headers}),"/it/rewards"),null);
  assert.equal((await protectRewardsPreview(new Request(url+"/api/checkout/create",{headers}),"/api/checkout/create")).status,404);
  assert.equal(await protectRewardsPreview(new Request(url+"/api/rewards/webhook"),"/api/rewards/webhook"),null);
  Object.assign(process.env,{SHOPIFY_STORE_DOMAIN:"kilomystery.myshopify.com",SHOPIFY_SHOP:"kilomystery",
    REWARDS_PREVIEW_SHOP_DOMAIN:"kilomystery.myshopify.com",REWARDS_SHOPIFY_NONPRODUCTION:"true",REWARDS_ENABLED:"true"});
  assert.equal(isSandbox(),false);
  assert.equal(isLive(),false);
  Object.assign(process.env,{SHOPIFY_STORE_DOMAIN:"separate-fixture.myshopify.com",SHOPIFY_SHOP:"separate-fixture",
    REWARDS_PREVIEW_SHOP_DOMAIN:"separate-fixture.myshopify.com"});
  assert.equal(isSandbox(),true);
  assert.equal(isLive(),true);
  process.env.VERCEL_ENV = "production";
  assert.equal(isLive(),false);
  assert.equal(await protectRewardsPreview(new Request(url+"/it/rewards"),"/it/rewards"),null);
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
