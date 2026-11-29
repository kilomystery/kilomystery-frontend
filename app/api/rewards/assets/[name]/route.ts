import { database, flag, isLive, noStore } from "@/app/lib/rewards/db";
import { requireRewardsAdmin } from "@/app/lib/rewards/admin-session";
import { demoPrizeUploads, uploadedPrizePath } from "@/app/lib/rewards/demo-prize";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!/^[a-f0-9]{64}\.(pdf|png|jpg|webp)$/.test(name)) return new Response(null, { status: 404 });
  const admin = flag("ADMIN") && !await requireRewardsAdmin();
  const live = isLive() && flag("PUBLISH");
  const path = `/api/rewards/assets/${name}`;
  const demoAsset = !admin && !live && uploadedPrizePath.test(path) && (await demoPrizeUploads()).includes(path);
  if (!admin && !live && !demoAsset) return new Response(null, { status: 404 });
  try {
    const { rows: [asset] } = await database().query(`SELECT type,body FROM rewards_assets a WHERE name=$1
      AND ($2 OR EXISTS(SELECT 1 FROM rewards_campaigns c WHERE authorized_at IS NOT NULL
      AND (config->'images' ? $3 OR config->'rules'->>'url'=$3 OR EXISTS (
        SELECT 1 FROM jsonb_array_elements(coalesce(config->'prizeLevels','[]'::jsonb)) level WHERE level->>'image'=$3
      ))))`,
      [name, admin || demoAsset, path]);
    if (!asset) return new Response(null, { status: 404 });
    return new Response(new Uint8Array(asset.body), { headers: { ...noStore, "Content-Type": asset.type,
      "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'; sandbox",
      ...(asset.type === "application/pdf" ? { "Content-Disposition": 'attachment; filename="regolamento-rewards.pdf"' } : {}) } });
  } catch { return new Response(null, { status: 503, headers: noStore }); }
}
