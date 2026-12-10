import sharp from "sharp";
import { a4Url } from "./poporama-a4";

const MAX_BYTES = 6 * 1024 * 1024;
const BUILTIN_HOSTS = ["cdn.stocklear.com", "vdxl.im", "vidaxlpim.blob.core.windows.net"];

export async function fetchA4Image(value: unknown, forPrint = false): Promise<{ status: 200; jpeg: Uint8Array } | { status: 400 | 403 | 404 | 413 }> {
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
    const resized = sharp(Buffer.concat(chunks), { limitInputPixels: 32_000_000 })
      .rotate().resize({ width: 840, height: 840, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" }).toColourspace("srgb");
    const jpeg = forPrint ? await trimPrintMargins(resized) : await resized.jpeg({ quality: 79 }).toBuffer();
    return { status: 200, jpeg: Uint8Array.from(jpeg) };
  } catch {
    return { status: 404 };
  }
}

// Trim only near-white borders and retain padding around all visible pixels.
async function trimPrintMargins(image: ReturnType<typeof sharp>) {
  const { data, info: { width, height, channels } } = await image.raw().toBuffer({ resolveWithObject: true });
  const isWhite = (offset: number) => data[offset] >= 253 && data[offset + 1] >= 253 && data[offset + 2] >= 253;
  const corners = [0, width - 1, (height - 1) * width, width * height - 1];
  const output = sharp(data, { raw: { width, height, channels } });
  if (corners.every(pixel => isWhite(pixel * channels))) {
    let left = width, right = -1, top = height, bottom = -1;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (isWhite((y * width + x) * channels)) continue;
        left = Math.min(left, x); right = Math.max(right, x);
        top = Math.min(top, y); bottom = Math.max(bottom, y);
      }
    }
    if (right >= left && bottom >= top) {
      // Keep at least 6% padding on each side and never remove over a quarter of an edge.
      const padX = Math.ceil(width * .06), padY = Math.ceil(height * .06);
      left = Math.max(0, Math.min(left - padX, Math.floor(width / 4)));
      right = Math.min(width - 1, Math.max(right + padX, Math.ceil(width * .75) - 1));
      top = Math.max(0, Math.min(top - padY, Math.floor(height / 4)));
      bottom = Math.min(height - 1, Math.max(bottom + padY, Math.ceil(height * .75) - 1));
      if ((right - left + 1) * (bottom - top + 1) < width * height * .92) {
        output.extract({ left, top, width: right - left + 1, height: bottom - top + 1 });
      }
    }
  }
  return output.jpeg({ quality: 85 }).toBuffer();
}
