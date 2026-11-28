if (process.env.REWARDS_PREVIEW_FIXTURE !== "1" || process.env.SHOPIFY_SHOP !== "rewards-preview-fixture") throw new Error("Preview fixture environment missing");
const originalFetch = global.fetch;
const products = [
  ["Standard", "STD", ["52045370360146","52045370392914","52045370425682","52045370458450","52045370491218"]],
  ["Premium", "PRM", ["52045402571090","52045402603858","52045402636626","52045402669394","52045402702162"]],
];
const prices = [28.9,54.8,78,122.5,239];
const weights = [1,2,3,5,10];
const catalog = products.flatMap(([tier,sku,ids]) => ids.map((id,i) => ({
  id:`gid://shopify/ProductVariant/${id}`, title:`${weights[i]} KG`, sku:`${sku}-${weights[i]}KG`, availableForSale:true,
  price:{amount:String(tier==="Standard"?weights[i]*12:prices[i]),currencyCode:"EUR"},
  product:{title:`${tier} Box · Catalogo demo`,description:"Variante dimostrativa per il collaudo della vetrina."},
})));
catalog.push(...[["52089141363026","EXP-15KG",329.9],["52089042993490","UP-STD-1KG",21.9]]
  .map(([id,sku,price])=>({id:`gid://shopify/ProductVariant/${id}`,sku,availableForSale:true,
    price:{amount:String(price),currencyCode:"EUR"},product:{title:sku,description:""}})));
global.fetch = async (input, options = {}) => {
  const url = String(input instanceof Request ? input.url : input);
  if (url.includes("api.resend.com") || url.includes("graph.facebook.com")) throw new Error("Provider traffic blocked in Rewards demonstration");
  if (!url.includes(".myshopify.com/")) return originalFetch(input, options);
  if (!url.startsWith("https://rewards-preview-fixture.myshopify.com/")) throw new Error("Live Shopify access blocked in Rewards demonstration");
  const {query, variables} = JSON.parse(options.body);
  if (query.includes("cartCreate")) return Response.json({data:{cartCreate:{cart:{checkoutUrl:`${process.env.REWARDS_SITE_URL}/it/rewards?checkout=demo`},userErrors:[]}}});
  if (query.includes("RewardsCatalog")) return Response.json({data:{products:{nodes:products.map(([tier]) => ({
    title:`${tier} Box · Catalogo demo`, variants:{nodes:catalog.filter(row=>row.product.title.startsWith(tier))},
  }))}}});
  if (query.includes("nodes")) return Response.json({data:{nodes:variables.ids.map(id=>catalog.find(row=>row.id===id)??null)}});
  throw new Error("Preview Shopify query unavailable");
};
