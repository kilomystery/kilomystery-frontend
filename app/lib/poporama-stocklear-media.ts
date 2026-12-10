import type { StocklearUnit } from "./poporama-stocklear";

export type StocklearMedia = Pick<StocklearUnit, "sku" | "immagineProdotto" | "immagineSecondaria" | "linkProdotto" | "packing">;
export type StocklearDetails = StocklearMedia & Partial<StocklearUnit>;
export type StocklearMatch = { id:string; pp:string; ean:string; sku:string };
export type StocklearPatch = StocklearMatch & { media:StocklearMedia; previousPacking?: string | null };

export const stocklearLot = (...values:string[]) => values.some(value=>/st[o]?cklear|vidaxl/i.test(value));

export function stocklearLink(value:unknown) {
  if(typeof value!=="string" || value.length>2000) return "";
  try {
    const url=new URL(value);
    return /^(https?:)$/.test(url.protocol) && !url.username && !url.password ? url.href : "";
  } catch { return ""; }
}

export function stocklearSearch({sku,ean,name,italy}:{sku?:string;ean?:string;name:string;italy:boolean}) {
  const identifiers=[sku,ean].filter(Boolean).map(value=>`"${value!.replaceAll('"',"")}"`);
  const query=italy ? ["site:vidaxl.it",identifiers.length ? `(${identifiers.join(" OR ")})` : name] : [
    name, identifiers.length ? `(${identifiers.join(" OR ")})` : "",
  ];
  return "https://www.google.com/search?" + new URLSearchParams({ q:query.filter(Boolean).join(" "), hl:"it" });
}

export function mergeStocklearMedia(base:StocklearDetails|undefined, update:StocklearMedia|undefined):StocklearDetails|undefined {
  if(!update) return base;
  return { ...base, ...(update.packing && { packing: update.packing }), sku:update.sku || base?.sku || "",
    immagineProdotto:update.immagineProdotto || base?.immagineProdotto || "",
    immagineSecondaria:update.immagineSecondaria || base?.immagineSecondaria || "",
    linkProdotto:update.linkProdotto || base?.linkProdotto || "" };
}

type Source = { ean:string; stocklear?:StocklearMedia };
function key(value:string) { return value.trim().toUpperCase(); }

export function planStocklearMedia(source:Source[], existing:StocklearMatch[], already:Record<string,StocklearMedia>) {
  const byEAN=new Map<string,StocklearMedia[]>();
  const bySKU=new Map<string,StocklearMedia[]>();
  function add(index:Map<string,StocklearMedia[]>, id:string, media:StocklearMedia) {
    if(!id) return;
    const normalized=key(id);
    const entries=index.get(normalized);
    if(entries) entries.push(media);
    else index.set(normalized,[media]);
  }
  for(const entry of source) {
    if(!entry.stocklear) continue;
    const {sku,immagineProdotto,immagineSecondaria,linkProdotto}=entry.stocklear;
    const media={sku,immagineProdotto:stocklearLink(immagineProdotto),immagineSecondaria:stocklearLink(immagineSecondaria),linkProdotto:stocklearLink(linkProdotto)};
    add(byEAN,entry.ean,media);
    add(bySKU,sku,media);
  }
  const patches:StocklearPatch[]=[];
  let unmatched=0,ambiguous=0,unchanged=0;
  for(const match of existing) {
    const candidates=match.ean ? byEAN.get(key(match.ean)) : bySKU.get(key(match.sku));
    const exact=match.sku ? candidates?.filter(row=>key(row.sku)===key(match.sku)) : candidates;
    if(!exact?.length) { unmatched++;continue; }
    const variants=new Map(exact.map(row=>[JSON.stringify(row),row]));
    if(variants.size!==1) { ambiguous++;continue; }
    const media=variants.values().next().value!;
    if(JSON.stringify(mergeStocklearMedia(already[match.pp],media))===JSON.stringify(already[match.pp])) { unchanged++;continue; }
    patches.push({...match,media});
  }
  return {patches,unmatched,ambiguous,unchanged};
}
