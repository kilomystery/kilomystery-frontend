const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const ts = require("typescript");
const path = require("node:path");
const Module = require("node:module");
const originalLoad = Module._load;
Module._load = function(name,parent,main) {
  return originalLoad.call(this,name.startsWith("@/") ? path.resolve(__dirname,"..",name.slice(2)) : name,parent,main);
};
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(readFileSync(filename,"utf8"),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true},
}).outputText,filename);

Object.assign(process.env,{
  SHOPIFY_STORE_DOMAIN:"tracking-fixture.myshopify.com",SHOPIFY_STOREFRONT_TOKEN:"fixture",
  SHOPIFY_ADMIN_ACCESS_TOKEN:"fixture-admin",META_PIXEL_ID:"123",NEXT_PUBLIC_META_PIXEL_ID:"123",META_CAPI_ACCESS_TOKEN:"fixture-meta",META_PURCHASE_OWNER:"paired",
});
const { trackViewContent, trackAddToCart, trackInitiateCheckout, trackRewards }=require("../app/lib/tracking/index.ts");
const { withNavigationUtms }=require("../app/lib/attribution.ts");

test("Le CTA Rewards conservano solo gli UTM previsti sui percorsi interni", () => {
  const search="?utm_source=meta&utm_campaign=novembre&fbclid=ignored&email=ignored";
  assert.equal(withNavigationUtms("/it/products?sort=price#explorer-box",search),
    "/it/products?sort=price&utm_source=meta&utm_campaign=novembre#explorer-box");
  assert.equal(withNavigationUtms("/it/cart?utm_source=direct",search),
    "/it/cart?utm_source=direct&utm_campaign=novembre");
  assert.equal(withNavigationUtms("#prodotti",search),"#prodotti");
  assert.equal(withNavigationUtms("https://example.test/products",search),"https://example.test/products");
});

test("ViewContent, AddToCart e InitiateCheckout usano Pixel solo con consenso", () => {
  const calls=[];
  const item={id:"premium-5",shopifyId:"52045402669394",title:"KiloMystery Box 5 kg",price:110,qty:2};
  global.window={__kmConsentChoice:"reject",fbq:(...args)=>calls.push(args)};
  try {
    trackViewContent(item);trackAddToCart(item,2);trackInitiateCheckout([item]);trackRewards("View",1);
    assert.equal(calls.length,0);
    window.__kmConsentChoice="accept";
    trackViewContent(item);trackAddToCart(item,2);trackInitiateCheckout([item]);trackRewards("View",1);
    assert.deepEqual(calls.map(([,name])=>name),["ViewContent","AddToCart","InitiateCheckout","RewardsView"]);
    assert.equal(calls[1][2].contents[0].quantity,2);
    assert.equal(calls[2][2].value,220);
  } finally { delete global.window; }
});
