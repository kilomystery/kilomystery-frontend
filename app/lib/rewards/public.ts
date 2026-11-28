import { database, flag, isDemo, isLive } from "./db";
import { REWARDS_DEMO_CAMPAIGN } from "./demo-presentation";
import { demoMegaLevels } from "./demo-prize";
import { isSandbox, onlinePreview } from "./environment";
import type { Campaign, Config, State } from "./rules";
import { prizeProgress, publicPrizeLevel, type PublicPrizeLevel } from "./mega";

export type PublicCampaign = {
  edition: number; state: State; title: string; description: string; prize: string; winners: number; images: string[];
  goal: number; grams: number | null; remaining: number | null; percent: number | null;
  starts: string | null; ends: string | null; updated: string; rules: { version: string; url: string; date?: string };
  durationDays?: number;
  prizeGuaranteed?: boolean;
  prizeLevels?: PublicPrizeLevel[];
  ticketMode: Config["ticketMode"]; variants: Config["variants"]; ticketTable: Config["ticketTable"];
  ticketAccess: boolean; demo: boolean; simulation?: boolean; demoCheckoutUnavailable?: boolean;
};
export type History = { edition: number; prize: string; awarded: string; winnerNames: string[] };
export const publicAvailable = () => isDemo() || isLive() && flag("PUBLISH");

export function displayState(row: Campaign): State {
  if ((row.state === "active" || row.state === "scheduled") && row.ends_at && row.ends_at <= new Date()) return "verification";
  if (row.state === "scheduled" && row.opens_at && row.opens_at <= new Date()) return "active";
  return row.state;
}

export function publicView(row: Campaign, options: { counter: boolean; tickets: boolean; demo: boolean }): PublicCampaign {
  const c = row.config;
  const prizeLevels = c.prizeLevels?.map(publicPrizeLevel);
  const current = prizeLevels && prizeProgress(prizeLevels, options.counter ? row.grams : 0).current;
  return {
    edition: row.edition, state: displayState(row), title: c.title, description: c.description, prize: current?.prize ?? c.prize,
    images: current ? [current.image] : c.images, winners: current?.winners ?? c.winners, prizeLevels,
    goal: c.goalGrams, grams: options.counter ? row.grams : null,
    remaining: options.counter ? Math.max(0, c.goalGrams - row.grams) : null,
    percent: options.counter ? Math.min(100, row.grams * 100 / c.goalGrams) : null,
    starts: row.opens_at?.toISOString() ?? null, ends: row.ends_at?.toISOString() ?? null, updated: row.updated_at.toISOString(),
    durationDays: c.durationDays, prizeGuaranteed: c.prizeGuarantee === "guaranteed",
    rules: { version: c.rules.version, url: c.rules.url, date: c.rules.date }, ticketMode: options.tickets ? c.ticketMode : null,
    variants: options.tickets ? c.variants : {}, ticketTable: options.tickets ? c.ticketTable : {},
    ticketAccess: options.tickets, demo: options.demo,
  };
}

export async function getPublicCampaign() {
  if (isDemo()) {
    const prizeLevels = await demoMegaLevels();
    const base = prizeLevels[0], goal = prizeLevels.at(-1)!.grams;
    return { ...REWARDS_DEMO_CAMPAIGN, prizeLevels, prize: base.prize, winners: base.winners, goal, remaining: goal,
      images: [base.image], demoCheckoutUnavailable: onlinePreview() };
  }
  if (!publicAvailable()) return null;
  const { rows: [row] } = await database().query<Campaign>(`SELECT * FROM rewards_campaigns
    WHERE authorized_at IS NOT NULL AND state NOT IN ('draft','archived')
    ORDER BY (state IN ('active','scheduled','goal_reached','verification')) DESC, edition DESC LIMIT 1`);
  return row ? publicView(row, { counter: flag("COUNTER"), tickets: flag("TICKETS"), demo: isSandbox() }) : null;
}

export async function getHistory(): Promise<History[]> {
  if (isDemo() || !publicAvailable()) return [];
  const { rows } = await database().query(`SELECT c.edition,coalesce(s.body::jsonb #>> '{campaign,finalPrize,prize}',c.config->>'prize') AS prize,c.awarded_at AS awarded,
    CASE WHEN $1 THEN coalesce((SELECT array_agg(public_name ORDER BY public_name) FROM rewards_results
    WHERE campaign_id=c.id AND role='winner' AND delivered_at IS NOT NULL AND public_name IS NOT NULL),ARRAY[]::text[])
    ELSE ARRAY[]::text[] END AS winner_names FROM rewards_campaigns c LEFT JOIN rewards_snapshots s ON s.campaign_id=c.id
    WHERE c.awarded_at IS NOT NULL ORDER BY c.edition DESC`, [flag("WINNERS")]);
  return rows.map(row => ({ edition: row.edition, prize: row.prize, awarded: row.awarded.toISOString(), winnerNames: row.winner_names }));
}
