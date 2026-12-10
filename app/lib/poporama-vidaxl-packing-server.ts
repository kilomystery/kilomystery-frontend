import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { createJob, uploadChunk } from "./poporama-import-jobs";
import { field, page } from "./poporama-shopify";
import { mergeStocklearMedia, type StocklearPatch } from "./poporama-stocklear-media";
import { signStocklearBatches, stocklearMatch, stocklearMediaForLot } from "./poporama-stocklear-media-store";
import { stocklearInfo } from "./poporama-stocklear";
import { matchVidaXLPacking, packingCode, type PackingGroup, type parseVidaXLPacking } from "./poporama-vidaxl-packing";
import { parseManifestMoney } from "./poporama-pricing";

function signature(payload: string) {
  const secret = process.env.POPORAMA_SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("Firma delle operazioni Poporama non configurata.");
  return createHmac("sha256", secret).update("poporama-vidaxl-add-v1:").update(payload).digest();
}

function candidateToken(lot: string, group: PackingGroup) {
  const payload = Buffer.from(JSON.stringify({ lot, group, expires: Date.now() + 3600000 })).toString("base64url");
  return payload + "." + signature(payload).toString("base64url");
}

async function currentLot(lot: string) {
  const stored = await stocklearMediaForLot(lot);
  const articles = [];
  let after: string | null = null;
  do {
    const result = await page("poporama_articolo", after, 250);
    for (const node of result.nodes) {
      if (field(node, "lotto") !== lot) continue;
      const match = stocklearMatch(node);
      if (!/^PP-\d{1,12}$/.test(match.pp)) continue;
      const info = mergeStocklearMedia(stocklearInfo(node.fields), stored[match.pp]);
      articles.push({ ...match, commercialSku: info?.sku || info?.packing?.salesSku || match.sku,
        commercialEan: match.ean || info?.packing?.salesEan || "" });
    }
    const next = result.pageInfo.hasNextPage ? result.pageInfo.endCursor : null;
    if (result.pageInfo.hasNextPage && (!next || next === after)) throw new Error("Paginazione articoli non valida.");
    after = next;
  } while (after);
  return { articles, stored };
}

export async function previewVidaXLPacking(lot: string, parsed: ReturnType<typeof parseVidaXLPacking>) {
  const { articles, stored } = await currentLot(lot);
  const matches = matchVidaXLPacking(parsed.groups, articles);
  const patches: StocklearPatch[] = [];
  const details = matches.map(({ group, matches, status }) => {
    const normalized = JSON.stringify(group.packing);
    const changed = matches.filter(article => JSON.stringify(stored[article.pp]?.packing) !== normalized);
    for (const article of changed) {
      const { id, pp, sku, ean } = article;
      const previous = stored[pp]?.packing;
      patches.push({
        id, pp, sku, ean, previousPacking: previous ? JSON.stringify(previous) : null,
        media: { sku: "", immagineProdotto: "", immagineSecondaria: "", linkProdotto: "", packing: group.packing },
      });
    }
    return {
      ...group, status, matched: matches.map(article => article.pp), changed: changed.length,
      difference: group.quantity === null || status === "review" ? null : group.quantity - matches.length,
      addToken: status === "missing" ? candidateToken(lot, group) : undefined,
    };
  });
  const distinctPhysical = new Set(patches.flatMap(patch => patch.media.packing?.cartons.flatMap(carton => [
    carton.sku && "SKU:" + packingCode(carton.sku), carton.ean && "EAN:" + packingCode(carton.ean),
  ]) || []).filter(Boolean));
  return {
    rows: parsed.rows, cartons: parsed.cartons, declared: parsed.declared, existing: articles.length,
    matched: new Set(details.flatMap(group => group.matched)).size,
    physicalCodes: distinctPhysical.size, patches: patches.length,
    batches: signStocklearBatches(lot, patches), groups: details,
  };
}

export async function addVidaXLArticle(lot: { id: string; handle: string }, value: unknown, override: unknown) {
  if (typeof value !== "string" || value.length > 70000) throw new Error("Seleziona un prodotto dall’anteprima del packing list.");
  const parts = value.split(".");
  if (parts.length !== 2) throw new Error("Conferma vidaXL non valida.");
  const [payload, proof] = parts;
  const supplied = Buffer.from(proof, "base64url"), expected = signature(payload);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) throw new Error("Conferma vidaXL non valida.");
  const { lot: target, group, expires } = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { lot: string; group: PackingGroup; expires: number };
  if (target !== lot.id || expires < Date.now()) throw new Error("Anteprima scaduta o lotto diverso. Ricarica il packing list.");
  const { articles } = await currentLot(lot.id);
  if (matchVidaXLPacking([group], articles)[0].status !== "missing") {
    throw new Error("Il prodotto è già presente o richiede una verifica dei codici commerciali. Ricarica l’anteprima.");
  }
  const retail = group.retail ?? parseManifestMoney(typeof override === "string" ? override.trim() : "");
  if (retail === null || retail <= 0) throw new Error("Indica il Retail verificato del prodotto completo.");
  const { salesSku, salesEan, picture, source } = group.packing;
  const digest = createHash("sha256").update("vidaxl-prodotto-completo-v1:" + group.key).digest("hex");
  const job = await createJob({ kind: "import", lottoHandle: lot.handle, digest, total: 1, fileName: "Aggiunta manuale vidaXL",
    uniquePacking: { sku: packingCode(salesSku), ean: packingCode(salesEan), retail } });
  if (job.uniquePacking?.retail !== retail) throw new Error("Esiste già una richiesta di aggiunta con un Retail diverso. Verifica lo stato del lavoro.");
  return uploadChunk(job.handle, 0, [{
    nomeProdotto: group.title, ean: salesEan, asin: "", upc: "", fnsku: "", lpn: "", palletId: "",
    condizioneOriginale: "", categoria: group.category, sottocategoria: "", retail, costoManifest: null,
    stocklear: { sku: salesSku, packing: group.packing, immagineProdotto: picture, immagineSecondaria: "",
      linkProdotto: source, peso: group.weight, marca: "vidaXL", prezzoMercato: null, valoreTotaleDichiarato: null,
      riga: group.row, foglio: group.sheet, quantita: 1, unita: 1 },
  }]);
}
