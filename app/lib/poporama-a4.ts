import type { StocklearDetails } from "./poporama-stocklear-media";

export type A4Article = {
  id: string; codicePP: string; nomeProdotto: string; nomeOriginale?: string; ean: string; retail: number;
  prezzoPoporama: number; prezzoValido?: boolean; grado: string; stocklear?: StocklearDetails;
};
export type A4Online = {
  status: "verified" | "manifest" | "failed"; checkedAt: string; source?: string;
  price?: number; description?: string; features?: string; dimensions?: string; images?: string[]; message?: string;
};
export type A4Manual = {
  images?: string[]; description?: string; features?: string; dimensions?: string;
  retail?: number; onlinePrice?: number; onlineSource?: string; updatedAt?: string;
  cartons?: number; parent?: string;
};
export type A4Data = { online: Record<string,A4Online>; manual: Record<string,A4Manual> };
export type A4Job = { lot: string; codes: string[]; cursor: number; failed: string[]; checked: number; fallback: number; retry: boolean; done: boolean; startedAt: number };

export function a4Identity(sku: string, ean: string, pp: string) {
  return sku || ean ? JSON.stringify([sku.trim().toUpperCase(),ean.trim()]) : pp;
}

export function a4Url(value: unknown) {
  if (typeof value !== "string" || value.length > 2000) return "";
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" && !url.username && !url.password && !url.port ? url.href : "";
  } catch { return ""; }
}

export function a4ImageUrl(url: string, forPrint = false) {
  return url ? "/api/poporama/schede-a4/immagine?" + new URLSearchParams(forPrint ? { url, stampa: "1" } : { url }) : "";
}

const titleDimensions = /\b(\d{1,5}(?:[.,]\d+)?\s*(?:mm|cm|m)?(?:\s*[x×]\s*\d{1,5}(?:[.,]\d+)?\s*(?:mm|cm|m)?){1,2})(?=\s|$|[),.;])/i;

function dimensionsInTitle(title?: string) {
  const match = title?.match(titleDimensions)?.[1];
  if (!match || !/\d\s*(mm|cm|m)\b/i.test(match)) return undefined;
  return match.replace(/\s*[x×]\s*/gi, " × ").replace(/(\d)(mm|cm|m)\b/gi, "$1 $2");
}

export function a4Search(article: A4Article) {
  return "https://www.google.com/search?" + new URLSearchParams({
    q: "site:vidaxl.it " + [article.ean, article.stocklear?.sku].filter(Boolean).map(id=>`"${id}"`).join(" OR "),
  });
}

export function a4Sort(articles: A4Article[]) {
  return [...articles].sort((a,b) => Number(!a.stocklear?.sku)-Number(!b.stocklear?.sku) || (a.stocklear?.sku || "").localeCompare(b.stocklear?.sku || "", "it", { numeric:true })
    || a.codicePP.localeCompare(b.codicePP,"it",{numeric:true}));
}

export function a4Card(article: A4Article, data: A4Data) {
  const { codicePP, stocklear, ean } = article;
  const online = data.online[a4Identity(stocklear?.sku || "", ean, codicePP)];
  const manual = data.manual[codicePP];
  const images = manual?.images ?? [...new Set([stocklear?.immagineProdotto, stocklear?.immagineSecondaria, stocklear?.packing?.picture, ...(online?.images ?? [])].filter((image): image is string => !!a4Url(image)))];
  return { article, manual, online, images: images.slice(0,3),
    description: manual?.description ?? online?.description,
    features: manual?.features ?? online?.features,
    dimensions: manual?.dimensions?.trim() || online?.dimensions?.trim() || dimensionsInTitle(article.nomeProdotto) || dimensionsInTitle(article.nomeOriginale),
    retail: manual?.retail ?? article.retail,
    onlinePrice: manual?.onlinePrice ?? online?.price,
    onlineSource: manual?.onlinePrice !== undefined ? manual.onlineSource : online?.source,
    verifiedAt: manual?.onlinePrice !== undefined ? manual.updatedAt : online?.price !== undefined ? online.checkedAt : undefined,
    components: Object.entries(data.manual).filter(([, m])=>m.parent===codicePP).map(([code])=>code),
  };
}

export function a4Money(value:number) {
  return new Intl.NumberFormat("it-IT",{style:"currency",currency:"EUR"}).format(value);
}
export function a4PrintPrices(article: A4Article) {
  return {
    listino: Number.isFinite(article.retail) && article.retail > 0 ? article.retail : null,
    poporama: article.prezzoValido !== false && Number.isFinite(article.prezzoPoporama) &&
      article.prezzoPoporama >= 0 ? article.prezzoPoporama : null,
  };
}

export function a4PrintHref(articleId: string, lang: string) {
  return "/api/poporama/schede-a4/stampa?" + new URLSearchParams({ articolo: articleId, lang });
}
