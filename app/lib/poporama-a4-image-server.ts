import sharp from "sharp";
import { a4Url } from "./poporama-a4";

const MAX_BYTES = 6 * 1024 * 1024;
const BUILTIN_HOSTS = ["cdn.stocklear.com", "vdxl.im", "vidaxlpim.blob.core.windows.net"];

export async function fetchA4Image(value: unknown): Promise<{ status: 200; jpeg: Uint8Array } | { status: 400 | 403 | 404 | 413 }> {
  const url = a4Url(value);
  if (!url) return { status: 400 };
  const additionalHosts = (process.env.POPORAMA_A4_IMAGE_HOSTS || "").toLowerCase().split(",").map(host => host.trim());
  if (![...BUILTIN_HOSTS, ...additionalHosts].includes(new URL(url).hostname)) return { status: 403 };

  try {
    const image = await fetch(url, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (!image.ok || !image.body || !/^image\/(?:jpeg|png|webp|gif|avif)(?:;|$)/i.test(image.headers.get("content-type") || "")) {
      return { status: 404 };
    }
    const reader = image.body.getReader();
    if (Number(image.headers.get("content-length")) > MAX_BYTES) {
      await reader.cancel();
      return { status: 413 };
    }
    const chunks: Buffer[] = [];
    let size = 0;
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        return { status: 413 };
      }
      chunks.push(Buffer.from(part.value));
    }
    const jpeg = await sharp(Buffer.concat(chunks), { limitInputPixels: 32_000_000 })
      .rotate().resize({ width: 840, height: 840, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" }).jpeg({ quality: 79 }).toBuffer();
    return { status: 200, jpeg: Uint8Array.from(jpeg) };
  } catch {
    return { status: 404 };
  }
}
