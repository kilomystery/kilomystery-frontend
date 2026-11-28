export const megaDuration = 30;
export const megaTitle = "KiloMystery Mega Rewards";
export const prizeKeys = ["airpods", "ps5", "iphone", "iphone2", "iphone3", "iphone4", "tmax"] as const;

export type PrizeLevel = {
  key: typeof prizeKeys[number];
  grams: number;
  prize: string;
  image: string;
  winners: number;
  valueCents: number | null;
  costCents: number | null;
};
export type PublicPrizeLevel = Omit<PrizeLevel, "valueCents" | "costCents">;

export const defaultPrizeLevels: PrizeLevel[] = [
  { key: "airpods", grams: 0, prize: "AirPods Pro", winners: 1, image: "/rewards/mega-airpods.jpg" },
  { key: "ps5", grams: 1_000_000, prize: "PlayStation 5", winners: 1, image: "/rewards/mega-ps5.jpg" },
  { key: "iphone", grams: 2_000_000, prize: "iPhone 18 Pro", winners: 1, image: "/rewards/prize-concept.jpg" },
  { key: "iphone2", grams: 4_000_000, prize: "2 iPhone 18 Pro", winners: 2, image: "/rewards/mega-iphone-2.jpg" },
  { key: "iphone3", grams: 6_000_000, prize: "3 iPhone 18 Pro", winners: 3, image: "/rewards/mega-iphone-3.jpg" },
  { key: "iphone4", grams: 8_000_000, prize: "4 iPhone 18 Pro", winners: 4, image: "/rewards/mega-iphone-4.jpg" },
  { key: "tmax", grams: 10_000_000, prize: "Yamaha TMAX nuovo", winners: 1, image: "/rewards/mega-tmax.jpg" },
].map((level): PrizeLevel => ({ ...level, key: level.key as PrizeLevel["key"], valueCents: null, costCents: null }));

export function prizeProgress<T extends Pick<PrizeLevel, "grams">>(levels: readonly T[], grams: number) {
  const next = levels.findIndex(level => level.grams > grams);
  return { current: levels[next < 0 ? levels.length - 1 : Math.max(0, next - 1)], next: next < 0 ? undefined : levels[next] };
}

export function publicPrizeLevel({ key, grams, prize, image, winners }: PrizeLevel): PublicPrizeLevel {
  return { key, grams, prize, image, winners };
}
