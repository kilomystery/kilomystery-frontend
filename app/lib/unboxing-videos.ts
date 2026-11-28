import type { Lang } from "@/i18n/lang";

export type UnboxingVideo = {
  id: string;
  title: Partial<Record<Lang, string>>;
  caption?: Partial<Record<Lang, string>>;
  src: string;
  poster?: string;
  ctaHref?: string;
};

const R2_BASE = "https://pub-739cba076b6b438d93a3d5ca5c1df978.r2.dev";

export const UNBOXING_VIDEOS: UnboxingVideo[] = [
  {
    id: "u-001",
    title: { it: "Unboxing 2kg – pacchi smarriti" },
    caption: { it: "Nessun filtro. Solo sorpresa." },
    src: `${R2_BASE}/u-001.mp4`,
    poster: "/videos/unboxing/posters/u-001.jpg",
    ctaHref: "/products#buy-standard-10",
  },
  {
    id: "u-002",
    title: { it: "Unboxing 3kg – cosa c’era dentro?" },
    caption: { it: "Potrebbe esserci QUALSIASI COSA…" },
    src: `${R2_BASE}/u-002.mp4`,
    poster: "/videos/unboxing/posters/u-002.jpg",
    ctaHref: "/products#buy-premium-10",
  },
];
