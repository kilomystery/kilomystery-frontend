import { safeEqual } from "@/app/lib/rewards/crypto";
import { isLive, noStore } from "@/app/lib/rewards/db";
import { runWorker } from "@/app/lib/rewards/worker";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!isLive()) return new Response(null, { status: 404 });
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 32 || !safeEqual(request.headers.get("authorization") ?? "", `Bearer ${secret}`)) {
    return new Response(null, { status: 401 });
  }
  try { return Response.json(await runWorker(), { headers: noStore }); }
  catch { return Response.json({ error: "Sincronizzazione temporaneamente non disponibile." }, { status: 503, headers: noStore }); }
}
