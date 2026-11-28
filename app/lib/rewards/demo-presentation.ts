import { SHOPIFY_VARIANTS } from "@/app/config/shopifyProducts";
import type { PublicCampaign } from "./public";
import { defaultDurationDays } from "./timing";
import { defaultPrizeLevels, megaTitle, publicPrizeLevel } from "./mega";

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

export const DEMO_REWARDS_STOPS = [0, 500, 999, 1000, 1387, 1999, 2000, 3999, 4000, 6000, 8000, 9999, 10000, 12000].map(kg => kg * 1000);
export const REWARDS_DEMO_CAMPAIGN: PublicCampaign = {
  edition: 1, state: "active", title: megaTitle, description: "",
  prize: defaultPrizeLevels[0].prize, winners: 1, images: [defaultPrizeLevels[0].image], goal: 10_000_000,
  prizeLevels: defaultPrizeLevels.map(publicPrizeLevel),
  grams: 0, remaining: 10_000_000, percent: 0, updated: "", starts: null, ends: null, durationDays: defaultDurationDays,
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
