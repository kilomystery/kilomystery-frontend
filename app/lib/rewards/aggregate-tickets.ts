export const aggregateTicketMode = "aggregate_weight_v1";
export const draftTicketRuleVersion = "bozza-11.1";
export const aggregateTicketScale = [0, 1, 3, 5, 7, 10, 13, 16, 19, 22, 30] as const;

export function aggregateTickets(eligibleGrams: number) {
  if (!Number.isFinite(eligibleGrams) || eligibleGrams <= 0) return 0;
  const weight = eligibleGrams / 1000;
  return weight <= 10 ? aggregateTicketScale[Math.floor(weight)] : aggregateTicketScale[10] + Math.floor((eligibleGrams - 10_000) * 4 / 1000);
}
