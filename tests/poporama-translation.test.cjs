const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const XLSX = require('xlsx');
const root = path.resolve(__dirname, '..');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  fileName: filename,
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
}).outputText, filename);
require.extensions['.tsx'] = require.extensions['.ts'];
const originalLoad = Module._load;
Module._load = function(name, parent, main) {
  if (name === '@/app/lib/poporama-auth') return { requirePoporamaSession: async () => null };
  if (name.startsWith('@/')) name = path.join(root, name.slice(2));
  return originalLoad.call(this, name, parent, main);
};
process.env.SHOPIFY_SHOP = 'translation-fixture'; process.env.SHOPIFY_CLIENT_ID = 'fixture'; process.env.SHOPIFY_CLIENT_SECRET = 'fixture'; process.env.POPORAMA_SESSION_SECRET = 'translation-fixture-secret-32-characters'; process.env.POPORAMA_ACCESS_PIN = 'fixture'; process.env.DEEPL_API_KEY = 'fixture';
const { parseManifest } = require('../app/lib/poporama-manifest.ts');
const { titleInfo, needsTranslation, withTitle } = require('../app/lib/poporama-titles.ts');
const { protectTitle, validateTranslation, translateCached, titleKey } = require('../app/lib/poporama-translation.ts');
const { createJob, uploadChunk, advanceJob } = require('../app/lib/poporama-import-jobs.ts');
const { JOB_TYPE, CACHE_TYPE, CHUNK_TYPE, read } = require('../app/lib/poporama-job-store.ts');
const { field } = require('../app/lib/poporama-shopify.ts');
const articleRoute = require('../app/api/poporama/articoli/route.ts');
const manualTitleRoute = require('../app/api/poporama/articoli/[code]/titolo/route.ts');
let sequence = 1, providerCalls = 0, providerTexts = 0, providerStatus = 200, failJobWrites = 0, stockPages = 0, stealLease = false;
const nodes = new Map(), definitions = new Map();
const key = (type, handle) => `${type}:${handle}`;
const clone = o => JSON.parse(JSON.stringify(o));
function create(type, handle, fields) {
  const node = { id: `gid://shopify/Metaobject/${sequence++}`, handle, type, fields, updatedAt: new Date().toISOString() };
  nodes.set(key(type, handle), node); return node;
}
create('poporama_lotto', 'load-test', [{ key: 'percentuale_grado_n', value: '50' }]);
const realFetch = global.fetch;
global.fetch = async (input, options = {}) => {
  const url = String(input);
  if (url.startsWith('https://api.deepl.com/')) {
    providerCalls++; const body = JSON.parse(options.body); providerTexts += body.text.length;
    assert.ok(body.text.length <= 20); assert.ok(Buffer.byteLength(options.body) < 128 * 1024); assert.equal(body.target_lang, 'IT');
    if (providerStatus !== 200) return Response.json({}, { status: providerStatus, headers: { 'Retry-After': '0' } });
    return Response.json({ translations: body.text.map(text => ({ text: text.replace('Wireless Headphones', 'Cuffie wireless').replace('Cordless Drill', 'Trapano a batteria') })) });
  }
  assert.match(url, /^https:\/\/translation-fixture\.myshopify\.com\//);
  if (url.includes('/oauth/')) return Response.json({ access_token: 'fixture', expires_in: 3600 });
  const { query, variables: v = {} } = JSON.parse(options.body);
  let data;
  if (query.includes('metaobjectDefinitionByType')) data = { metaobjectDefinitionByType: definitions.get(v.type) || null };
  else if (query.includes('metaobjectDefinitionCreate(')) {
    if (!v.definition.type.startsWith('$app:') && Object.hasOwn(v.definition.access || {}, 'admin')) return Response.json({data:{metaobjectDefinitionCreate:{metaobjectDefinition:null,userErrors:[{code:'ADMIN_ACCESS_INPUT_NOT_ALLOWED',field:['definition','access','admin'],message:'Admin access can only be specified on metaobject definitions that have an app-reserved type.'}]}}});
    definitions.set(v.definition.type, { id: `definition-${v.definition.type}`, access: { storefront: "NONE" }, fieldDefinitions: [{ key: 'data', type: { name: 'json' } }] });
    data = { metaobjectDefinitionCreate: { metaobjectDefinition: definitions.get(v.definition.type), userErrors: [] } };
  } else if (query.includes('metaobjectUpsert(')) {
    const type = v.handle.type, handle = v.handle.handle;
    if (type === JOB_TYPE && handle.startsWith('job-') && JSON.parse(v.metaobject.fields[0].value).position > 0 && failJobWrites > 0) { failJobWrites--; return Response.json({}, { status: 503 }); }
    let node = nodes.get(key(type, handle));
    if (!node) node = create(type, handle, v.metaobject.fields); else node.fields = v.metaobject.fields;
    data = { metaobjectUpsert: { metaobject: clone(node), userErrors: [] } };
  } else if (query.includes('metaobjectDelete(')) {
    const entry = [...nodes.entries()].find(([, n]) => n.id === v.id); if (entry) nodes.delete(entry[0]);
    data = { metaobjectDelete: { deletedId: v.id, userErrors: [] } };
  } else if (query.includes('metaobjectCreate(')) {
    const input = v.metaobject;
    if (nodes.has(key(input.type, input.handle))) data = { metaobjectCreate: { metaobject: null, userErrors: [{ code: 'TAKEN', message: 'Handle already exists' }] } };
    else data = { metaobjectCreate: { metaobject: clone(create(input.type, input.handle, input.fields)), userErrors: [] } };
  } else if (query.includes('metaobjectUpdate(')) {
    const node = [...nodes.values()].find(n => n.id === v.id); assert.ok(node);
    for (const f of v.metaobject.fields) { const old = node.fields.find(o => o.key === f.key); if (old) old.value = f.value; else node.fields.push(f); }
    data = { metaobjectUpdate: { metaobject: clone(node), userErrors: [] } };
  } else if (/n\d+: metaobjectByHandle/.test(query)) {
    data = {}; for (const m of query.matchAll(/n(\d+): metaobjectByHandle\(handle: \{type: ("[^"]+"), handle: ("[^"]+")\}/g)) data[`n${m[1]}`] = clone(nodes.get(key(JSON.parse(m[2]), JSON.parse(m[3]))) || null);
  } else if (query.includes('metaobjectByHandle(')) {
    const handle = typeof v.handle === 'string' ? { type: 'poporama_articolo', handle: v.handle } : v.handle;
    data = { metaobjectByHandle: clone(nodes.get(key(handle.type, handle.handle)) || null) };
  } else if (query.includes('metaobject(id:')) data = { metaobject: clone([...nodes.values()].find(n => n.id === v.id) || null) };
  else if (query.includes('metaobjects(')) {
    const type = v.type || 'poporama_articolo';
    if (type === 'poporama_articolo') stockPages++;
    let list = [...nodes.values()].filter(n => n.type === type);
    if (v.query?.includes('handle:job-')) list = list.filter(n => n.handle.startsWith('job-'));
    const start = v.after ? Number(v.after) : 0, first = v.first || 250;
    const slice = list.slice(start, start + first), more = start + first < list.length;
    data = { metaobjects: { nodes: clone(slice), edges: slice.map(node => ({ node: clone(node), cursor: String(start + first) })), pageInfo: { hasNextPage: more, endCursor: more ? String(start + first) : null } } };
  } else throw new Error('Unhandled fixture query: ' + query.slice(0, 120));
  return Response.json({ data });
};
const row = i => ({ nomeProdotto: `Sony Wireless Headphones WH-1000XM5 32 GB SKU-${i % 100}`, retail: 400, costoManifest: 100, asin: 'SAME-ASIN', ean: `000${i}`, upc: '', fnsku: '', lpn: `LPN-LONG-FULL-${i}-1234567890`, palletId: '', condizioneOriginale: 'Customer Damage', categoria: '', sottocategoria: '' });
async function finish(handle, max = 2000) {
  for (let i = 0; i < max; i++) { const job = await advanceJob(handle); if (job?.phase === 'completed') return job; assert.notEqual(job?.phase, 'failed', job?.error); }
  throw new Error('Job did not complete');
}
test('automatic manifest translation and durable large imports', async t => {
  await t.test('CSV, XLS and XLSX preserve row counts, identifiers, Retail and distinct COGS', () => {
    const csv = 'Item Desc;ASIN;EAN;LPN;Retail;COGS\r\n"Sony Wireless Headphones WH-1000XM5 32 GB";DUP;000012345;LPN123456789012345678;399,99;100,01\r\n"Sony Wireless Headphones WH-1000XM5 32 GB";DUP;000012346;LPN2;399,99;\r\n';
    const rows = parseManifest(Buffer.from(csv), 'manifest.csv');
    assert.equal(rows.length, 2); assert.equal(rows[0].ean, '000012345'); assert.equal(rows[0].retail, 399.99); assert.equal(rows[0].costoManifest, 100.01); assert.equal(rows[1].costoManifest, null);
    for (const bookType of ['xls', 'xlsx']) {
      const book = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet([{ 'Item Desc': row(0).nomeProdotto, Retail: 400, COST: 100, EAN: '0000123' }]), 'Amazon');
      const parsed = parseManifest(XLSX.write(book, { type: 'buffer', bookType }), `manifest.${bookType}`);
      assert.equal(parsed.length, 1); assert.equal(parsed[0].ean, '0000123'); assert.equal(parsed[0].costoManifest, 100);
    }
  });
  await t.test('large CSV and Excel parse all 5000 rows without dropping duplicate titles or leading zeros', () => {
    const records = Array.from({length:5000},(_,i)=>({'Item Desc':row(i).nomeProdotto, Retail:400, COGS:100, EAN:`000${i}`, LPN:row(i).lpn}));
    const csv = ['Item Desc;Retail;COGS;EAN;LPN', ...records.map(r=>[r['Item Desc'],r.Retail,r.COGS,r.EAN,r.LPN].join(';'))].join('\n');
    assert.equal(parseManifest(Buffer.from(csv),'large.csv').length,5000);
    const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,XLSX.utils.json_to_sheet(records),'Amazon');
    const parsed=parseManifest(XLSX.write(book,{type:'buffer',bookType:'xlsx'}),'large.xlsx');
    assert.equal(parsed.length,5000);assert.equal(parsed[4999].ean,'0004999');assert.equal(parsed[4999].lpn,row(4999).lpn);
  });
  await t.test('natural title translation protects model/brand/technical data and rejects changed numbers', () => {
    const original = 'Sony Wireless Headphones WH-1000XM5 32 GB';
    const marked = protectTitle(original); assert.ok(marked.includes('<keep>Sony</keep>')); assert.ok(marked.includes('<keep>WH-1000XM5</keep>')); assert.ok(marked.includes('<keep>32 GB</keep>'));
    assert.equal(validateTranslation(original, marked.replace('Wireless Headphones', 'Cuffie wireless')), 'Sony Cuffie wireless WH-1000XM5 32 GB');
    assert.throws(() => validateTranslation(original, marked.replace('32 GB', '64 GB')), /alterat/);
    assert.throws(() => validateTranslation(original, marked.replace('Sony', 'MARCHIO')), /alterat/);
  });
  await t.test('schema setup refuses an existing public type without altering products or definitions', async () => {
    definitions.set(JOB_TYPE,{id:'public-definition',access:{storefront:'PUBLIC_READ'},fieldDefinitions:[{key:'data',type:{name:'json'}}]});
    const count=nodes.size;
    await assert.rejects(()=>createJob({kind:'import',lottoHandle:'load-test',total:1,digest:'f'.repeat(64)}),/non privato/);
    assert.equal(nodes.size,count);assert.equal(definitions.get(JOB_TYPE).access.storefront,'PUBLIC_READ');
    definitions.delete(JOB_TYPE);
  });
  await t.test('Stocklear units preserve identifiers, metadata and explicit COGS, independently of Amount', async () => {
    const headers = ['Name', 'EAN', 'SKU', 'RRP', 'Quantity', 'OMP', 'Amount', 'Quality', 'Weight', 'Product picture', 'Secondary product picture', 'Source URL', 'Brand', 'Category', 'COGS'];
    const record = ['Sony Wireless Headphones WH-1000XM5', 123456789012, 42, 99.95, 2, 79.90, 199.90, 'Returns', 1.234, 0, 'https://example.test/secondary.png', 'https://example.test/item', 'Sony', 'Audio', 30];
    const sheet = XLSX.utils.aoa_to_sheet([headers, record]);
    sheet.B2.z = '0.00E+00';
    sheet.C2.z = '000000';
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'Worksheet');
    const parse = () => parseManifest(XLSX.write(book, { type: 'buffer', bookType: 'xlsx' }), 'stocklear.xlsx');
    const rows = parse();
    assert.equal(rows.length, 2);
    const [first, second] = rows;
    assert.equal(first.ean, '123456789012');
    assert.equal(first.asin, ''); assert.equal(first.lpn, '');
    assert.equal(first.retail, 99.95); assert.equal(first.costoManifest, 30);
    assert.equal(first.condizioneOriginale, 'Returns'); assert.equal(first.categoria, 'Audio');
    assert.deepEqual(first.stocklear, { sku: '000042', prezzoMercato: 79.9, valoreTotaleDichiarato: 199.9, peso: '1.234',
      immagineProdotto: '', immagineSecondaria: 'https://example.test/secondary.png', linkProdotto: 'https://example.test/item',
      marca: 'Sony', riga: 2, quantita: 2, unita: 1, foglio: 'Worksheet' });
    assert.equal(second.stocklear.unita, 2);
    sheet.E2.v = 1.5;
    assert.throws(parse, /Riga 2: Quantity/);
    sheet.E2.v = 100001;
    assert.throws(parse, /100.000 unità/);

    const lot = create('poporama_lotto', 'stocklear-fixture', [{ key: 'percentuale_grado_n', value: '50' }]);
    const importRows = [...rows, { ...first, ean: '00010001', retail: 0 }];
    const job = await createJob({ kind: 'import', lottoHandle: lot.handle, total: importRows.length, digest: '1'.repeat(64) });
    await uploadChunk(job.handle, 0, importRows);
    const result = await finish(job.handle);
    assert.equal(result.imported, 3); assert.equal(result.translated, 3);
    const units = [...nodes.values()].filter(node => field(node, 'lotto') === lot.id);
    assert.equal(new Set(units.map(node => field(node, 'codice_pp'))).size, 3);
    for (const [index, unit] of units.entries()) {
      assert.equal(field(unit, 'grado'), 'N');
      const hasRetail = importRows[index].retail > 0;
      if (hasRetail) assert.equal(JSON.parse(field(unit, 'prezzo_poporama')).amount, '39.98');
      else assert.equal(field(unit, 'prezzo_poporama'), '');
      assert.deepEqual(JSON.parse(field(unit, 'risultati_test'))._poporamaPricing, { version: 1, manual: null, rule: { base: 'RETAIL', percentage: 40 }, valid: hasRetail });
      assert.deepEqual(JSON.parse(field(unit, 'risultati_test'))._poporamaStocklear, importRows[index].stocklear);
      nodes.delete(key(unit.type, unit.handle));
    }
  });
  await t.test('A4 background state, retry and multi-carton corrections persist by lot without changing articles', async () => {
    const { a4State, enqueueA4, advanceA4, saveManualA4 } = require('../app/lib/poporama-a4-server.ts');
    const lot = create('poporama_lotto', 'a4-fixture', []);
    const stock = [
      ['PP-890001','SKU-1','8000000000001'], ['PP-890002','SKU-2','8000000000002'],
      ['PP-890003','SKU-3','8000000000003'], ['PP-890004','SKU-4','8000000000004'],
    ].map(([code,sku,ean])=>create('poporama_articolo',code.toLowerCase(),[
      {key:'lotto',value:lot.id},{key:'codice_pp',value:code},{key:'ean',value:ean},
      {key:'risultati_test',value:JSON.stringify({_poporamaStocklear:{sku}})},
    ]));
    try {
      const job = await enqueueA4(lot.id, stock.map(node=>field(node,'codice_pp')), false);
      assert.equal(job.cursor, 0);
      assert.equal((await advanceA4(lot.id)).cursor, 3);
      assert.equal((await advanceA4(lot.id)).done, true);
      const state = await a4State(lot.id);
      assert.equal(state.job.fallback, 4);
      assert.equal(Object.keys(state.data.online).length, 4);
      await saveManualA4(lot.id, 'PP-890002', {parent:'PP-890001', cartons:2, description:'Cartone aggiuntivo'});
      await assert.rejects(() => saveManualA4(lot.id, 'PP-890001', {parent:'PP-890002'}), /scheda principale/);
      assert.equal((await a4State(lot.id)).data.manual['PP-890002'].parent, 'PP-890001');
      assert.deepEqual(JSON.parse(field(stock[1],'risultati_test')), {_poporamaStocklear:{sku:'SKU-2'}});
      const retried = await enqueueA4(lot.id, ['PP-890001'], true);
      assert.equal(retried.done, false);
      assert.equal((await advanceA4(lot.id)).fallback, 1);
    } finally { for(const unit of stock) nodes.delete(key(unit.type,unit.handle)); }
  });
  await t.test('Stocklear media refresh previews, persists and retries without rewriting article data', async () => {
    const { POST: refresh } = require('../app/api/poporama/manifest/stocklear/[lotto]/route.ts');
    const { stocklearMediaForLot } = require('../app/lib/poporama-stocklear-media-store.ts');
    const lot=create('poporama_lotto','stcklear-vidaxl-fixture',[]);
    const bstock=create('poporama_lotto','bstock-old-fixture',[]);
    const prices=JSON.stringify({_poporamaPricing:{version:1,manual:49.9,valid:true},_poporamaTitle:{version:1,italian:'Nome conservato'}});
    const old=['PP-790001','PP-790002','PP-790003'].map((code,index)=>create('poporama_articolo',code.toLowerCase(),[
      {key:'lotto',value:lot.id},{key:'codice_pp',value:code},{key:'ean',value:index===2?'8000000000033':'8000000000019'},
      {key:'grado',value:'A'},{key:'prezzo_poporama',value:JSON.stringify({amount:'49.90',currency_code:'EUR'})},{key:'risultati_test',value:prices},
    ]));
    const snapshots=clone(old);
    const file=XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(file,XLSX.utils.aoa_to_sheet([
      ['Name','SKU','EAN','RRP','Quantity','Quality','Amount','Product picture','Secondary product picture','Source URL'],
      ['Sedia','00012','8000000000019',99,2,'A',198,'https://cdn.stocklear.com/chair.jpg','https://cdn.stocklear.com/detail.jpg','https://www.vidaxl.it/item'],
      ['Tavolo A','022','8000000000033',129,1,'A',129,'https://cdn.stocklear.com/table-a.jpg','','https://www.vidaxl.it/a'],
      ['Tavolo B','023','8000000000033',129,1,'A',129,'https://cdn.stocklear.com/table-b.jpg','','https://www.vidaxl.it/b'],
    ]),'Worksheet');
    const bytes=XLSX.write(file,{type:'buffer',bookType:'xlsx'});
    async function analyze(handle=lot.handle) {
      const body=new FormData();
      body.set('file',new File([bytes],'stocklear.xlsx'));
      const request=new Request('http://localhost',{method:'POST',body});
      return refresh(request,{params:Promise.resolve({lotto:handle})});
    }
    const apply=async(token,handle=lot.handle)=>refresh(new Request('http://localhost',{
      method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token}),
    }),{params:Promise.resolve({lotto:handle})});
    try {
      const preview=await (await analyze()).json();
      assert.equal(preview.matched,2); assert.equal(preview.ambiguous,1);
      assert.deepEqual(await stocklearMediaForLot(lot.id),{});
      assert.equal((await analyze(bstock.handle)).status,400);
      assert.equal((await apply(preview.batches[0],bstock.handle)).status,400);
      assert.equal((await apply(preview.batches[0]+'!')).status,400);
      const first=await (await apply(preview.batches[0])).json();
      assert.equal(first.updated,2);
      assert.equal((await (await apply(preview.batches[0])).json()).unchanged,2);
      const stored=await stocklearMediaForLot(lot.id);
      for(const code of Object.keys(stored)){
        assert.equal(stored[code].sku,'00012');
        assert.equal(stored[code].immagineSecondaria,'https://cdn.stocklear.com/detail.jpg');
        assert.equal(stored[code].linkProdotto,'https://www.vidaxl.it/item');
      }
      assert.equal(stored['PP-790003'],undefined);
      const { GET: loadArticle } = require('../app/api/poporama/articoli/[code]/test/route.ts');
      for (const article of old) {
        const code = field(article, 'codice_pp');
        const response = await loadArticle(new Request('http://localhost'), { params: Promise.resolve({ code }) });
        assert.equal(response.status, 200);
        const { articolo } = await response.json();
        assert.equal(articolo.stocklearLabel, true);
        assert.equal(articolo.stocklear?.immagineProdotto, stored[code]?.immagineProdotto);
        assert.equal(articolo.prezzoPoporama, 49.9);
      }
      assert.equal((await (await analyze()).json()).matched,0);
      assert.deepEqual(old,snapshots);
    } finally {for(const node of old)nodes.delete(key(node.type,node.handle));}
  });
  await t.test('direct A4 PDF uses the exact article ID when two units share SKU and EAN', async () => {
    const { PDFDocument, PDFRawStream, decodePDFRawStream }=require('pdf-lib');
    const sharp=require('sharp');
    const { GET: print }=require('../app/api/poporama/schede-a4/stampa/route.ts');
    const { a4PrintHref }=require('../app/lib/poporama-a4.ts');
    const { saveManualA4 }=require('../app/lib/poporama-a4-server.ts');
    const lot=create('poporama_lotto','direct-a4-fixture',[]);
    const jpeg=await sharp({create:{width:10,height:10,channels:3,background:'#fde68a'}}).jpeg().toBuffer();
    const units=['PP-790010','PP-790011'].map((code,index)=>create('poporama_articolo',code.toLowerCase(),[
      {key:'lotto',value:lot.id},{key:'codice_pp',value:code},{key:'ean',value:'8000000000033'},
      {key:'grado',value:index===0?'B':'N'},{key:'prezzo_poporama',value:index===0?'50.10':'22.75'},
      {key:'retail',value:index===0?'112.90':'49.75'},{key:'nome_prodotto',value:'Originale'},
      {key:'risultati_test',value:JSON.stringify({_poporamaStocklear:{sku:'SAME-SKU',immagineProdotto:'https://cdn.stocklear.com/example.jpg'},
        _poporamaTitle:{version:1,original:'Originale',italian:index===0?'Sedia di controllo':'Sedia italiana scelta'}})},
    ]));
    const previous=global.fetch;
    try {
      await saveManualA4(lot.id,'PP-790011',{description:'Descrizione manuale corretta'});
      global.fetch=(url,options)=>String(url)==='https://cdn.stocklear.com/example.jpg'
        ? Promise.resolve(new Response(jpeg,{headers:{'content-type':'image/jpeg'}})) : previous(url,options);
      const request=new Request('http://localhost'+a4PrintHref(units[1].id,'it'));
      assert.equal(new URL(request.url).searchParams.get('articolo'),units[1].id);
      const response=await print(request);
      assert.equal(response.status,200);
      assert.equal(response.headers.get('content-type'),'application/pdf');
      assert.equal(response.headers.get('content-disposition'),'inline; filename="POPORAMA_A4_PP-790011.pdf"');
      assert.equal(response.headers.get('cache-control'),'private, no-store');
      const pdf=await PDFDocument.load(await response.arrayBuffer());
      assert.equal(pdf.getPageCount(),1);
      const resources=[];
      const content=[];
      for(const [,object] of pdf.context.enumerateIndirectObjects()) if(object instanceof PDFRawStream){
        if(object.dict.get(require('pdf-lib').PDFName.of('Subtype'))?.toString()==='/Image') resources.push(object);
        try{
          const decoded=Buffer.from(decodePDFRawStream(object).decode()).toString('latin1');
          for(const data of decoded.matchAll(/<([a-f0-9]+)>\s*Tj/gi))content.push(Buffer.from(data[1],'hex').toString('latin1'));
        }catch{}
      }
      const text=content.join(' ');
      for(const expected of ['PP-790011','Sedia italiana scelta','Descrizione manuale corretta','Prezzo di listino','49,75','Prezzo Poporama','22,75','Grado N','SAME-SKU','8000000000033'])assert.ok(text.includes(expected),expected);
      assert.doesNotMatch(text,/PP-790010|Sedia di controllo|50,10|verificat|non disponibil|da definire/i);
      assert.ok(resources.length>=2,'foto del prodotto e QR');
      assert.equal((await print(new Request('http://localhost'+a4PrintHref(lot.id,'it')))).status,404);
      assert.equal((await print(new Request('http://localhost'+a4PrintHref('SAME-SKU','it')))).status,400);
    } finally {global.fetch=previous;for(const unit of units)nodes.delete(key(unit.type,unit.handle));}
  });
  await t.test('original Stocklear workbook recognizes all source lines and imports individual PP units in isolation', { skip: !process.env.POPORAMA_STOCKLEAR_XLSX }, async () => {
    const workbook = process.env.POPORAMA_STOCKLEAR_XLSX;
    const bytes = fs.readFileSync(workbook);
    const body = new FormData();
    body.set('file', new File([bytes], 'order-54590.xlsx'));
    const { POST: parse } = require('../app/api/poporama/manifest/parse/route.ts');
    const response = await parse(new Request('http://localhost/api/poporama/manifest/parse', { method: 'POST', body }));
    assert.equal(response.status, 200);
    const { rows, digest } = await response.json();
    const sheet = XLSX.read(bytes).Sheets.Worksheet;
    const source = XLSX.utils.sheet_to_json(sheet);
    assert.equal(source.length, 544);
    assert.equal(rows.length, 576);
    let offset = 0;
    for (const [index, original] of source.entries()) {
      const rowUnits = rows.slice(offset, offset + original.Quantity);
      for (const [unit, parsed] of rowUnits.entries()) {
        assert.equal(parsed.nomeProdotto, original.Name.trim());
        assert.equal(parsed.ean, String(original.EAN));
        assert.equal(parsed.stocklear.sku, String(original.SKU));
        assert.equal(parsed.retail, Number(original.RRP.toFixed(2)));
        assert.equal(parsed.costoManifest, null);
        assert.equal(parsed.stocklear.quantita, original.Quantity);
        assert.equal(parsed.stocklear.unita, unit + 1);
        assert.equal(parsed.stocklear.riga, index + 2);
        assert.equal(parsed.stocklear.valoreTotaleDichiarato, Number(original.Amount.toFixed(2)));
        assert.equal(parsed.stocklear.prezzoMercato, Number(original.OMP.toFixed(2)));
        assert.equal(parsed.stocklear.peso, String(original.Weight));
        if (original['Product picture'] === 0) assert.equal(parsed.stocklear.immagineProdotto, '');
      }
      offset += original.Quantity;
    }
    assert.equal(offset, rows.length);
    const lot = create('poporama_lotto', 'original-vidaxl-fixture', [{ key: 'percentuale_grado_n', value: '50' }]);
    const job = await createJob({ kind: 'import', lottoHandle: lot.handle, total: rows.length, digest });
    const { CHUNK_SIZE } = require('../app/lib/poporama-job-store.ts');
    for (let offset = 0; offset < rows.length; offset += CHUNK_SIZE) {
      await uploadChunk(job.handle, offset / CHUNK_SIZE, rows.slice(offset, offset + CHUNK_SIZE));
    }
    assert.equal((await finish(job.handle)).imported, 576);
    const units = [...nodes.values()].filter(node => field(node, 'lotto') === lot.id);
    assert.equal(units.length, 576);
    assert.equal(new Set(units.map(node => field(node, 'codice_pp'))).size, 576);
    for (const [index, unit] of units.entries()) {
      assert.equal(field(unit, 'grado'), 'N');
      assert.deepEqual(JSON.parse(field(unit, 'risultati_test'))._poporamaStocklear, rows[index].stocklear);
      nodes.delete(key(unit.type, unit.handle));
    }
  });
  await t.test('truck 391 packing list joins all 544 Stocklear references without rewriting existing articles', {
    skip: !process.env.POPORAMA_VIDAXL_XLSX || !process.env.POPORAMA_STOCKLEAR_XLSX,
  }, async () => {
    const { POST: packing } = require('../app/api/poporama/manifest/vidaxl/[lotto]/route.ts');
    const { parseVidaXLPacking, matchVidaXLPacking } = require('../app/lib/poporama-vidaxl-packing.ts');
    const { packingSearchTerms } = require('../app/lib/poporama-vidaxl-packing-types.ts');
    const { stocklearMediaForLot } = require('../app/lib/poporama-stocklear-media-store.ts');
    const { GET: loadArticle } = require('../app/api/poporama/articoli/[code]/test/route.ts');
    const bytes = fs.readFileSync(process.env.POPORAMA_VIDAXL_XLSX);
    assert.throws(() => parseManifest(bytes, 'truck-391.xlsx'), /Integra packing list vidaXL/);
    const parsed = parseVidaXLPacking(bytes, 'truck-391.xlsx');
    assert.equal(parsed.rows, 572); assert.equal(parsed.cartons, 604); assert.equal(parsed.declared, 604);
    assert.equal(parsed.groups.length, 563);
    assert.equal(parsed.groups.flatMap(group => group.packing.cartons).filter(carton => carton.type === 'Set').length, 114);
    const bstock = create('poporama_lotto', 'bstock-packing-control', []);
    const lot = create('poporama_lotto', 'stocklear-vidaxl-391', [{ key: 'percentuale_grado_n', value: '45' }]);
    const original = parseManifest(fs.readFileSync(process.env.POPORAMA_STOCKLEAR_XLSX), 'source.xlsx');
    const money = n => JSON.stringify({ amount: n.toFixed(2), currency_code: 'EUR' });
    const units = original.map((item, index) => {
      const code = 'PP-' + String(10000 + index).padStart(6, '0');
      const price = Math.round(item.retail * 45) / 100;
      return create('poporama_articolo', code.toLowerCase(), [
        { key: 'lotto', value: lot.id }, { key: 'codice_pp', value: code }, { key: 'ean', value: item.ean },
        { key: 'nome_prodotto', value: item.nomeProdotto }, { key: 'retail', value: money(item.retail) },
        { key: 'grado', value: index % 9 === 0 ? 'A' : 'N' }, { key: 'prezzo_poporama', value: money(price) },
        { key: 'risultati_test', value: JSON.stringify({ _poporamaStocklear: item.stocklear,
          _poporamaPricing: { version: 1, manual: price, valid: true },
          _poporamaTitle: { version: 1, italian: 'Nome italiano già salvato' } }) },
      ]);
    });
    const originalUnits = clone(units);
    const call = (body, target = lot.handle) => packing(new Request('http://localhost/api/poporama/manifest/vidaxl', {
      method: 'POST', ...(body instanceof FormData ? { body } : {
        headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
      }),
    }), { params: Promise.resolve({ lotto: target }) });
    const file = new FormData();
    file.set('file', new File([bytes], 'truck-391.xlsx'));
    try {
      assert.equal((await call(file, bstock.handle)).status, 400);
      const response = await call(file);
      assert.equal(response.status, 200);
      const analysis = await response.json();
      assert.equal(analysis.groups.filter(entry => entry.status === 'matched').length, 544);
      assert.equal(analysis.groups.filter(entry => entry.status === 'missing').length, 19);
      assert.equal(analysis.matched, 576); assert.equal(analysis.patches, 576);
      assert.equal(analysis.physicalCodes, 1098);
      assert.ok(analysis.groups.filter(entry => entry.status === 'matched').every(entry => entry.difference === 0));
      assert.ok(Buffer.byteLength(JSON.stringify(analysis)) < 4 * 1024 * 1024);
      assert.equal(Object.keys(await stocklearMediaForLot(lot.id)).length, 0);
      assert.deepEqual(units, originalUnits);
      for (const [sku, carton, barcode] of [['44501', '362987.A', '8720845110697'], ['361724', '379094.A', '8721012699267']]) {
        const product = analysis.groups.find(entry => entry.packing.salesSku === sku);
        assert.equal(product.matched.length, 1);
        assert.ok(packingSearchTerms(product.packing).includes(carton));
        assert.ok(packingSearchTerms(product.packing).includes(barcode));
        const conflict = matchVidaXLPacking([product], [{ pp: 'PP-12345', commercialSku: sku, commercialEan: '00000000' }]);
        assert.equal(conflict[0].status, 'review');
      }
      const multi = analysis.groups.find(entry => entry.packing.salesSku === '243246');
      assert.equal(multi.quantity, 1); assert.equal(multi.cartonQuantity, 2); assert.equal(multi.matched.length, 1);
      const partial = analysis.groups.find(entry => entry.packing.salesSku === '243620');
      assert.equal(partial.quantity, null); assert.equal(partial.retail, null); assert.equal(partial.cartonQuantity, 2);
      assert.equal((await call({ action: 'apply', token: analysis.batches[0] + 'changed' })).status, 400);
      let updated = 0;
      for (const token of analysis.batches) {
        const result = await call({ action: 'apply', token });
        assert.equal(result.status, 200);
        updated += (await result.json()).updated;
      }
      assert.equal(updated, 576);
      const repeat = await (await call({ action: 'apply', token: analysis.batches[0] })).json();
      assert.equal(repeat.updated, 0); assert.ok(repeat.unchanged > 0);
      assert.equal((await (await call(file)).json()).patches, 0);
      assert.deepEqual(units, originalUnits);
      for (const code of ['44501', '361724']) {
        const entry = analysis.groups.find(entry => entry.packing.salesSku === code);
        const loaded = await loadArticle(new Request('http://localhost'), { params: Promise.resolve({ code: entry.matched[0] }) });
        assert.equal(loaded.status, 200, await loaded.clone().text());
        const { articolo } = await loaded.json();
        assert.deepEqual(articolo.stocklear.packing, entry.packing);
        assert.equal(articolo.nomeProdotto, 'Nome italiano già salvato');
      }
      assert.equal((await call({ action: 'add', token: partial.addToken, complete: false, retail: '100,00' })).status, 400);
      assert.equal((await call({ action: 'add', token: partial.addToken, complete: true, retail: '' })).status, 400);
      const make = await call({ action: 'add', token: partial.addToken, complete: true, retail: '100,00' });
      assert.equal(make.status, 200, await make.clone().text());
      const { job } = await make.json();
      assert.equal((await finish(job.handle)).imported, 1);
      const products = [...nodes.values()].filter(node => field(node, 'lotto') === lot.id);
      assert.equal(products.length, 577);
      const newArticle = products.find(node => field(node, 'ean') === partial.packing.salesEan);
      assert.equal(field(newArticle, 'prezzo_poporama'), money(40));
      assert.equal(field(newArticle, 'grado'), 'N');
      assert.equal((await call({ action: 'add', token: partial.addToken, complete: true, retail: '100,00' })).status, 400);
      assert.deepEqual(units, originalUnits);
    } finally {
      for (const [nodeKey, node] of nodes) if (field(node, 'lotto') === lot.id) nodes.delete(nodeKey);
    }
  });
  await t.test('5000 rows import automatically in bounded blocks with persistent cache and distinct PP for identical ASIN', async () => {
    const job = await createJob({ kind: 'import', lottoHandle: 'load-test', total: 5000, digest: 'a'.repeat(64), fileName: 'large.csv' });
    for (let i = 0; i < 50; i++) await uploadChunk(job.handle, i, Array.from({ length: 100 }, (_, j) => row(i * 100 + j)));
    const before = providerTexts, pageCount = stockPages;
    const result = await finish(job.handle);
    assert.equal(result.imported, 5000); assert.equal(result.translated, 5000); assert.equal(result.untranslated, 0);
    assert.equal(providerTexts - before, 100); assert.ok(stockPages - pageCount <= 2, 'must not scan all stock per article');
    const products = [...nodes.values()].filter(n => n.type === 'poporama_articolo');
    assert.equal(products.length, 5000); assert.equal(new Set(products.map(n => field(n, 'codice_pp'))).size, 5000);
    for (const product of products) {
      assert.ok(titleInfo(product.fields).nomeProdotto.includes('Cuffie wireless')); assert.ok(field(product, 'nome_prodotto').includes('Wireless Headphones'));
      assert.equal(JSON.parse(field(product, 'retail')).amount, '400.00'); assert.equal(JSON.parse(field(product, 'costo_manifest')).amount, '100.00');
      assert.equal(field(product, 'condizione_originale'), 'Customer Damage');
    }
    const duplicate = await createJob({ kind: 'import', lottoHandle: 'load-test', total: 5000, digest: 'a'.repeat(64) });
    assert.equal(duplicate.handle, job.handle); assert.equal(duplicate.phase, 'completed');
  });
  await t.test('checkpoint failure after product creation resumes without duplicate or lost products', async () => {
    const job = await createJob({ kind: 'import', lottoHandle: 'load-test', total: 2, digest: 'b'.repeat(64) });
    await uploadChunk(job.handle, 0, [row(8000), row(8001)]);
    while ((await read(JOB_TYPE, job.handle)).phase === 'allocating') await advanceJob(job.handle);
    const countBefore = [...nodes.values()].filter(n => n.type === 'poporama_articolo').length;
    failJobWrites = 2;
    await assert.rejects(() => advanceJob(job.handle));
    assert.equal([...nodes.values()].filter(n => n.type === 'poporama_articolo').length, countBefore + 1);
    const done = await finish(job.handle);
    assert.equal(done.imported, 2); assert.equal([...nodes.values()].filter(n => n.type === 'poporama_articolo').length, countBefore + 2);
  });
  await t.test('provider quota failure retains original and import completes; missing command retries and protects manual corrections', async () => {
    providerStatus = 456;
    const job = await createJob({ kind: 'import', lottoHandle: 'load-test', total: 2, digest: 'c'.repeat(64) });
    const custom = { ...row(9900), nomeProdotto: 'Bosch Cordless Drill GSR12V 12 V' };
    await uploadChunk(job.handle, 0, [custom, custom]);
    const completed = await finish(job.handle); assert.equal(completed.imported, 2); assert.equal(completed.untranslated, 2);
    const missing = [...nodes.values()].filter(n => n.type === 'poporama_articolo' && needsTranslation(n.fields)); assert.equal(missing.length, 2);
    const first = missing[0];
    const response = await manualTitleRoute.PATCH(new Request('http://localhost', { method: 'PATCH', body: JSON.stringify({ nomeItaliano: 'Bosch Trapano corretto manualmente GSR12V 12 V' }) }), { params: { code: field(first, 'codice_pp') } });
    assert.equal(response.status, 200);
    const manual = titleInfo(first.fields).nomeItaliano; providerStatus = 200;
    await new Promise(resolve => setTimeout(resolve, 2));
    const retry = await createJob({ kind: 'translate', lottoHandle: 'load-test' });
    const done = await finish(retry.handle); assert.equal(done.total, 1); assert.equal(done.translated, 1);
    assert.equal(titleInfo(first.fields).nomeItaliano, manual); assert.equal(titleInfo(first.fields).statoTraduzione, 'manual');
    assert.ok(titleInfo(missing[1].fields).nomeItaliano.includes('Trapano a batteria'));
    const list = await articleRoute.GET(new Request('http://localhost/api/poporama/articoli?details=1'));
    assert.equal((await list.json()).articoli.find(a => a.id === first.id).nomeProdotto, manual);
  });
  await t.test('XML-heavy titles are partitioned by UTF-8 request bytes and each success is cached', async () => {
    const originals=Array.from({length:10},(_,i)=>`BrandX${i} `+'A1 '.repeat(1000));
    const before=providerCalls;await translateCached(originals);assert.ok(providerCalls-before>1);
    const once=providerCalls;await translateCached(originals);assert.equal(providerCalls,once);
  });
  await t.test('signed pre-existing import plans resume their original PP without replacing saved prices', async () => {
    const lot=[...nodes.values()].find(n=>n.type==='poporama_lotto');
    const reservationResponse=await articleRoute.POST(new Request('http://localhost/api/poporama/articoli',{method:'POST',body:JSON.stringify({action:'reservePP',lottoId:lot.id,count:2})}));
    const reservation=await reservationResponse.json();assert.equal(reservationResponse.status,200);
    const original=row(9000);const code=`PP-${String(reservation.from).padStart(6,'0')}`;
    const oldResponse=await articleRoute.POST(new Request('http://localhost/api/poporama/articoli',{method:'POST',body:JSON.stringify({...original,lottoId:lot.id,codicePP:code,grado:'N',percentualePrezzo:50,ppReservation:reservation.ppReservation})}));
    assert.equal(oldResponse.status,200);const previous=nodes.get(key('poporama_articolo',code.toLowerCase()));
    previous.fields.find(f=>f.key==='prezzo_poporama').value=JSON.stringify({amount:'199.99',currency_code:'EUR'});
    const job=await createJob({kind:'import',lottoHandle:'load-test',total:2,digest:'d'.repeat(64),legacyPlan:{handle:'load-test',firstPPNumber:reservation.from,totalRows:2,ppReservation:reservation.ppReservation}});
    await uploadChunk(job.handle,0,[original,row(9001)]);const done=await finish(job.handle);
    assert.equal(done.imported,2);assert.equal(done.reservation.from,reservation.from);assert.equal(JSON.parse(field(previous,'prezzo_poporama')).amount,'199.99');
  });
  await t.test('missing provider credentials retain the source title without making any external request', async () => {
    const secret=process.env.DEEPL_API_KEY;delete process.env.DEEPL_API_KEY;
    try {
      const before=providerCalls;const title='BrandY Cordless Drill MODEL27 27 V';
      const result=(await translateCached([title])).get(titleKey(title));
      assert.equal(result.original,title);assert.equal(result.italian,'');assert.match(result.error,/non configurata/);assert.equal(providerCalls,before);
    } finally {process.env.DEEPL_API_KEY=secret;}
  });
  await t.test('429 retries are bounded; duplicate title failures are cached', async () => {
    providerStatus = 429; const before = providerCalls;
    const input = ['Apple Wireless Headphones MODEL900 64 GB'];
    const first = await translateCached(input); assert.ok(first.get(titleKey(input[0])).error); assert.equal(providerCalls - before, 3);
    await translateCached(input); assert.equal(providerCalls - before, 3);
    providerStatus = 200;
  });
  global.fetch = realFetch;
});
