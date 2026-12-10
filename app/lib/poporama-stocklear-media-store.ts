import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { CHUNK_TYPE, decode, ensureJobSchema, lease, put, read } from "./poporama-job-store";
import { field, graphql, manyHandles, page, RetryLater, type MetaNode } from "./poporama-shopify";
import { stocklearInfo } from "./poporama-stocklear";
import { mergeStocklearMedia, type StocklearMedia, type StocklearPatch } from "./poporama-stocklear-media";

const limit=12;
const prefix=(lot:string)=>"stocklear-media-"+createHash("sha256").update(lot).digest("hex").slice(0,32)+"-";
const bucket=(lot:string,pp:string)=>prefix(lot)+createHash("sha256").update(pp).digest("hex").slice(0,2);
const ppPattern=/^PP-\d{1,12}$/;
type Bucket={ media:Record<string,StocklearMedia> };

export function stocklearMatch(node:MetaNode) {
  return { id:node.id,pp:field(node,"codice_pp"),ean:field(node,"ean"),sku:stocklearInfo(node.fields)?.sku || field(node,"sku") };
}

export async function stocklearMediaForLot(lot:string) {
  const result:Record<string,StocklearMedia>={};
  const definition=await graphql("query StocklearMediaExists($type:String!){metaobjectDefinitionByType(type:$type){id}}",{type:CHUNK_TYPE});
  if(!definition.metaobjectDefinitionByType) return result;
  let after:string|null=null;
  do {
    const batch=await page(CHUNK_TYPE,after,100,`handle:${prefix(lot)}*`);
    for(const entry of batch.nodes) {
      if(entry.handle.startsWith(prefix(lot))) Object.assign(result,decode<Bucket>(entry).media);
    }
    const next=batch.pageInfo.hasNextPage?batch.pageInfo.endCursor:null;
    if(batch.pageInfo.hasNextPage&&(!next||next===after)) throw new Error("Paginazione dati Stocklear non valida.");
    after=next;
  }while(after);
  return result;
}

export async function stocklearMediaForArticle(lot:string,pp:string) {
  return (await read<Bucket>(CHUNK_TYPE,bucket(lot,pp)))?.media[pp];
}

function signature(data:string) {
  const secret=process.env.POPORAMA_SESSION_SECRET;
  if(!secret || secret.length<32) throw new Error("Firma delle operazioni Poporama non configurata.");
  return createHmac("sha256",secret).update("stocklear-media-v1:").update(data).digest("base64url");
}

export function signStocklearBatches(lot:string,patches:StocklearPatch[]) {
  const result:string[]=[];
  const sorted=[...patches].sort((a,b)=>bucket(lot,a.pp).localeCompare(bucket(lot,b.pp)));
  for(let offset=0;offset<sorted.length;offset+=limit) {
    const data=Buffer.from(JSON.stringify({lot,expires:Date.now()+3600000,patches:sorted.slice(offset,offset+limit)})).toString("base64url");
    result.push(data+"."+signature(data));
  }
  return result;
}

export async function applyStocklearBatch(lot:string,token:unknown) {
  if(typeof token!=="string" || token.length>120000) throw new Error("Anteprima Stocklear non valida.");
  const parts=token.split(".");
  if(parts.length!==2) throw new Error("Firma Stocklear non valida.");
  const [data,proof]=parts;
  const expected=Buffer.from(signature(data)), supplied=Buffer.from(proof);
  if(supplied.length!==expected.length || !timingSafeEqual(supplied,expected)) throw new Error("Firma Stocklear non valida.");
  const plan=JSON.parse(Buffer.from(data,"base64url").toString("utf8")) as {lot:string;expires:number;patches:StocklearPatch[]};
  if(plan.lot!==lot || plan.expires<Date.now() || !plan.patches.length || plan.patches.length>limit ||
    plan.patches.some(p=>!ppPattern.test(p.pp))) throw new Error("Anteprima scaduta o lotto diverso. Ricarica il manifest.");
  await ensureJobSchema();
  const free=await lease();
  if(!free) throw new RetryLater("Poporama occupato. Riprova il blocco.",1500);
  try {
    const nodes=await manyHandles("poporama_articolo",plan.patches.map(p=>p.pp.toLowerCase()));
    const buckets=new Map<string,Bucket>();
    let updated=0, skipped=0, unchanged=0;
    for(const [index,patch] of plan.patches.entries()) {
      const current=nodes[index];
      if(!current || field(current,"lotto")!==lot || current.id!==patch.id || field(current,"codice_pp")!==patch.pp ||
        field(current,"ean")!==patch.ean || stocklearMatch(current).sku!==patch.sku) { skipped++;continue; }
      const handle=bucket(lot,patch.pp);
      const entry=buckets.get(handle) || await read<Bucket>(CHUNK_TYPE,handle) || {media:{}};
      const previous=entry.media[patch.pp];
      if(patch.previousPacking !== undefined &&
        (previous?.packing ? JSON.stringify(previous.packing) : null) !== patch.previousPacking) {
        if (JSON.stringify(previous?.packing) === JSON.stringify(patch.media.packing)) unchanged++;
        else skipped++;
        continue;
      }
      const next=mergeStocklearMedia(previous,patch.media)!;
      if(JSON.stringify(entry.media[patch.pp])!==JSON.stringify(next)) {
        entry.media[patch.pp]=next;
        buckets.set(handle,entry);
        updated++;
      } else unchanged++;
    }
    for(const [handle,entry] of buckets) await put(CHUNK_TYPE,handle,entry);
    return {updated,skipped,unchanged};
  } finally { await free(); }
}
