import { NextResponse } from "next/server";
import { requirePoporamaSession } from "@/app/lib/poporama-auth";
import { byHandle, field } from "@/app/lib/poporama-shopify";
import { jobError } from "@/app/lib/poporama-job-http";
import { stocklearLot } from "@/app/lib/poporama-stocklear-media";
import { applyStocklearBatch } from "@/app/lib/poporama-stocklear-media-store";
import { parseVidaXLPacking } from "@/app/lib/poporama-vidaxl-packing";
import { addVidaXLArticle, previewVidaXLPacking } from "@/app/lib/poporama-vidaxl-packing-server";

export const maxDuration = 60;
export const runtime = "nodejs";

export async function POST(request: Request, { params }: { params: Promise<{ lotto: string }> }) {
  const denied = await requirePoporamaSession();
  if (denied) return denied;
  try {
    const lot = await byHandle("poporama_lotto", (await params).lotto);
    if (!lot || !stocklearLot(lot.handle, field(lot, "fornitore"), field(lot, "provenienza"))) {
      throw new Error("L’integrazione è disponibile per i lotti Stocklear o vidaXL.");
    }
    if (request.headers.get("content-type")?.includes("application/json")) {
      const body = await request.json();
      if (body.action === "apply") return NextResponse.json({ ok: true, ...await applyStocklearBatch(lot.id, body.token) });
      if (body.action === "add" && body.complete === true) {
        return NextResponse.json({ ok: true, job: await addVidaXLArticle(lot, body.token, body.retail) });
      }
      throw new Error("Operazione packing list non valida o conferma mancante.");
    }
    const file = (await request.formData()).get("file");
    if (!file || typeof file === "string" || file.size > 4 * 1024 * 1024) throw new Error("Carica un packing list Excel fino a 4 MB.");
    const parsed = parseVidaXLPacking(new Uint8Array(await file.arrayBuffer()), file.name);
    return NextResponse.json({ ok: true, ...await previewVidaXLPacking(lot.id, parsed) });
  } catch (error) {
    return jobError(error);
  }
}
