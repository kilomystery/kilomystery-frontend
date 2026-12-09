import { NextResponse } from "next/server";
import { requirePoporamaSession } from "@/app/lib/poporama-auth";
import { byHandle, field, page } from "@/app/lib/poporama-shopify";
import { parseManifest } from "@/app/lib/poporama-manifest";
import { jobError } from "@/app/lib/poporama-job-http";
import { mergeStocklearMedia, planStocklearMedia, stocklearLot, type StocklearMedia } from "@/app/lib/poporama-stocklear-media";
import { stocklearInfo } from "@/app/lib/poporama-stocklear";
import { applyStocklearBatch, signStocklearBatches, stocklearMatch, stocklearMediaForLot } from "@/app/lib/poporama-stocklear-media-store";
export const maxDuration=60;
export const runtime="nodejs";

export async function POST(request:Request,{params}:{params:Promise<{lotto:string}>}) {
  const denied=await requirePoporamaSession(); if(denied) return denied;
  try {
    const lot=await byHandle("poporama_lotto",(await params).lotto);
    if(!lot || !stocklearLot(lot.handle,field(lot,"fornitore"),field(lot,"provenienza"))) throw new Error("L’aggiornamento è disponibile solo per lotti Stocklear o vidaXL.");
    if(request.headers.get("content-type")?.includes("application/json")) {
      const {token}=await request.json();
      return NextResponse.json({ok:true,...await applyStocklearBatch(lot.id,token)});
    }
    const form=await request.formData();
    const file=form.get("file");
    if(!file || typeof file==="string" || file.size>25*1024*1024) throw new Error("Carica un manifest fino a 25 MB.");
    const source=parseManifest(new Uint8Array(await file.arrayBuffer()),file.name);
    if(source.some(item=>!item.stocklear)) throw new Error("Seleziona il manifest originale Stocklear.");
    let after:string|null=null;
    const existing=[];
    const baseMedia:Record<string,StocklearMedia>={};
    do {
      const result=await page("poporama_articolo",after,250);
      for(const node of result.nodes) {
        if(field(node,"lotto")!==lot.id) continue;
        const match=stocklearMatch(node);
        if(!/^PP-\d{1,12}$/.test(match.pp)) continue;
        existing.push(match);
        const info=stocklearInfo(node.fields);
        if(info) baseMedia[match.pp]={sku:info.sku,immagineProdotto:info.immagineProdotto,immagineSecondaria:info.immagineSecondaria,linkProdotto:info.linkProdotto};
      }
      const next=result.pageInfo.hasNextPage?result.pageInfo.endCursor:null;
      if(result.pageInfo.hasNextPage&&(!next||next===after)) throw new Error("Paginazione articoli non valida.");
      after=next;
    }while(after);
    const stored=await stocklearMediaForLot(lot.id);
    for(const [code,media] of Object.entries(stored)) baseMedia[code]=mergeStocklearMedia(baseMedia[code],media)!;
    const {patches,...summary}=planStocklearMedia(source,existing,baseMedia);
    return NextResponse.json({ok:true,sourceUnits:source.length,existing:existing.length,matched:patches.length,...summary,
      batches:signStocklearBatches(lot.id,patches)});
  } catch(error) { return jobError(error); }
}
