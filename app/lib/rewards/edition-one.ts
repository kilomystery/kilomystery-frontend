import { EXTRA_KG_ID, EXTRA_KG_SKU } from "@/app/config/shopifyProducts";
import { aggregateTicketMode, draftTicketRuleVersion } from "./aggregate-tickets";
import { defaultPrizeLevels, megaDuration, megaTitle, prizeKeys } from "./mega";
import type { Config } from "./rules";

export function isCommercialExtra(id: string, sku?: string | null) {
  return id === EXTRA_KG_ID || sku === EXTRA_KG_SKU;
}

export function editionOneVariants(variants: Config["variants"]): Config["variants"] {
  return Object.fromEntries(Object.entries(variants).map(([id, variant]) =>
    [id, isCommercialExtra(id, variant.sku) ? { ...variant, ticketExcluded: true } : variant]));
}

export function editionOneDraft(config: Config): Config {
  const prizeLevels = defaultPrizeLevels.map(level => {
    const previous = config.prizeLevels?.find(item => item.key === level.key);
    const isIphone = level.key === "iphone";
    return {
      ...level,
      image: previous?.image || (isIphone && config.prize === level.prize && config.images[0]) || level.image,
      valueCents: previous?.valueCents ?? (isIphone ? config.prizeValueCents : null),
      costCents: previous?.costCents ?? (isIphone ? config.prizeCostCents : null),
    };
  });
  return {
    ...config, title: megaTitle, prizeLevels, prize: prizeLevels[0].prize, images: [prizeLevels[0].image],
    description: "Tre livelli alternativi e un solo vincitore dopo 30 giorni.",
    durationDays: megaDuration, goalGrams: prizeLevels.at(-1)!.grams, winners: 1,
    thresholds: prizeLevels.slice(1).map(level => level.grams),
    prizeGuarantee: "guaranteed", overflow: "include",
    ticketMode: aggregateTicketMode, refundMode: "refunded_quantity",
    variants: editionOneVariants(config.variants), compliance: undefined,
    rules: { version: draftTicketRuleVersion, url: "", sha256: "" },
  };
}

export function isEditionOneStructure(config: Config) {
  return config.prizeLevels?.length === prizeKeys.length && config.prizeLevels.every((level, index) =>
    level.key === prizeKeys[index] && level.grams === defaultPrizeLevels[index].grams && level.winners === 1);
}

export function isEditionOneDraftAligned(config: Config) {
  return isEditionOneStructure(config) && config.durationDays === megaDuration && config.winners === 1 &&
    config.goalGrams === defaultPrizeLevels.at(-1)!.grams && config.ticketMode === aggregateTicketMode &&
    config.overflow === "include" && config.refundMode === "refunded_quantity" &&
    Object.entries(config.variants).every(([id, variant]) => !isCommercialExtra(id, variant.sku) || variant.ticketExcluded);
}
