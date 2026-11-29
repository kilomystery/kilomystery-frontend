import { BOX_NAME, EXTRA_KG_ID, EXTRA_KG_SKU, SHOPIFY_VARIANTS } from "@/app/config/shopifyProducts";
import type { PublicCampaign } from "./public";
import { aggregateTicketMode, aggregateTicketScale, aggregateTickets, draftTicketRuleVersion } from "./aggregate-tickets";
import { defaultDurationDays } from "./timing";
import { defaultPrizeLevels, megaTitle, publicPrizeLevel } from "./mega";

const ticketTable = { ...Object.fromEntries(aggregateTicketScale.slice(1).map((tickets, index) => [(index + 1) * 1000, tickets])),
  explorer: aggregateTickets(15_000) };

const variants: PublicCampaign["variants"] = Object.fromEntries(
  Object.entries(SHOPIFY_VARIANTS.premium).map(([weight, id]) => [id, {
    label: `${BOX_NAME} · ${weight} kg`, sku: `PRM-${weight}KG`,
    grams: Number(weight) * 1000, ticketKey: String(Number(weight) * 1000),
  }])
);
variants[EXTRA_KG_ID] = { label: "Extra 1 kg", sku: EXTRA_KG_SKU, grams: 1000, ticketKey: "1000", ticketExcluded: true };
variants["52089141363026"] = { label: "Explorer 15+1 kg", grams: 15000, bonusGrams: 1000, ticketKey: "explorer" };

export const DEMO_REWARDS_STOPS = [0, 500, 999, 1000, 1387, 1999, 2000, 2500].map(kg => kg * 1000);
export const REWARDS_DEMO_CAMPAIGN: PublicCampaign = {
  edition: 1, state: "active", title: megaTitle, description: "",
  prize: defaultPrizeLevels[0].prize, winners: 1, images: [defaultPrizeLevels[0].image], goal: 2_000_000,
  prizeLevels: defaultPrizeLevels.map(publicPrizeLevel), prizeGuaranteed: true,
  grams: 0, remaining: 2_000_000, percent: 0, updated: "", starts: null, ends: null, durationDays: defaultDurationDays,
  rules: { version: draftTicketRuleVersion, url: "" }, ticketMode: aggregateTicketMode,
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
