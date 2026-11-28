import { safeEqual } from "@/app/lib/rewards/crypto";
import { database, flag, noStore } from "@/app/lib/rewards/db";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!flag("ADMIN") && !flag("ENABLED")) return new Response(null, {status:404,headers:noStore});
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 32 || !safeEqual(request.headers.get("authorization") ?? "", `Bearer ${secret}`)) {
    return new Response(null,{status:401,headers:noStore});
  }
  const started = Date.now();
  try {
    const { rows:[state] } = await database().query(`SELECT last_success_at,last_error,
      (SELECT count(*)::int FROM rewards_events WHERE processed_at IS NULL) AS pending
      FROM rewards_sync WHERE singleton`);
    return Response.json({ok:true,databaseMs:Date.now()-started,sync:state},{headers:noStore});
  } catch {
    return Response.json({ok:false,database:"unavailable"},{status:503,headers:noStore});
  }
}
