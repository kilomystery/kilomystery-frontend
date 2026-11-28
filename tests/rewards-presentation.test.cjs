const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(readFileSync(filename,"utf8"),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true},
}).outputText,filename);
let activeCampaign;
let localDemo = false;
const originalLoad = Module._load;
Module._load = function(name,parent,main) {
  if (name === "@/app/lib/rewards/public") return { getPublicCampaign: async () => activeCampaign };
  if (name === "@/app/lib/rewards/environment") return { localDemo: () => localDemo };
  return originalLoad.call(this,name.startsWith("@/") ? path.resolve(__dirname,"..",name.slice(2)) : name,parent,main);
};

const catalog = require("../app/api/rewards/catalog/route.ts");
const { DEMO_REWARDS_STOPS, REWARDS_DEMO_CAMPAIGN, demoPrizeImages } = require("../app/lib/rewards/demo-presentation.ts");
const { defaultPrizeLevels, prizeProgress } = require("../app/lib/rewards/mega.ts");
const { aggregateTickets } = require("../app/lib/rewards/aggregate-tickets.ts");
const { estimate } = require("../app/lib/rewards/rules.ts");
const { getRewardsReels } = require("../app/lib/rewards/editorial-media.ts");
const { kg } = require("../app/lib/rewards/format.ts");

test("Demo and presentation fixtures are explicit and independent of official totals", () => {
  assert.equal(REWARDS_DEMO_CAMPAIGN.prize,"AirPods Pro");
  assert.equal(REWARDS_DEMO_CAMPAIGN.grams,0);
  assert.equal(REWARDS_DEMO_CAMPAIGN.simulation,true);
  assert.deepEqual(DEMO_REWARDS_STOPS.map(kg),["0","500","999","1.000","1.387","1.999","2.000","3.999","4.000","6.000","8.000","9.999","10.000","12.000"]);
  assert.equal(estimate(REWARDS_DEMO_CAMPAIGN,[{variantId:"52089141363026",quantity:1}]).tickets,50);
  assert.equal(estimate(REWARDS_DEMO_CAMPAIGN,[{variantId:"52045402669394",quantity:2}]).tickets,30);
  for (const [lines, kg, tickets] of [
    [[["52045402669394",1],["52045402603858",1]],7000,16],
    [[["52045402669394",1],["52089042993490",1]],6000,13],
    [[["52045402669394",1],["",1]],6000,13],
    [[["52045402669394",1]],5000,10],
    [[["52045402702162",1],["52089042993490",1]],11000,34],
    [[["52089141363026",1],["52045402669394",1]],20000,70],
    [[["52089141363026",2]],30000,110],
    [[["52045402702162",5]],50000,190],
    [[["52089141363026",1],["52089042993490",1]],16000,54],
    [[["52045402669394",2],["52089042993490",1]],11000,34],
  ]) {
    const result=estimate(REWARDS_DEMO_CAMPAIGN,lines.map(([variantId,quantity])=>({variantId,quantity,sku:variantId?undefined:"UP-STD-1KG"})));
    assert.deepEqual([result.grams,result.tickets],[kg,tickets]);
  }
  assert.deepEqual(demoPrizeImages('["javascript:bad","https://assets.example/front.webp","https://assets.example/back.webp"]'),["https://assets.example/front.webp"]);
});

test("Aggregate tickets increase at every integer kg from 1 to 1000, independently of packaging", () => {
  const one = "52045402571090", ten = "52045402702162";
  const scale = [0,1,3,5,7,10,13,16,19,22,30];
  let last = 0;
  for (let weight=1; weight<=1000; weight++) {
    const singles = estimate(REWARDS_DEMO_CAMPAIGN,[{variantId:one,quantity:weight}]);
    const assorted = estimate(REWARDS_DEMO_CAMPAIGN,[{variantId:ten,quantity:Math.floor(weight/10)},{variantId:one,quantity:weight%10}]);
    assert.equal(singles.grams,weight*1000);
    assert.equal(singles.tickets,weight<=10?scale[weight]:30+(weight-10)*4);
    assert.equal(assorted.tickets,singles.tickets);
    assert.ok(singles.tickets>last, `Expected increase at ${weight} kg`);
    last=singles.tickets;
  }
  assert.deepEqual([9999,10000,10001,10250].map(aggregateTickets),[22,30,30,31]);
  const mixed=[{variantId:"52045402669394",quantity:2},{variantId:"52089042993490",quantity:1}];
  assert.equal(estimate({...REWARDS_DEMO_CAMPAIGN,ticketMode:"combined_weight"},mixed).tickets,21);
  const variants={...REWARDS_DEMO_CAMPAIGN.variants};
  delete variants["52089042993490"];
  assert.equal(estimate({...REWARDS_DEMO_CAMPAIGN,variants},mixed).tickets,30);
});

