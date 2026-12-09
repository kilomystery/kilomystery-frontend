import { NextResponse } from "next/server";
import { requirePoporamaSession } from "@/app/lib/poporama-auth";
import { a4Lot, a4State, advanceA4, enqueueA4, saveManualA4 } from "@/app/lib/poporama-a4-server";
import { jobError } from "@/app/lib/poporama-job-http";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
type Context = { params: Promise<{lotto:string}> };
export async function GET(_request:Request,{params}:Context) {
  const denied=await requirePoporamaSession(); if(denied) return denied;
  try { return NextResponse.json({ok:true,...await a4State(await a4Lot((await params).lotto))}); }
  catch(error) { return jobError(error); }
}
export async function POST(request:Request,{params}:Context) {
  const denied=await requirePoporamaSession(); if(denied) return denied;
  try {
    const lot=await a4Lot((await params).lotto);
    const input=await request.json();
    if(input?.action==="start") return NextResponse.json({ok:true,job:await enqueueA4(lot,input.codes,input.retry===true)});
    if(input?.action==="step") return NextResponse.json({ok:true,job:await advanceA4(lot)});
    if(input?.action==="manual") return NextResponse.json({ok:true,manual:await saveManualA4(lot,input.code,input.value)});
    throw new Error("Operazione schede non valida.");
  } catch(error) { return jobError(error); }
}
