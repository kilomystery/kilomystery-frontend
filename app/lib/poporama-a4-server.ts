import { stocklearMediaForArticle } from "./poporama-stocklear-media-store";
import { mergeStocklearMedia } from "./poporama-stocklear-media";
import { createHash } from "node:crypto";
import { CHUNK_TYPE, JOB_TYPE, decode, ensureJobSchema, lease, put, read } from "./poporama-job-store";
import { byHandle, byId, field, graphql, manyHandles, page, RetryLater } from "./poporama-shopify";
import { stocklearInfo } from "./poporama-stocklear";
import { moneyOrNull, pricingInfo } from "./poporama-pricing";
import { titleInfo } from "./poporama-titles";
import { a4Card, a4Identity, a4Url, type A4Article, type A4Data, type A4Job, type A4Manual, type A4Online } from "./poporama-a4";

const hash = (value:string) => createHash("sha256").update(value).digest("hex").slice(0,32);
const namespace = (lot:string) => `a4-${hash(lot)}`;
const recordKey = (lot:string, kind:string, id:string) => `${namespace(lot)}-${kind}-${hash(id)}`;
const text = (value:unknown,max = 1800) => typeof value === "string" ? value.trim().slice(0,max) : "";
const price = (value:unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 10000000 ? value : undefined;
const pp = (value:unknown): value is string => typeof value === "string" && /^PP-\d{1,12}$/.test(value);
type Saved = { type:"online"; id:string; value:A4Online } | { type:"manual"; id:string; value:A4Manual };

async function locked<T>(operation:()=>Promise<T>) {
  await ensureJobSchema();
  const free = await lease();
  if (!free) throw new RetryLater("Coda occupata. Riprova tra pochi secondi.",2000);
  try { return await operation(); } finally { await free(); }
}
async function a4StorageExists() {
  const definitions = await graphql("query A4Exists($type:String!){metaobjectDefinitionByType(type:$type){id}}",{type:CHUNK_TYPE});
  return Boolean(definitions.metaobjectDefinitionByType);
}

async function a4Documents(lot: string, kind?: "manual") {
  const data: A4Data = { online:{}, manual:{} };
  const prefix = kind ? `${namespace(lot)}-${kind}-` : `${namespace(lot)}-`;
  let after:string|null = null;
  do {
    const result = await page(CHUNK_TYPE,after,100,`handle:${prefix}*`);
    for (const node of result.nodes) {
      if (!node.handle.startsWith(prefix)) continue;
      const saved = decode<Saved>(node);
      if (saved.type === "online") data.online[saved.id] = saved.value;
      if (saved.type === "manual") data.manual[saved.id] = saved.value;
    }
    const next = result.pageInfo.hasNextPage ? result.pageInfo.endCursor : null;
    if (result.pageInfo.hasNextPage && (!next || next === after)) throw new Error("Paginazione schede non valida.");
    after = next;
  } while (after);
  return data;
}

export async function a4State(lot: string) {
  if (!await a4StorageExists()) return { data: { online: {}, manual: {} } as A4Data, job: null };
  return { data: await a4Documents(lot), job: await read<A4Job>(JOB_TYPE, namespace(lot)) };
}

export async function printableA4Article(id: string) {
  const node = await byId(id);
  if (!node || node.id !== id || node.type !== "poporama_articolo") return null;
  const code = field(node, "codice_pp");
  if (!pp(code)) return null;

  const lot = field(node, "lotto");
  const article: A4Article = {
    id: node.id,
    codicePP: code,
    ...titleInfo(node.fields),
    ean: field(node, "ean"),
    retail: moneyOrNull(field(node, "retail")) ?? 0,
    prezzoPoporama: moneyOrNull(field(node, "prezzo_poporama")) ?? 0,
    prezzoValido: pricingInfo(node.fields).prezzoValido,
    grado: field(node, "grado") || "N",
    stocklear: stocklearInfo(node.fields),
  };
  if (!lot || !await a4StorageExists()) return a4Card(article, { online: {}, manual: {} });

  const [media, data, manual] = await Promise.all([
    stocklearMediaForArticle(lot, code),
    a4Documents(lot, "manual"),
    read<Saved>(CHUNK_TYPE, recordKey(lot, "manual", code)),
  ]);
  if (manual?.type === "manual") data.manual[code] = manual.value;
  article.stocklear = mergeStocklearMedia(article.stocklear, media);
  const identity = a4Identity(article.stocklear?.sku || "", article.ean, code);
  const lookup = await read<Saved>(CHUNK_TYPE, recordKey(lot, "online", identity));
  if (lookup?.type === "online") data.online[identity] = lookup.value;
  return a4Card(article, data);
}
export async function saveManualA4(lot:string, code:unknown, raw:unknown) {
  if (!pp(code) || !raw || typeof raw !== "object") throw new Error("Scheda non valida.");
  const input = raw as Record<string,unknown>;
  return locked(async()=>{
    const parent = input.parent || undefined;
    if (parent && (!pp(parent) || parent === code)) throw new Error("Codice PP principale non valido.");
    const nodes = await manyHandles("poporama_articolo",[code,...(typeof parent === "string" ? [parent] : [])].map(s=>s.toLowerCase()));
    if (nodes.some(node=>!node || field(node,"lotto")!==lot)) throw new Error("Gli articoli devono appartenere al lotto.");
    if (typeof parent === "string") {
      const current = await a4State(lot);
      if (current.data.manual[parent]?.parent || Object.values(current.data.manual).some(item=>item.parent===code)) {
        throw new Error("Collega ogni cartone direttamente a una scheda principale.");
      }
    }
    const cartons = input.cartons === undefined ? undefined : price(input.cartons);
    if (input.cartons !== undefined && (!cartons || !Number.isInteger(cartons) || cartons > 999)) throw new Error("Numero cartoni non valido.");
    const images = Array.isArray(input.images) ? input.images.slice(0,3).map(a4Url) : undefined;
    if (images?.some(link=>!link)) throw new Error("Inserisci indirizzi immagine HTTPS validi.");
    const retail = price(input.retail), onlinePrice = price(input.onlinePrice), onlineSource = a4Url(input.onlineSource);
    if (input.retail !== undefined && retail === undefined || input.onlinePrice !== undefined && (onlinePrice === undefined || !onlineSource)) {
      throw new Error("Prezzo non valido o fonte online HTTPS mancante.");
    }
    const value:A4Manual = { images, cartons, parent:typeof parent==="string"?parent:undefined,
      description:typeof input.description==="string"?text(input.description):undefined,
      features:typeof input.features==="string"?text(input.features):undefined,
      dimensions:typeof input.dimensions==="string"?text(input.dimensions,260):undefined,
      retail, onlinePrice, onlineSource:onlinePrice!==undefined?onlineSource:undefined, updatedAt:new Date().toISOString() };
    await put(CHUNK_TYPE,recordKey(lot,"manual",code),{type:"manual",id:code,value} satisfies Saved);
    return value;
  });
}
export async function enqueueA4(lot:string, input:unknown, retry:boolean) {
  if (!Array.isArray(input) || !input.length || input.length>10000 || !input.every(pp)) throw new Error("Selezione articoli non valida.");
  return locked(async()=>{
    const key = namespace(lot);
    const previous = await read<A4Job>(JOB_TYPE,key);
    if (previous && !previous.done) return previous;
    const job:A4Job = { lot,codes:[...new Set<string>(input)],cursor:0,failed:[],checked:0,fallback:0,retry,done:false,startedAt:Date.now() };
    await put(JOB_TYPE,key,job);
    return job;
  });
}

export async function lookupA4(ean:string, sku:string):Promise<A4Online> {
  const checkedAt = new Date().toISOString();
  const endpoint = a4Url(process.env.POPORAMA_VIDAXL_FEED_URL);
  if (!endpoint || !(ean || sku)) return {status:"manifest",checkedAt,message:"Fonte vidaXL autorizzata non configurata o identificativi assenti."};
  try {
    const url=new URL(endpoint);
    url.searchParams.set("market","IT");
    if (ean) url.searchParams.set("ean",ean);
    if (sku) url.searchParams.set("sku",sku);
    const token=process.env.POPORAMA_VIDAXL_FEED_TOKEN;
    const result=await fetch(url,{headers:{Accept:"application/json",...(token?{Authorization:`Bearer ${token}`}:{})},redirect:"error",cache:"no-store",signal:AbortSignal.timeout(4500)});
    if (!result.ok) throw new Error("Fonte non disponibile");
    const item=await result.json();
    const source=a4Url(item.url);
    const host=source ? new URL(source).hostname : "";
    const sameEAN=!!ean && text(item.ean,80)===ean;
    const sameSKU=!!sku && text(item.sku,100).toUpperCase()===sku.toUpperCase();
    const conflictingEAN=!!ean && !!item.ean && !sameEAN;
    const conflictingSKU=!!sku && !!item.sku && !sameSKU;
    if ((host!=="vidaxl.it" && host!=="www.vidaxl.it") || item.market!=="IT" || !(sameEAN || sameSKU) || conflictingEAN || conflictingSKU) {
      return { status:"failed", checkedAt, message:"Nessuna corrispondenza italiana univoca." };
    }
    const verifiedPrice=item.currency==="EUR" ? price(item.price) : undefined;
    return { status:verifiedPrice!==undefined?"verified":"manifest",checkedAt,source,price:verifiedPrice,
      description:text(item.description),features:text(Array.isArray(item.features)?item.features.filter((v:unknown)=>typeof v==="string").join("\n"):item.features),
      dimensions:text(item.dimensions,260),images:Array.isArray(item.images)?item.images.map(a4Url).filter(Boolean).slice(0,3):[] };
  } catch { return {status:"failed",checkedAt,message:"Recupero online non riuscito. Riprova la scheda."}; }
}
export async function advanceA4(lot?:string) {
  return locked(async()=>{
    let key=lot?namespace(lot):"", job=key?await read<A4Job>(JOB_TYPE,key):null;
    if (!lot) {
      let after:string|null=null;
      do {
        const batch=await page(JOB_TYPE,after,50,"handle:a4-*");
        const active=batch.nodes.find(node=>/^a4-[0-9a-f]{32}$/.test(node.handle) && !decode<A4Job>(node).done);
        if (active) { key=active.handle; job=decode<A4Job>(active); break; }
        const next=batch.pageInfo.hasNextPage?batch.pageInfo.endCursor:null;
        if (!next || next===after) break;
        after=next;
      } while (after);
    }
    if (!job || job.done) return job;
    const codes=job.codes.slice(job.cursor,job.cursor+3);
    const nodes=await manyHandles("poporama_articolo",codes.map(code=>code.toLowerCase()));
    for (const [i,node] of nodes.entries()) {
      if (!node || field(node,"lotto")!==job.lot) { job.failed.push(codes[i]); job.cursor++; continue; }
      const ean=field(node,"ean");
      const existing = stocklearInfo(node.fields);
      const media = existing?.sku ? existing : mergeStocklearMedia(existing,await stocklearMediaForArticle(job.lot,codes[i]));
      const sku=media?.sku || "";
      const id=a4Identity(sku,ean,codes[i]);
      const handle=recordKey(job.lot,"online",id);
      const old=await read<Saved>(CHUNK_TYPE,handle);
      let value=old?.type==="online"?old.value:undefined;
      const age=value ? Date.now()-Date.parse(value.checkedAt) : Infinity;
      if (!value || age>86400000 || (job.retry && value.status!=="verified" && Date.parse(value.checkedAt)<job.startedAt)) {
        value=await lookupA4(ean,sku);
        await put(CHUNK_TYPE,handle,{type:"online",id,value} satisfies Saved);
      }
      if (value.status==="failed") job.failed.push(codes[i]);
      else if (value.status==="verified") job.checked++;
      else job.fallback++;
      job.cursor++;
    }
    job.done=job.cursor>=job.codes.length;
    await put(JOB_TYPE,key,job);
    return job;
  });
}
export async function a4Lot(handle:string) {
  const lot=await byHandle("poporama_lotto",handle);
  if (!lot) throw new Error("Lotto non trovato.");
  return lot.id;
}