test("Mega selects one prize and counts all seven boundaries inclusively", () => {
  for (const [kg, key, winners] of [
    [0,"airpods",1], [999,"airpods",1], [1000,"ps5",1], [1999,"ps5",1], [2000,"iphone",1],
    [3999,"iphone",1], [4000,"iphone2",2], [6000,"iphone3",3], [8000,"iphone4",4], [9999,"iphone4",4],
    [10000,"tmax",1], [12000,"tmax",1],
  ]) {
    const { current, next } = prizeProgress(defaultPrizeLevels, kg * 1000);
    assert.deepEqual([current.key, current.winners], [key,winners], String(kg));
    if (kg >= 10000) assert.equal(next, undefined);
  }
  assert.equal(prizeProgress(defaultPrizeLevels, 999_000).next.key, "ps5");
});

test("Rewards catalog only returns configured EUR variants and avoids Shopify in a remote demo",async t => {
  const original = global.fetch;
  const id = "52045402571090";
  process.env.SHOPIFY_STORE_DOMAIN = "catalog-fixture.myshopify.com";
  process.env.SHOPIFY_STOREFRONT_TOKEN = "fixture";
  let count=0, fail=false;
  global.fetch=async (address,settings)=>{
    count++;
    assert.equal(address.hostname,"catalog-fixture.myshopify.com");
    assert.deepEqual(JSON.parse(settings.body).variables.ids,[`gid://shopify/ProductVariant/${id}`]);
    if (fail) return Response.json({}, {status:503});
    return Response.json({data:{nodes:[
      {id:`gid://shopify/ProductVariant/${id}`,availableForSale:true,price:{amount:"12.15",currencyCode:"EUR"}},
      {id:`gid://shopify/ProductVariant/${id}`,availableForSale:true,price:{amount:null,currencyCode:"EUR"}},
      {id:"gid://shopify/ProductVariant/4",availableForSale:true,price:{amount:"12.15",currencyCode:"EUR"}},
    ]}});
  };
  try {
    const base={state:"active",variants:{[id]:REWARDS_DEMO_CAMPAIGN.variants[id]}};
    await t.test("Inactive or hidden campaign does not query Shopify",async()=>{
      for(const campaign of [null,{...base,state:"scheduled"},{...base,state:"goal_reached"}]){
        activeCampaign=campaign;
        assert.deepEqual(await (await catalog.GET()).json(),{variants:[]});
      }
      assert.equal(count,0);
    });
    await t.test("Protected demo does not query the production shop",async()=>{
      activeCampaign={...base,simulation:true};
      const demo=await (await catalog.GET()).json();
      assert.deepEqual(demo,{variants:[{id,price:28.9,available:true}],simulation:true});
      assert.equal(count,0);
      localDemo=true;
      assert.equal((await (await catalog.GET()).json()).simulation,true);
      localDemo=false;
    });
    await t.test("Authorized catalog omits bad prices and non-eligible variants",async()=>{
      activeCampaign=base;
      assert.deepEqual(await (await catalog.GET()).json(),{variants:[{id,price:12.15,available:true}],simulation:false});
      fail=true;
      assert.equal((await catalog.GET()).status,503);
    });
  } finally { global.fetch=original; }
});

test("Editorial feed uses configured assets and falls back to existing unboxing media",async()=>{
  const initial=await getRewardsReels();
  assert.deepEqual(initial.map(reel=>reel.id),["u-001","u-002"]);
  const original=global.fetch;
  process.env.REWARDS_EDITORIAL_FEED="https://assets.example/rewards.json";
  global.fetch=async ()=>Response.json([
    {id:"packing",title:"Preparazione ordini",src:"https://assets.example/packing.mp4",poster:"https://assets.example/packing.webp",captions:"https://assets.example/packing.vtt"},
    {id:"bad",title:"Bad",src:"javascript:test",poster:"//other.example/poster.webp"},
  ]);
  try {
    assert.equal((await getRewardsReels()).length,1);
    assert.equal((await getRewardsReels())[0].captions,"https://assets.example/packing.vtt");
    global.fetch=async ()=>Response.json({invalid:true});
    assert.deepEqual(await getRewardsReels(),initial);
  } finally { global.fetch=original; delete process.env.REWARDS_EDITORIAL_FEED; }
});
