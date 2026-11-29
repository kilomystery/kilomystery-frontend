import { z } from "zod";
import { aggregateTicketMode, aggregateTickets } from "./aggregate-tickets";
import { defaultPrizeLevels, historicalPrizeKeys, prizeKeys } from "./mega";

const count = z.number().int().min(0).max(100_000_000);
export const calendarDate = z.string().date();
const label = z.string().trim().min(1).max(180);
const asset = z.string().max(2048).refine(value => {
  if (/^\/(?!\/)[a-zA-Z0-9/_-]+\.[a-zA-Z0-9]+$/.test(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch { return false; }
});

export const campaignConfig = z.object({
  title: label, description: z.string().max(4000), prize: label,
  images: z.array(asset).max(5), prizeValueCents: count, prizeCostCents: count,
  goalGrams: count.min(1000), winners: z.number().int().min(1).max(50),
  durationDays: z.number().int().min(1).max(366).optional(),
  prizeGuarantee: z.enum(["guaranteed", "according_to_rules"]).optional(),
  adBudgetCents: count.optional(),
  showDemoPrize: z.boolean().optional(),
  prizeLevels: z.array(z.object({ key: z.enum(historicalPrizeKeys), grams: count, prize: label,
    image: z.union([asset, z.literal("")]), winners: z.number().int().min(1).max(50),
    valueCents: count.nullable(), costCents: count.nullable(),
  })).optional(),
  compliance: z.object({
    filingReference: label, filingDate: calendarDate, guaranteeReference: label, reviewReference: label, hostingReference: label, fiscalReference: label,
  }).partial().optional(),
  channels: z.array(z.string().regex(/^[a-z0-9_-]{1,80}$/)).min(1).max(20),
  ticketMode: z.enum(["per_box", "combined_weight", aggregateTicketMode]).nullable(),
  refundMode: z.enum(["refunded_quantity", "any_refund_revokes"]),
  overflow: z.enum(["include", "cap_weight", "prorate_tickets"]).nullable(),
  rules: z.object({ date: calendarDate.optional(), version: z.string().max(80), url: z.union([asset, z.literal("")]), sha256: z.string().regex(/^([a-f0-9]{64})?$/) }),
  reviewHours: z.number().int().min(1).max(8760).nullable(),
  thresholds: z.array(count.min(1)).max(40),
  ticketTable: z.record(z.string().regex(/^(explorer|[1-9][0-9]{0,8})$/), z.number().int().min(1).max(1000)),
  variants: z.record(z.string().regex(/^[1-9][0-9]{0,19}$/), z.object({ label, sku: label.optional(), grams: count.min(1).max(100_000), ticketKey: label, bonusGrams: count.optional(), ticketExcluded: z.boolean().optional() })),
  explorer: z.object({ grams: count.min(1), bonusGrams: count, ticketKey: label }),
}).superRefine((config, ctx) => {
  const usedSkus = new Set<string>();
  if (config.ticketMode === aggregateTicketMode && config.refundMode !== "refunded_quantity") {
    ctx.addIssue({ code: "custom", path: ["refundMode"], message: "La formula aggregata ricalcola il peso dalle quantità residue." });
  }
  if (config.prizeLevels) {
    const levels = config.prizeLevels;
    const current = levels.length === prizeKeys.length && levels.every((level, index) =>
      level.key === prizeKeys[index] && level.grams === defaultPrizeLevels[index].grams && level.winners === 1);
    const historical = levels.length === historicalPrizeKeys.length && levels.every((level, index) =>
      level.key === historicalPrizeKeys[index] && (index === 0 ? level.grams === 0 : level.grams > levels[index - 1].grams));
    if (!current && !historical) {
      ctx.addIssue({ code: "custom", path: ["prizeLevels"], message: "Servono tre livelli a 0, 1.000 e 2.000 kg con un solo vincitore." });
    }
  }
  for (const variant of Object.values(config.variants)) {
    if (variant.sku) {
      if (usedSkus.has(variant.sku)) ctx.addIssue({ code: "custom", path: ["variants"], message: "Gli SKU aderenti devono essere univoci" });
      usedSkus.add(variant.sku);
    }
    if (!Object.hasOwn(config.ticketTable, variant.ticketKey)) ctx.addIssue({ code: "custom", path: ["variants"], message: "Ogni variante deve avere una regola ticket" });
  }
});

export type Config = z.infer<typeof campaignConfig>;
export type State = "draft" | "scheduled" | "active" | "goal_reached" | "verification" | "closed" | "awarded" | "archived";
export type Campaign = {
  id: string; edition: number; state: State; config: Config; grams: number;
  opens_at: Date | null; ends_at: Date | null; goal_at: Date | null;
  admission_closed_at: Date | null; authorized_at: Date | null; updated_at: Date;
  frozen_at: Date | null; awarded_at: Date | null;
};
export type Line = { variantId: string; quantity: number; sku?: string };

export const numericId = (value: string) => /^(?:gid:\/\/shopify\/ProductVariant\/)?([1-9][0-9]{0,19})$/.exec(value)?.[1] ?? "";

export function estimate(config: Pick<Config, "variants" | "ticketMode" | "ticketTable">, lines: Line[]) {
  const bySku = new Map(Object.values(config.variants).flatMap(variant => variant.sku ? [[variant.sku, variant] as const] : []));
  let ticketGrams = 0;
  const gramsAndTickets = lines.reduce((result, line) => {
    const id = numericId(line.variantId);
    const variant = id ? config.variants[id] : bySku.get(line.sku ?? "");
    if (!variant || !Number.isSafeInteger(line.quantity) || line.quantity <= 0) return result;
    result.grams += variant.grams * line.quantity;
    if (!variant.ticketExcluded) {
      ticketGrams += variant.grams * line.quantity;
      if (config.ticketMode !== aggregateTicketMode) result.tickets += (config.ticketTable[variant.ticketKey] ?? 0) * line.quantity;
    }
    result.boxes.push({ label: variant.label, quantity: line.quantity });
    return result;
  }, { grams: 0, tickets: 0, boxes: [] as { label: string; quantity: number }[] });

  if (config.ticketMode === aggregateTicketMode) {
    gramsAndTickets.tickets = aggregateTickets(ticketGrams);
  } else if (config.ticketMode === "combined_weight") {
    const weight = String(ticketGrams);
    // Exact aggregate tiers take precedence. Unsupported totals use the box rates.
    gramsAndTickets.tickets = config.ticketTable[weight] ?? gramsAndTickets.tickets;
  }
  return gramsAndTickets;
}

export function allocation(grams: number, tickets: number, remaining: number, overflow: Config["overflow"]) {
  if (grams <= remaining || overflow === "include") return { grams, tickets };
  if (overflow === "cap_weight") return { grams: remaining, tickets };
  return { grams: remaining, tickets: Math.floor(tickets * remaining / grams) };
}

export function withinWindow(campaign: Campaign, createdAt: Date, paidAt: Date) {
  return !!campaign.opens_at && !!campaign.ends_at &&
    createdAt >= campaign.opens_at && paidAt >= campaign.opens_at && paidAt < campaign.ends_at;
}
