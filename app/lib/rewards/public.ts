import { database, flag, isDemo, isLive } from "./db";
import { isSandbox } from "./environment";
import type { Campaign, Config, State } from "./rules";

export type PublicCampaign = {
  edition: number; state: State; title: string; description: string; prize: string; winners: number; images: string[];
  goal: number; grams: number | null; remaining: number | null; percent: number | null;
  starts: string | null; ends: string | null; updated: string; rules: { version: string; url: string };
  ticketMode: Config["ticketMode"]; variants: Config["variants"]; ticketTable: Config["ticketTable"];
  ticketAccess: boolean; demo: boolean;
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
  return {
    edition: row.edition, state: displayState(row), title: c.title, description: c.description, prize: c.prize,
    images: c.images, winners: c.winners, goal: c.goalGrams, grams: options.counter ? row.grams : null,
    remaining: options.counter ? Math.max(0, c.goalGrams - row.grams) : null,
    percent: options.counter ? Math.min(100, row.grams * 100 / c.goalGrams) : null,
    starts: row.opens_at?.toISOString() ?? null, ends: row.ends_at?.toISOString() ?? null, updated: row.updated_at.toISOString(),
    rules: { version: c.rules.version, url: c.rules.url }, ticketMode: options.tickets ? c.ticketMode : null,
    variants: options.tickets ? c.variants : {}, ticketTable: options.tickets ? c.ticketTable : {},
    ticketAccess: options.tickets, demo: options.demo,
  };
}

const demo: PublicCampaign = {
  edition: 1, state: "active", title: "KiloMystery Rewards", description: "Anteprima del programma legato agli acquisti delle Mystery Box online.",
  prize: "Premio dimostrativo", winners: 1, images: [], goal: 2_000_000,
  grams: 0, remaining: 2_000_000, percent: 0, updated: "", starts: null, ends: null,
  rules: { version: "", url: "" }, ticketMode: "per_box",
  variants: {
    "52045370360146": { label: "Standard 1 kg", grams: 1000, ticketKey: "1000" },
    "52045370458450": { label: "Standard 5 kg", grams: 5000, ticketKey: "5000" },
    "52089141363026": { label: "Explorer 15+1 kg", grams: 15000, bonusGrams: 1000, ticketKey: "explorer" },
  }, ticketTable: { "1000": 1, "5000": 10, explorer: 50 }, ticketAccess: false, demo: true,
};

export async function getPublicCampaign() {
  if (isDemo()) return demo;
  if (!publicAvailable()) return null;
  const { rows: [row] } = await database().query<Campaign>(`SELECT * FROM rewards_campaigns
    WHERE authorized_at IS NOT NULL AND state NOT IN ('draft','archived')
    ORDER BY (state IN ('active','scheduled','goal_reached','verification')) DESC, edition DESC LIMIT 1`);
  return row ? publicView(row, { counter: flag("COUNTER"), tickets: flag("TICKETS"), demo: isSandbox() }) : null;
}

export async function getHistory(): Promise<History[]> {
  if (isDemo() || !publicAvailable()) return [];
  const { rows } = await database().query(`SELECT c.edition,c.config->>'prize' AS prize,c.awarded_at AS awarded,
    CASE WHEN $1 THEN coalesce((SELECT array_agg(public_name ORDER BY public_name) FROM rewards_results
    WHERE campaign_id=c.id AND role='winner' AND delivered_at IS NOT NULL AND public_name IS NOT NULL),ARRAY[]::text[])
    ELSE ARRAY[]::text[] END AS winner_names FROM rewards_campaigns c WHERE c.awarded_at IS NOT NULL ORDER BY c.edition DESC`, [flag("WINNERS")]);
  return rows.map(row => ({ edition: row.edition, prize: row.prize, awarded: row.awarded.toISOString(), winnerNames: row.winner_names }));
}
