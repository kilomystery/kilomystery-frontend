import { requirePoporamaSession } from "@/app/lib/poporama-auth";
import { fetchA4Image } from "@/app/lib/poporama-a4-image-server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const denied = await requirePoporamaSession();
  if (denied) return denied;

  const image = await fetchA4Image(new URL(request.url).searchParams.get("url"));
  if (image.status !== 200) return new Response(null, { status: image.status });
  return new Response(image.jpeg, { headers: {
    "content-type": "image/jpeg",
    "cache-control": "private, max-age=86400",
    "x-content-type-options": "nosniff",
  } });
}
