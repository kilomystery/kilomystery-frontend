import { requirePoporamaSession } from "@/app/lib/poporama-auth";
import { a4Url } from "@/app/lib/poporama-a4";
import sharp from "sharp";
export const runtime="nodejs";
const MAX_BYTES=6*1024*1024;
const BUILTIN_HOSTS=["cdn.stocklear.com","vdxl.im","vidaxlpim.blob.core.windows.net"];

export async function GET(request:Request) {
  const denied=await requirePoporamaSession(); if(denied) return denied;
  const raw=a4Url(new URL(request.url).searchParams.get("url"));
  if(!raw) return new Response(null,{status:400});
  const hosts=new Set([...BUILTIN_HOSTS,...(process.env.POPORAMA_A4_IMAGE_HOSTS || "").toLowerCase().split(",").map(host=>host.trim()).filter(Boolean)]);
  if(!hosts.has(new URL(raw).hostname)) return new Response(null,{status:403});
  try {
    const image=await fetch(raw,{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(8000)});
    if (!image.ok || !image.body || !/^image\/(?:jpeg|png|webp|gif|avif)(?:;|$)/i.test(image.headers.get("content-type")||"") || Number(image.headers.get("content-length"))>MAX_BYTES) {
      return new Response(null,{status:404});
    }
    const reader=image.body.getReader(), chunks:Buffer[]=[];
    let size=0;
    for(;;) {
      const part=await reader.read();
      if(part.done) break;
      size+=part.value.byteLength;
      if(size>MAX_BYTES) { await reader.cancel(); return new Response(null,{status:413}); }
      chunks.push(Buffer.from(part.value));
    }
    const jpeg=await sharp(Buffer.concat(chunks),{limitInputPixels:32_000_000}).rotate().resize({width:840,height:840,fit:"inside",withoutEnlargement:true})
      .flatten({background:"#ffffff"}).jpeg({quality:79}).toBuffer();
    return new Response(Uint8Array.from(jpeg),{headers:{"content-type":"image/jpeg","cache-control":"private, max-age=86400","x-content-type-options":"nosniff"}});
  } catch { return new Response(null,{status:404}); }
}
