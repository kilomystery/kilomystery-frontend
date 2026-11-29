const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
}).outputText, filename);
const originalLoad = Module._load;
Module._load = function(name, parent, main) {
  if (name === 'server-only') return {};
  if (name.startsWith('@/')) name = path.join(root, name.slice(2));
  return originalLoad.call(this, name, parent, main);
};
const { GET } = require('../app/api/showroom/catalog/route.ts');
const { SHOPIFY_VARIANTS, EXPLORER_ID, EXTRA_KG_ID, LEGACY_EXTRA_ID, RETURNS_VARIANTS, RETURNS_PRODUCT_ID, EXPLORER_PRODUCT_ID } = require('../app/config/shopifyProducts.ts');
const originalFetch = global.fetch;
const request = () => new Request('https://catalog.test/api/showroom/catalog');
const image = { url: 'https://cdn.shopify.com/s/files/1/1016/0468/8210/files/new-box.png', altText: 'Updated box' };


test('Showroom live-catalog boundary: real IDs, availability, currency and safe failures', async t => {
  process.env.SHOPIFY_STORE_DOMAIN = 'showroom-fixture.myshopify.com';
  process.env.SHOPIFY_STOREFRONT_TOKEN = 'private-fixture-token';
  let mode = 'normal'; let calls = 0;
  global.fetch = async (url, options) => {
    calls++;
    assert.match(url, /^https:\/\/showroom-fixture\.myshopify\.com\/api\//);
    assert.equal(options.method, 'POST');
    assert.equal(options.cache, 'no-store');
    assert.equal(options.headers['X-Shopify-Storefront-Access-Token'], 'private-fixture-token');
    const { query, variables } = JSON.parse(options.body);
    assert.ok(!query.includes('mutation'));
    assert.match(query, /availableForSale/);
    const expected = mode === 'offers' ? [EXTRA_KG_ID, EXPLORER_ID, ...Object.values(RETURNS_VARIANTS)] : Object.values(SHOPIFY_VARIANTS.premium);
    assert.deepEqual(variables.ids, expected.map(id => `gid://shopify/ProductVariant/${id}`));
    if (mode === 'offers') return Response.json({ data: { nodes: variables.ids.map((id, i) => ({
      id, availableForSale: i!==4, price: { amount: ['21.90','329.90','49.90','99.90','199.90'][i], currencyCode: 'EUR' },
      selectedOptions: [{name:"Formato",value:["","Gigante","S","M","XL"][i]}],
      product: { id: `gid://shopify/Product/${i===1?EXPLORER_PRODUCT_ID:RETURNS_PRODUCT_ID}`, featuredImage: image },
    })).reverse() } });
    if (mode === 'network') throw new Error('Secret private-fixture-token must never leak');
    if (mode === 'graphql') return Response.json({ data: { nodes: [] }, errors: [{ message: 'private-fixture-token' }] });
    if (mode === 'http') return Response.json({}, { status: 401 });
    return Response.json({ data: { nodes: variables.ids.map((id, i) => i === 2 ? null : ({ id, image: i ? { url: 'https://unknown.test/photo.png' } : image, availableForSale: i !== 1, price: { amount: i === 3 ? 'invalid' : '31.73', currencyCode: i === 4 ? 'USD' : 'EUR' }, product: { title: 'Old Premium title', description: 'New description', featuredImage: image } })) } });
  };
  try {
    await t.test('Only published valid EUR variants are exposed, including sold-out state and live prices', async () => {
      const response = await GET(request()); assert.equal(response.status, 200);
      const body = await response.json();
      assert.equal(body.variants.length, 2);
      assert.equal(body.variants[0].price, 31.73);
      assert.equal(body.variants[0].id, SHOPIFY_VARIANTS.premium[1]);
      assert.equal(body.variants[0].title, 'KiloMystery Box · 1 kg');
      assert.equal(body.variants[1].available, false);
      assert.equal(body.variants[0].description, 'New description');
      assert.deepEqual(body.variants.map(variant => variant.image), [image, image]);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.ok(!JSON.stringify(body).includes('private-fixture-token'));
    });
    await t.test('Explorer and extra use separate verified variant prices and image from the same storefront', async () => {
      mode = 'offers';
      const response = await GET(new Request(request().url + '?offers'));
      assert.equal(response.status, 200);
      assert.deepEqual((await response.json()).offers, {
        extra: { id: EXTRA_KG_ID, price: 21.90, available: true, image },
        explorer: { id: EXPLORER_ID, price: 329.90, available: true, image },
        returns: {
          S:{id:RETURNS_VARIANTS.S,price:49.90,available:true,image},
          M:{id:RETURNS_VARIANTS.M,price:99.90,available:true,image},
          XL:{id:RETURNS_VARIANTS.XL,price:199.90,available:false,image},
        },
      });
    });
    for (const failure of ['network', 'graphql', 'http']) await t.test(`${failure} failure returns 503 without secrets or static prices`, async () => {
      mode = failure; const response = await GET(request()); assert.equal(response.status, 503);
      assert.deepEqual(await response.json(), { error: 'Catalog unavailable' });
    });
    await t.test('Missing credentials fail closed without an external request', async () => {
      delete process.env.SHOPIFY_STOREFRONT_TOKEN; const before = calls;
      assert.equal((await GET(request())).status, 503); assert.equal(calls, before);
    });
  } finally { global.fetch = originalFetch; }
});

test('Commercial checkout preserves live variant IDs and disables purchases in Preview', async () => {
  process.env.SHOPIFY_STORE_DOMAIN = 'checkout-fixture.myshopify.com';
  process.env.SHOPIFY_STOREFRONT_TOKEN = 'checkout-fixture-token';
  const { POST } = require('../app/api/checkout/create/route.ts');
  const wasVercel = process.env.VERCEL_ENV;
  const product = { shopifyId: SHOPIFY_VARIANTS.premium[5], qty: 1, weightKg: 5, tier: 'Premium' };
  const explorer = { shopifyId: EXPLORER_ID, qty: 1, weightKg: 16, tier: 'Premium' };
  const extra = { shopifyId: EXTRA_KG_ID, qty: 1, weightKg: 1, tier: 'Premium' };
  const returns = {shopifyId:RETURNS_VARIANTS.M,qty:2,weightKg:17,tier:"Amazon Returns"};
  const checkout = items => POST(new Request('https://catalog.test/api/checkout/create', {
    method: 'POST', body: JSON.stringify({ items, orderNote: 'Bonus ruota' }),
  }));
  let payload, warnings=[];
  global.fetch = async (url, options) => {
    assert.match(url, /^https:\/\/checkout-fixture\.myshopify\.com\/api\//);
    payload = JSON.parse(options.body);
    return Response.json({ data: { cartCreate: { cart: { checkoutUrl: 'https://checkout.test/cart' }, userErrors: [], warnings } } });
  };
  try {
    process.env.VERCEL_ENV = 'preview';
    assert.equal((await checkout([product, explorer, extra])).status, 403);
    process.env.VERCEL_ENV = 'production';
    assert.equal((await checkout([{ shopifyId: SHOPIFY_VARIANTS.standard[5] }])).status, 400);
    assert.equal((await checkout([product, { shopifyId: LEGACY_EXTRA_ID }])).status, 400);
    assert.equal((await checkout([extra])).status, 400);
    assert.equal((await checkout([explorer, extra])).status, 400);
    assert.equal((await checkout([returns, extra])).status, 400);
    assert.equal((await checkout([{...returns,qty:1.5}])).status, 400);
    assert.equal(payload, undefined);
    for (const lines of [[product, extra], [returns, explorer], [product, returns, explorer, extra]]) {
      const result = await checkout(lines);
      assert.equal(result.status, 200);
      assert.deepEqual(payload.variables.input.lines.map(line => line.merchandiseId),
        lines.map(item => `gid://shopify/ProductVariant/${item.shopifyId}`));
      assert.doesNotMatch(JSON.stringify(payload.variables.input), /premium|standard|spinEligible|Bonus ruota|rewards|ticket/i);
      assert.equal(payload.variables.input.attributes.find(row=>row.key==="orderedKg").value,String(lines.includes(product)?6:0));
      for(const entry of payload.variables.input.lines.filter(line=>[EXPLORER_ID,RETURNS_VARIANTS.M].some(id=>line.merchandiseId.endsWith(id)))) assert.equal(entry.attributes,undefined);
    }
    warnings=[{code:"MERCHANDISE_NOT_ENOUGH_STOCK"}];
    assert.equal((await checkout([returns])).status,409);
  } finally {
    global.fetch = originalFetch;
    if (wasVercel === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = wasVercel;
  }
});

test('Meta CAPI Purchase preserves Shopify variant IDs and the checkout event ID', async () => {
  const names = ['META_PIXEL_ID', 'META_CAPI_ACCESS_TOKEN', 'META_TEST_EVENT_CODE'];
  const previous = names.map(name => process.env[name]);
  process.env.META_PIXEL_ID = '123456789000001';
  process.env.META_CAPI_ACCESS_TOKEN = 'fixture-token';
  delete process.env.META_TEST_EVENT_CODE;
  const eventId = 'fixture-checkout-sid';
  const box = { id: SHOPIFY_VARIANTS.premium[5], item_price: 122.50, quantity: 1 };
  const extra = { id: EXTRA_KG_ID, item_price: 21.90, quantity: 1 };
  const returns = { id: RETURNS_VARIANTS.M, item_price: 99.90, quantity: 2 };
  const explorer = { id: EXPLORER_ID, item_price: 329.90, quantity: 1 };
  const items=[box,returns,explorer,extra];
  let checked = false;
  global.fetch = async (url, options) => {
    assert.equal(new URL(url).origin, 'https://graph.facebook.com');
    assert.equal(options.method, 'POST');
    const [event] = JSON.parse(options.body).data;
    assert.equal(event.event_name, 'Purchase');
    assert.equal(event.event_id, eventId);
    assert.deepEqual(event.custom_data, {
      currency: 'EUR', value: 674.10, order_id: 'order-fixture', content_type: 'product',
      content_ids: items.map(item=>item.id), contents: items,
    });
    checked = true;
    return Response.json({ events_received: 1 });
  };
  try {
    const { sendMetaPurchase } = require('../app/lib/meta-capi.ts');
    await sendMetaPurchase({ eventId, value: 674.10, currency: 'EUR', orderId: 'order-fixture', contents: items });
    assert.ok(checked);
  } finally {
    global.fetch = originalFetch;
    names.forEach((name, index) => {
      if (previous[index] === undefined) delete process.env[name];
      else process.env[name] = previous[index];
    });
  }
});
