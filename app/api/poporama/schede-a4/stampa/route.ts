import { requirePoporamaSession } from "@/app/lib/poporama-auth";
import { fetchA4Image } from "@/app/lib/poporama-a4-image-server";
import { buildA4Pdf } from "@/app/lib/poporama-a4-pdf";
import { printableA4Article } from "@/app/lib/poporama-a4-server";
import { jobError } from "@/app/lib/poporama-job-http";
import { CANONICAL_SITE_URL } from "@/src/seo/site";
import { normalizeLang } from "@/i18n/lang";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const denied = await requirePoporamaSession();
  if (denied) return denied;

  const query = new URL(request.url).searchParams;
  const id = query.get("articolo") || "";
  if (!/^gid:\/\/shopify\/Metaobject\/[1-9]\d{0,19}$/.test(id)) {
    return new Response("Identificativo articolo non valido.", { status: 400 });
  }
  try {
    const card = await printableA4Article(id);
    if (!card) return new Response("Articolo Poporama non trovato.", { status: 404 });

    const lang = normalizeLang(query.get("lang") || "it");
    const pdf = await buildA4Pdf([card],
      pp => `${CANONICAL_SITE_URL}/${lang}/poporama-test/articoli/${encodeURIComponent(pp)}`,
      undefined, async url => {
        const image = await fetchA4Image(url, true);
        return image.status === 200 ? image.jpeg : null;
      });
    return new Response(Uint8Array.from(pdf), { headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="POPORAMA_A4_${card.article.codicePP}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    } });
  } catch (error) {
    return jobError(error);
  }
}
