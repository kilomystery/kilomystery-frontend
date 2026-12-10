const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const { PDFDocument }=require('pdf-lib');
require.extensions['.ts']=(module,filename)=>module._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true},
}).outputText,filename);
const {a4Card,a4Identity,a4Sort,a4Url,a4Search}=require('../app/lib/poporama-a4.ts');
const {buildA4Pdf}=require('../app/lib/poporama-a4-pdf.ts');
const row=(code,sku)=>({codicePP:code,nomeProdotto:'Cassettiera in legno',ean:'0012345678901',retail:99.90,prezzoPoporama:45,grado:'N',
  stocklear:{sku,immagineProdotto:'https://cdn.stocklear.com/example.jpg',immagineSecondaria:'0'}});
test('Stocklear A4 fallback, provenance, manual overrides and grouping preserve distinct PP units',()=>{
  const article=row('PP-000001','0010'), other=row('PP-000002','0002');
  const data={online:{},manual:{'PP-000003':{parent:article.codicePP}}};
  assert.deepEqual(a4Sort([article,other]).map(a=>a.codicePP),[other.codicePP,article.codicePP]);
  assert.match(a4Search(article),/0012345678901/);
  assert.match(a4Search(article),/0010/);
  assert.equal(a4Url('http://127.0.0.1/'), '');
  assert.equal(a4Url('https://name:password@vidaxl.it/'), '');
  const fallback=a4Card(article,data);
  assert.equal(fallback.retail,99.9);
  assert.equal(fallback.onlinePrice,undefined);
  assert.deepEqual(fallback.images,[article.stocklear.immagineProdotto]);
  assert.deepEqual(fallback.components,['PP-000003']);
  const id=a4Identity(article.stocklear.sku,article.ean,article.codicePP);
  data.online[id]={status:'verified',checkedAt:'2026-12-09T12:00:00Z',price:79.9,source:'https://www.vidaxl.it/item'};
  data.manual[article.codicePP]={onlinePrice:81,onlineSource:'https://www.vidaxl.it/item',updatedAt:'2026-12-09T13:00:00Z'};
  const manual=a4Card(article,data);
  assert.equal(manual.onlinePrice,81);
  assert.equal(manual.verifiedAt,'2026-12-09T13:00:00Z');
  assert.equal(a4Card({...article,codicePP:'PP-000004'},data).onlinePrice,79.9);
});
test('A4 PDF contains a portrait page for each PP, with printable EUR and QR for its own card',async()=>{
  const cards=['PP-000001','PP-000002'].map(code=>{
    const article=row(code,code);
    return a4Card(article,{online:{},manual:{[code]:{images:[],description:'Dimensioni 12 × 30 cm; finitura à la carte.'}}});
  });
  const links=[], progress=[];
  const data=await buildA4Pdf(cards,pp=>{links.push(pp);return `https://www.kilomystery.com/it/schede?pp=${pp}`;},n=>progress.push(n));
  const result=await PDFDocument.load(data);
  assert.deepEqual(progress,[1,2]);
  assert.deepEqual(links,['PP-000001','PP-000002']);
  for(const p of result.getPages()) assert.deepEqual(p.getSize(),{width:595.28,height:841.89});
});
test('authorized lookup verifies Italian source and exact identifiers, with safe fallback',async()=>{
  const {lookupA4}=require('../app/lib/poporama-a4-server.ts');
  const previous=process.env.POPORAMA_VIDAXL_FEED_URL;
  const fetchOriginal=global.fetch;
  try {
    delete process.env.POPORAMA_VIDAXL_FEED_URL;
    global.fetch=async()=>{throw new Error('unexpected network')};
    assert.equal((await lookupA4('0012345678901','sku')).status,'manifest');
    process.env.POPORAMA_VIDAXL_FEED_URL='https://catalog.test/item';
    let sku='sku';
    global.fetch=async(url,request)=>{
      assert.equal(url.origin,'https://catalog.test');
      assert.equal(url.searchParams.get('market'),'IT');
      assert.equal(url.searchParams.get('ean'),'0012345678901');
      assert.equal(request.redirect,'error');
      return Response.json({market:'IT',ean:'0012345678901',sku,url:'https://www.vidaxl.it/item',
        currency:'EUR',price:79.95,description:'Descrizione da fonte autorizzata',features:['Legno'],images:['0']});
    };
    const exact=await lookupA4('0012345678901','sku');
    assert.equal(exact.status,'verified'); assert.equal(exact.price,79.95); assert.deepEqual(exact.images,[]);
    sku='altro';
    assert.equal((await lookupA4('0012345678901','sku')).status,'failed');
  } finally { global.fetch=fetchOriginal;if(previous===undefined)delete process.env.POPORAMA_VIDAXL_FEED_URL;else process.env.POPORAMA_VIDAXL_FEED_URL=previous; }
});
test('Stocklear search preserves both identifiers and original links while escaping hostile text',()=>{
  const {stocklearLink,stocklearSearch}=require('../app/lib/poporama-stocklear-media.ts');
  assert.equal(stocklearLink('javascript:alert(1)'),'');
  assert.equal(stocklearLink('https://www.vidaxl.it/originale?variant=001'),'https://www.vidaxl.it/originale?variant=001');
  const input={sku:'00040',ean:'8000000000001',name:'Panca da giardino'};
  const google=new URL(stocklearSearch({...input,italy:false})).searchParams.get('q');
  assert.match(google,/Panca da giardino.*"00040".*"8000000000001"/);
  assert.match(new URL(stocklearSearch({...input,italy:true})).searchParams.get('q'),/^site:vidaxl.it .*OR/);
});
test('customer A4 strikes the manifest list price and omits verification and unavailable data',async()=>{
  const {PDFPage}=require('pdf-lib');
  const printed=[], strokes=[];
  const oldText=PDFPage.prototype.drawText,oldLine=PDFPage.prototype.drawLine;
  PDFPage.prototype.drawText=function(value,options){printed.push({page:this,value,...options});return oldText.call(this,value,options);};
  PDFPage.prototype.drawLine=function(options){strokes.push({page:this,...options});return oldLine.call(this,options);};
  try {
    const article={...row('PP-000004','sku'),retail:100,prezzoPoporama:45};
    const identity=a4Identity(article.stocklear.sku,article.ean,article.codicePP);
    const present=a4Card(article,{online:{[identity]:{status:'verified',price:89,
      source:'https://example.test/hidden',checkedAt:'2026-12-09T12:00:00Z'}},
      manual:{[article.codicePP]:{images:[],retail:123,onlinePrice:98,onlineSource:'https://example.test/hidden'}}});
    const missing=a4Card({...article,codicePP:'PP-000005',retail:0,prezzoValido:false,ean:'',stocklear:undefined},{online:{},manual:{}});
    const bytes=await buildA4Pdf([present,missing],pp=>'https://example.test/'+pp);
    assert.equal((await PDFDocument.load(bytes)).getPageCount(),2);
    const manifest=printed.find(line=>line.value.includes('100,00'));
    const poporama=printed.find(line=>line.value.includes('45,00'));
    assert.ok(manifest&&poporama&&poporama.size>manifest.size);
    assert.ok(strokes.some(stroke=>stroke.page===manifest.page&&stroke.start.x===manifest.x&&stroke.start.y>manifest.y));
    const contents=printed.map(line=>line.value).join(' ');
    assert.match(contents,/Prezzo di listino/);assert.match(contents,/Prezzo Poporama/);
    assert.doesNotMatch(contents,/123,00|98,00|89,00|hidden|09\/12|non disponibil|verificat|da definire/);
    const second=printed.filter(line=>line.page!==manifest.page).map(line=>line.value).join(' ');
    assert.doesNotMatch(second,/Prezzo|Dimensioni|Fotografia|Caratteristiche|SKU|EAN/);
  } finally {PDFPage.prototype.drawText=oldText;PDFPage.prototype.drawLine=oldLine;}
});

