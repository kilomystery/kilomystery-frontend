import { SHOPIFY_VARIANTS } from "@/app/config/shopifyProducts";
import type { PublicCampaign } from "./public";
import { defaultDurationDays, defaultGoalGrams, milestoneGrams } from "./timing";

const ticketTable = {
  "1000": 1, "2000": 3, "3000": 5, "4000": 7, "5000": 10,
  "6000": 13, "7000": 16, "8000": 19, "9000": 22, "10000": 30, explorer: 50,
};

const variants: PublicCampaign["variants"] = Object.fromEntries(
  Object.entries(SHOPIFY_VARIANTS).flatMap(([tier, weights]) =>
    Object.entries(weights).map(([weight, id]) => [id, {
      label: `${tier === "standard" ? "Standard" : "Premium"} ${weight} kg`,
      grams: Number(weight) * 1000, ticketKey: String(Number(weight) * 1000),
    }]))
);
variants["52089141363026"] = { label: "Explorer 15+1 kg", grams: 15000, bonusGrams: 1000, ticketKey: "explorer" };

export const DEMO_REWARDS_STOPS = [0, ...milestoneGrams, 1_387_000].sort((a, b) => a - b);
export const REWARDS_DEMO_CAMPAIGN: PublicCampaign = {
  edition: 1, state: "active", title: "KiloMystery Rewards", description: "",
  prize: "iPhone 18 Pro", winners: 1, images: [], goal: defaultGoalGrams,
  grams: 0, remaining: defaultGoalGrams, percent: 0, updated: "", starts: null, ends: null, durationDays: defaultDurationDays,
  rules: { version: "", url: "" }, ticketMode: "combined_weight",
  variants, ticketTable, ticketAccess: false, demo: true, simulation: true,
};

export function demoPrizeImages(input: string | undefined): string[] {
  if (!input) return [];
  try {
    const values: unknown = JSON.parse(input);
    if (!Array.isArray(values)) return [];
    return values.slice(0, 2).flatMap((value: unknown) => {
      if (typeof value !== "string" || value.length > 1500) return [];
      try {
        const url = new URL(value);
        return url.protocol === "https:" && !url.username && !url.password && !url.hash ? [url.href] : [];
      } catch { return []; }
    });
  } catch { return []; }
}
