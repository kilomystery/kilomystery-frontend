import { database, isDemo } from "./db";
import { demoPrizeImages, REWARDS_DEMO_CAMPAIGN } from "./demo-presentation";

export const uploadedPrizePath = /^\/api\/rewards\/assets\/[a-f0-9]{64}\.(?:png|jpg|webp)$/;

export async function demoPrizeUploads() {
  if (!isDemo()) return [];
  try {
    const { rows: [row] } = await database().query<{ images: unknown }>(
      `SELECT config->'images' AS images FROM rewards_campaigns
       WHERE edition=$1 AND state='draft' AND authorized_at IS NULL AND config->'showDemoPrize'='true'::jsonb`,
      [REWARDS_DEMO_CAMPAIGN.edition],
    );
    return Array.isArray(row?.images) ? row.images.filter((path): path is string =>
      typeof path === "string" && uploadedPrizePath.test(path)).slice(0, 2) : [];
  } catch { return []; }
}

export async function demoPrizeMedia() {
  const uploaded = await demoPrizeUploads();
  if (uploaded.length) return uploaded;
  const configured = demoPrizeImages(process.env.REWARDS_PREVIEW_PRIZE_IMAGES);
  return configured.length ? configured : ["/rewards/prize-concept.jpg"];
}