test('Stocklear A4 and A6 fit long articles and their photos, with a conservative print-only crop', async () => {
  const sharp = require('sharp');
  const { PDFPage } = require('pdf-lib');
  const { fetchA4Image } = require('../app/lib/poporama-a4-image-server.ts');
  const { downloadPoporamaLabelsPdf, stocklearLabelMedia } = require('../app/components/PoporamaLabelPdf.ts');
  const article = {
    ...row('PP-000011', '000015'), retail: 199.90, prezzoPoporama: 89.95,
    nomeProdotto: 'Mobile da giardino in legno massello, con ripiani e ante a chiusura magnetica, finitura naturale e kit per il montaggio. Dimensioni 120x45x180 cm',
    stocklear: { sku: '000015', immagineProdotto: 'https://cdn.stocklear.com/portrait.png', immagineSecondaria: 'https://cdn.stocklear.com/wide.png' },
  };
  const blank = { ...row('PP-000012', ''), nomeProdotto: 'Fodera da esterno', retail: 0, prezzoValido: false, ean: '',
    stocklear: { sku: '', immagineProdotto: '', immagineSecondaria: '' } };
  const pictures = new Map([
    [article.stocklear.immagineProdotto, { width: 420, height: 700, rect: [131, 167, 146, 410], color: '#94613c' }],
    [article.stocklear.immagineSecondaria, { width: 800, height: 280, rect: [0, 60, 800, 150], color: '#6f543e' }],
  ]);
  const sources = new Map(await Promise.all([...pictures.entries()].map(async ([url, { width, height, rect, color }]) => {
    const [x, y, w, h] = rect;
    const svg = `<svg width="${width}" height="${height}"><rect width="100%" height="100%" fill="white"/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"/><path d="M${x},${y+45}h${w} m-${w},42h${w}" stroke="#e1b688" stroke-width="8"/></svg>`;
    return [url, await sharp(Buffer.from(svg)).png().toBuffer()];
  })));
  const articleCard = a4Card(article, { online: {}, manual: { [article.codicePP]: {
    description: 'Mobile da esterno con struttura in legno e ripiani interni. '.repeat(24),
    features: 'Legno massello. Piedini regolabili. Maniglie in metallo. '.repeat(24),
  } } });
  assert.equal(articleCard.dimensions, '120 × 45 × 180 cm');
  assert.equal(a4Card({ ...blank, nomeProdotto: 'Set 2 x 4, codice montaggio' }, { online: {}, manual: {} }).dimensions, undefined);
  const a4Pages = [articleCard, a4Card({
    ...article, codicePP: 'PP-000013', nomeProdotto: 'Panca da giardino in legno per terrazzo',
    stocklear: { ...article.stocklear, immagineProdotto: article.stocklear.immagineSecondaria, immagineSecondaria: '' },
  }, { online: {}, manual: {} }), a4Card(blank, { online: {}, manual: {} })];

  const originalFetch = global.fetch, oldText = PDFPage.prototype.drawText, oldImage = PDFPage.prototype.drawImage;
  const create = URL.createObjectURL, revoke = URL.revokeObjectURL;
  const drawn = [], images = [];
  let download;
  PDFPage.prototype.drawText = function(value, options) {
    drawn.push({ page: this, value, ...options });
    return oldText.call(this, value, options);
  };
  PDFPage.prototype.drawImage = function(image, options) {
    images.push({ page: this, image, ...options });
    return oldImage.call(this, image, options);
  };
  global.fetch = async url => {
    const request = new URL(url, 'http://localhost');
    if (request.hostname === 'localhost') {
      assert.equal(request.searchParams.get('stampa'), '1');
      const result = await fetchA4Image(request.searchParams.get('url'), true);
      return result.status === 200 ? new Response(result.jpeg) : new Response(null, { status: result.status });
    }
    const source = sources.get(request.href);
    return source ? new Response(source, { headers: { 'content-type': 'image/png' } }) : new Response(null, { status: 404 });
  };
  global.window = { location: { origin: 'http://localhost', pathname: '/it/poporama-test/lotti/stocklear-vidaxl' } };
  global.document = { createElement: () => ({ click() {} }), body: { appendChild() {}, removeChild() {} } };
  URL.createObjectURL = blob => { download = blob; return 'blob:stocklear-print'; };
  URL.revokeObjectURL = () => {};
  try {
    const cropped = await fetchA4Image(article.stocklear.immagineProdotto, true);
    const portrait = await sharp(cropped.jpeg).metadata();
    assert.ok(portrait.width < 420 && portrait.height < 700);
    const edgeToEdge = await fetchA4Image(article.stocklear.immagineSecondaria, true);
    assert.equal((await sharp(edgeToEdge.jpeg).metadata()).width, 800);
    const a4 = await buildA4Pdf(a4Pages, pp => 'https://example.test/it/poporama-test/articoli/' + pp, undefined, async url => (await fetchA4Image(url, true)).jpeg);
    assert.equal((await PDFDocument.load(a4)).getPageCount(), 3);
    const labels = a4Pages.map(({ article: item }) => ({
      code: item.codicePP, model: item.nomeProdotto, brand: '', productType: '',
      grade: 'N', testDate: '', referencePrice: String(item.retail), poporamaPrice: String(item.prezzoPoporama),
      priceValid: item.prezzoValido, stocklear: stocklearLabelMedia(item.stocklear),
    }));
    await downloadPoporamaLabelsPdf(labels);
    const a6 = await download.arrayBuffer();
    const pdf = await PDFDocument.load(a6);
    assert.equal(pdf.getPageCount(), 3);
    assert.ok(Math.abs(pdf.getPage(0).getHeight() - 148 * 72 / 25.4) < 0.01);
    assert.deepEqual([...new Set(images.map(image => image.page))].map(page => images.filter(image => image.page === page).length), [3, 2, 1, 2, 2, 1]);
    assert.ok(drawn.some(line => line.value === 'Risparmi il 55%'));
    assert.ok(drawn.some(line => line.value.includes('120 × 45 × 180 cm')));
    assert.ok(drawn.every(({ page, x, y, value, size, font }) =>
      x >= 0 && y >= 0 && x + font.widthOfTextAtSize(value, size) <= page.getWidth() + .01 && y + size <= page.getHeight()));
    assert.ok(images.every(({ page, x, y, width, height }) =>
      x >= 0 && y >= 0 && x + width <= page.getWidth() && y + height <= page.getHeight()));
    if (process.env.POPORAMA_PRINT_SAMPLES_DIR) {
      const path = require('node:path');
      fs.writeFileSync(path.join(process.env.POPORAMA_PRINT_SAMPLES_DIR, 'Poporama-A4-prova.pdf'), a4);
      fs.writeFileSync(path.join(process.env.POPORAMA_PRINT_SAMPLES_DIR, 'Poporama-A6-prova.pdf'), Buffer.from(a6));
    }
  } finally {
    global.fetch = originalFetch;
    PDFPage.prototype.drawText = oldText;
    PDFPage.prototype.drawImage = oldImage;
    URL.createObjectURL = create;
    URL.revokeObjectURL = revoke;
    delete global.window;
    delete global.document;
  }
});
