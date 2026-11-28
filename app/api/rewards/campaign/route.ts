import { getPublicCampaign } from "@/app/lib/rewards/public";

export const dynamic = "force-dynamic";
export async function GET() {
  try {
    return Response.json({ campaign: await getPublicCampaign() }, {
      headers: { "Cache-Control": "public, max-age=0, s-maxage=20, stale-while-revalidate=20" },
    });
  } catch {
    return Response.json({ error: "Aggiornamento temporaneamente non disponibile." }, {
      status: 503, headers: { "Cache-Control": "no-store" },
    });
  }
}
