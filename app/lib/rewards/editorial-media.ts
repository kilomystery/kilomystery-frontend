import { UNBOXING_VIDEOS } from "@/app/lib/unboxing-videos";

export type Reel = { id: string; title: string; src: string; poster: string; captions?: string };

function mediaUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 1500) return false;
  if (/^\/[a-zA-Z0-9/_-]+\.[a-zA-Z0-9]+$/.test(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch { return false; }
}

export async function getRewardsReels(): Promise<Reel[]> {
  const fallback = UNBOXING_VIDEOS.flatMap(video => video.poster ? [{
    id: video.id, title: video.title.it ?? "Unboxing KiloMystery", src: video.src, poster: video.poster,
  }] : []);
  const feed = process.env.REWARDS_EDITORIAL_FEED;
  if (!feed || !mediaUrl(feed) || !feed.startsWith("https://")) return fallback;
  try {
    const response = await fetch(feed, { next: { revalidate: 300 }, signal: AbortSignal.timeout(2500), redirect: "error" });
    if (!response.ok) return fallback;
    const input: unknown = await response.json();
    if (!Array.isArray(input)) return fallback;
    const seen = new Set<string>();
    const verified = input.slice(0, 9).flatMap((entry: Partial<Reel> | null) => {
      if (!entry || typeof entry.id !== "string" || !/^[\w-]{1,60}$/.test(entry.id) ||
          typeof entry.title !== "string" || !entry.title.trim() || !mediaUrl(entry.src) ||
          !mediaUrl(entry.poster) || seen.has(entry.id)) return [];
      seen.add(entry.id);
      return [{ id: entry.id, title: entry.title.trim().slice(0, 100), src: entry.src, poster: entry.poster,
        captions: mediaUrl(entry.captions) ? entry.captions : undefined }];
    });
    return verified.length ? verified : fallback;
  } catch { return fallback; }
}
