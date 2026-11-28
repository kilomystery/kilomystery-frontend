import { database, isDemo } from "./db";
import { demoPrizeImages, REWARDS_DEMO_CAMPAIGN } from "./demo-presentation";
import { defaultPrizeLevels, publicPrizeLevel } from "./mega";
import { campaignConfig, type Config } from "./rules";

export const uploadedPrizePath = /^\/api\/rewards\/assets\/[a-f0-9]{64}\.(?:png|jpg|webp)$/;

async function demoConfig(): Promise<Config | null> {
  if (!isDemo()) return null;
  try {
    const { rows: [row] } = await database().query<{ config: unknown }>(
      "SELECT config FROM rewards_campaigns WHERE edition=$1 AND state='draft' AND authorized_at IS NULL", [REWARDS_DEMO_CAMPAIGN.edition]);
    const parsed = campaignConfig.safeParse(row?.config);
    return parsed.success ? parsed.data : null;
  } catch { return null; }
}

export async function demoMegaLevels() {
  const config = await demoConfig();
  const iphoneImage = demoPrizeImages(process.env.REWARDS_PREVIEW_PRIZE_IMAGES)[0];
  return (config?.prizeLevels ?? defaultPrizeLevels).map((level, index) => {
    const fallback = (level.key === "iphone" && iphoneImage) || defaultPrizeLevels[index].image;
    const image = config?.showDemoPrize && uploadedPrizePath.test(level.image) ? level.image : fallback;
    return publicPrizeLevel({ ...level, image });
  });
}

export async function demoPrizeUploads() {
  if (!isDemo()) return [];
  try {
    const config = await demoConfig();
    if (!config?.showDemoPrize) return [];
    return (config.prizeLevels ? config.prizeLevels.map(level => level.image) : config.images)
      .filter(path => uploadedPrizePath.test(path));
  } catch { return []; }
}
