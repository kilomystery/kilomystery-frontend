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
const { NextRequest } = require("next/server");
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(readFileSync(filename,"utf8"),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true},
}).outputText,filename);

Object.assign(process.env,{
  SHOPIFY_STORE_DOMAIN:"tracking-fixture.myshopify.com",SHOPIFY_STOREFRONT_TOKEN:"fixture",
  SHOPIFY_ADMIN_ACCESS_TOKEN:"fixture-admin",META_PIXEL_ID:"123",NEXT_PUBLIC_META_PIXEL_ID:"123",META_CAPI_ACCESS_TOKEN:"fixture-meta",META_PURCHASE_OWNER:"paired",
});
const checkout=require("../app/api/checkout/create/route.ts");
const orderLookup=require("../app/api/order-by-sid/route.ts");
const { sendMetaPurchase }=require("../app/lib/meta-capi.ts");
const { queueMetaEvent, flushMetaQueue }=require("../app/lib/tracking/loaders.ts");
const { trackViewContent, trackAddToCart, trackInitiateCheckout }=require("../app/lib/tracking/index.ts");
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
  const item={id:"Standard-5",shopifyId:"52045370458450",title:"Standard 5 kg",price:110,qty:2};
  global.window={__kmConsentChoice:"reject",fbq:(...args)=>calls.push(args)};
  try {
    trackViewContent(item);trackAddToCart(item,2);trackInitiateCheckout([item]);
    assert.equal(calls.length,0);
    window.__kmConsentChoice="accept";
    trackViewContent(item);trackAddToCart(item,2);trackInitiateCheckout([item]);
    assert.deepEqual(calls.map(([,name])=>name),["ViewContent","AddToCart","InitiateCheckout"]);
    assert.equal(calls[1][2].contents[0].quantity,2);
    assert.equal(calls[2][2].value,220);
  } finally { delete global.window; }
});

test("Shopify checkout keeps allowed UTM and Meta shares a paid-only event identifier",async () => {
  const originalFetch=global.fetch;
  const origin="https://tracking.example.test";
  let variables, graph, order;
  const money={shopMoney:{amount:"49.30",currencyCode:"EUR"}};
  const browserCalls=[];
  try {
    global.fetch=async (url, options)=>{
      const input=JSON.parse(options.body);
      if (url.includes("graph.facebook.com")) {
        assert.equal(options.headers.Authorization,"Bearer fixture-meta");
        assert.ok(!url.includes("fixture-meta"));
        graph=input.data[0];
        return Response.json({events_received:1});
      }
      if (input.query.includes("mutation CartCreate")) {
        variables=input.variables;
        return Response.json({data:{cartCreate:{cart:{checkoutUrl:"https://tracking-fixture.myshopify.com/checkouts/fixture"},userErrors:[]}}});
      }
      return Response.json({data:{orders:{edges:[{node:order}]}}});
    };
    const shopifyCheckout=async choice=>checkout.POST(new NextRequest(origin+"/api/checkout/create",{
      method:"POST",headers:{cookie:`km_cookie_consent=${choice}`},
      body:JSON.stringify({items:[{shopifyId:"52045370360146",qty:1,weightKg:1}],returnUrl:origin+"/it/reward",
        originQuery:"utm_source=test&utm_campaign=rewards&_fbp=test",fbp:"fixture"}),
    }));
    let response=await shopifyCheckout("reject");
    assert.equal(response.status,200);
    const withoutConsent=await response.json();
    assert.equal(new URL(withoutConsent.url).searchParams.has("utm_source"),false);
    assert.ok(!variables.input.attributes.some(value=>value.key==="kmMarketingConsent" || value.key==="_fbp"));

    response=await shopifyCheckout("accept");
    assert.equal(response.status,200);
    const { sid,url }=await response.json();
    const nextUrl=new URL(url);
    assert.equal(nextUrl.searchParams.get("utm_campaign"),"rewards");
    assert.equal(new URL(nextUrl.searchParams.get("return_url")).searchParams.get("sid"),sid);
    assert.ok(variables.input.attributes.some(value=>value.key==="kmMarketingConsent" && value.value==="granted"));

    order={
      id:"gid://shopify/Order/1",name:"#1",note:`Text | SID:${sid}`,createdAt:"2026-11-28T08:00:00Z",
      totalPriceSet:money,currentTotalPriceSet:money,displayFinancialStatus:"PENDING",test:false,cancelledAt:null,
      customAttributes:variables.input.attributes,lineItems:{edges:[]},
    };
    const lookup=async choice=>{
      const response=await orderLookup.GET(new NextRequest(`${origin}/api/order-by-sid?sid=${sid}`,{headers:{cookie:`km_cookie_consent=${choice}`}}));
      assert.equal(response.status,200);
      return (await response.json()).order;
    };
    assert.equal((await lookup("accept")).metaPurchase,null);
    order.displayFinancialStatus="PAID";
    assert.equal((await lookup("reject")).metaPurchase,null);
    order.test=true;
    assert.equal((await lookup("accept")).metaPurchase,null);
    order.test=false;
    const browser=(await lookup("accept")).metaPurchase;
    assert.deepEqual(browser,{eventId:sid,value:49.3,currency:"EUR"});
    process.env.META_PURCHASE_OWNER="shopify";
    assert.equal((await lookup("accept")).metaPurchase,null);

    global.window={};
    queueMetaEvent("Purchase",{value:browser.value,currency:browser.currency},true,browser.eventId);
    window.fbq=(...args)=>browserCalls.push(args);
    flushMetaQueue();
    await sendMetaPurchase({eventId:sid,value:49.3,currency:"EUR"});
    assert.deepEqual(browserCalls[0],["track","Purchase",{value:49.3,currency:"EUR"},{eventID:graph.event_id}]);
    assert.equal(graph.event_name,"Purchase");
    assert.equal(graph.custom_data.value,49.3);
  } finally {
    global.fetch=originalFetch;
    delete global.window;
  }
});
