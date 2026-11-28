import { ticketReceipt } from "./mail";

export const demoOrder = "DEMO-KM-5KG";
export const demoCodes = Array.from({ length: 10 }, (_, i) => ({
  code: `DEMO-${String(i + 1).padStart(4, "0")}`, status: "provisional" as const,
}));

export function sampleEmail(origin: string) {
  return ticketReceipt({
    order: demoOrder, prize: "iPhone 18 Pro", grams: 5000, codes: demoCodes,
    boxes: [{ label: "Mystery Box Standard 5 kg", quantity: 1 }],
    ticketsUrl: `${origin}/it/rewards/email-demo`,
    rulesUrl: `${origin}/it/rewards#faq-rewards`,
    demo: true,
  });
}
