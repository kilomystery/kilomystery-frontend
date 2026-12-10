// Used only by the isolated UI test server. Never connects to a real Shopify store.
if (process.env.POPORAMA_UI_FIXTURE !== '1' || process.env.SHOPIFY_SHOP !== 'poporama-ui-fixture') {
  throw new Error('The UI fixture requires its dedicated test environment.');
}
const originalFetch = global.fetch;
const money = n => JSON.stringify({ amount: n.toFixed(2), currency_code: 'EUR' });
const fields = values => Object.entries(values).map(([key, value]) => ({ key, value }));
const lot = {
  id: 'gid://shopify/Metaobject/900', handle: 'ui-fixture', type: 'poporama_lotto',
  fields: fields({ codice_lotto: 'UI fixture', percentuale_nuovo: '60', percentuale_grado_a: '55', percentuale_grado_b: '45', percentuale_grado_c: '35', percentuale_grado_n: '50' }),
};
const article = {
  id: 'gid://shopify/Metaobject/901', handle: 'pp-000001', type: 'poporama_articolo',
  createdAt: '2025-01-01T12:00:00Z', updatedAt: '2025-01-01T12:00:00Z',
  fields: fields({ codice_pp: 'PP-000001', lotto: lot.id, nome_prodotto: 'Prodotto storico prova interfaccia', asin: 'ASIN-UI-TEST',
    grado: 'A', stato_vendita: 'DISPONIBILE', retail: money(400), costo_manifest: money(100), prezzo_poporama: money(220),
    percentuale_prezzo: '55', condizione_originale: 'Customer Damage', data_test: '2025-01-01T12:00:00', numero_seriale: 'UI-001',
    risultati_test: JSON.stringify({ accensione: { result: 'OK', note: 'Test storico conservato' } }),
  }),
};
const stocklearLot = {
  id: 'gid://shopify/Metaobject/902', handle: 'stocklear-vidaxl-fixture', type: 'poporama_lotto',
  fields: fields({ fornitore: 'Stocklear' }),
};
const stocklearArticle = {
  ...article, id: 'gid://shopify/Metaobject/903', handle: 'pp-000002',
  fields: fields({
    codice_pp: 'PP-000002', lotto: stocklearLot.id, nome_prodotto: 'Panca da giardino in legno 140x45x40 cm',
    retail: money(200), prezzo_poporama: money(90), grado: 'N', stato_vendita: 'DISPONIBILE',
    risultati_test: JSON.stringify({ _poporamaStocklear: { sku: '00123', immagineProdotto: 'https://cdn.stocklear.com/fixture.jpg' } }),
  }),
};
const imageUrl = 'https://cdn.stocklear.com/fixture.jpg';
global.fetch = async (input, options = {}) => {
  const url = String(input instanceof Request ? input.url : input);
  if (url === imageUrl) {
    const jpeg = await require('sharp')({ create: { width: 450, height: 160, channels: 3, background: '#92654a' } }).jpeg().toBuffer();
    return new Response(jpeg, { headers: { 'content-type': 'image/jpeg' } });
  }
  if (!url.includes('.myshopify.com/')) return originalFetch(input, options);
  if (!url.startsWith('https://poporama-ui-fixture.myshopify.com/')) throw new Error('Live Shopify access blocked by UI fixture.');
  if (url.endsWith('/oauth/access_token')) return Response.json({ access_token: 'offline-ui-fixture', expires_in: 3600 });
  const { query, variables = {} } = JSON.parse(options.body);
  if (query.includes('metaobjectUpdate(')) {
    if (variables.id !== article.id) throw new Error('Unexpected fixture update');
    for (const next of variables.metaobject.fields) {
      const old = article.fields.find(f => f.key === next.key);
      if (old) old.value = next.value; else article.fields.push({ ...next });
    }
    article.updatedAt = new Date().toISOString();
    return Response.json({ data: { metaobjectUpdate: { metaobject: article, userErrors: [] } } });
  }
  if (query.includes('metaobjectByHandle(')) return Response.json({ data: { metaobjectByHandle: [article, stocklearArticle].find(item => item.handle === variables.handle) || null } });
  if (query.includes('query A4Exists')) return Response.json({ data: { metaobjectDefinitionByType: null } });
  if (query.includes('metaobject(id:')) {
    const node = [article, lot, stocklearArticle, stocklearLot].find(item => item.id === variables.id) || null;
    return Response.json({ data: { metaobject: node } });
  }
  if (query.includes('metaobjects(') && query.includes('poporama_lotto')) {
    const aliases = { id: lot.id, handle: lot.handle, type: lot.type };
    const properties = { codiceLotto: 'codice_lotto', percentualeNuovo: 'percentuale_nuovo', percentualeGradoA: 'percentuale_grado_a', percentualeGradoB: 'percentuale_grado_b', percentualeGradoC: 'percentuale_grado_c', percentualeGradoN: 'percentuale_grado_n' };
    for (const [alias, key] of Object.entries(properties)) aliases[alias] = { value: lot.fields.find(f => f.key === key).value };
    return Response.json({ data: { metaobjects: { nodes: [aliases], pageInfo: { hasNextPage: false } } } });
  }
  if (query.includes('metaobjects(')) return Response.json({ data: { metaobjects: { edges: [{ node: article, cursor: article.id }], pageInfo: { hasNextPage: false } } } });
  throw new Error('Unhandled Shopify UI fixture query');
};
