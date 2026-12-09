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
