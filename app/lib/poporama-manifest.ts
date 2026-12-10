import * as XLSX from "xlsx";
import { parseCsv } from "./poporama-manifest-csv";
import { parseManifestMoney } from "./poporama-pricing";
import { vidaXLPackingHeaders } from "./poporama-vidaxl-packing";
import type { StocklearUnit } from "./poporama-stocklear";

export type ManifestArticle = { nomeProdotto: string; asin: string; ean: string; upc: string; fnsku: string; lpn: string; palletId: string; condizioneOriginale: string; categoria: string; sottocategoria: string; retail: number; costoManifest: number | null; numeroSeriale?: string; stocklear?: StocklearUnit };

const TITLE_HEADERS = ["item desc", "item description", "description", "product name", "title", "product title", "nome prodotto"];
const STOCKLEAR_HEADERS = ["name", "sku", "rrp", "quantity", "quality"];
const MAX_UNITS = 100000;

function headerKey(name: string) {
  return name.trim().toLowerCase();
}

function isStocklear(headers: string[]) {
  const keys = new Set(headers.map(headerKey));
  return STOCKLEAR_HEADERS.every(header => keys.has(header)) && ["omp", "amount", "product picture"].some(header => keys.has(header));
}

function value(row: Record<string, string>, names: string[]) {
  for (const name of names) {
    const key = Object.keys(row).find(key => headerKey(key) === headerKey(name));
    if (key && row[key]?.trim()) return row[key].trim();
  }
  return "";
}

export function manifestArticle(row: Record<string, string>, number: number, stocklear = false): ManifestArticle {
  const name = value(row, stocklear ? ["Name"] : TITLE_HEADERS);
  if (!name || name.length > 4000) throw new Error(`Riga ${number}: titolo mancante o superiore a 4000 caratteri. Nessuna riga viene scartata silenziosamente.`);
  const retailText = value(row, stocklear ? ["RRP"] : ["Unit Retail", "Retail", "Retail Amazon", "MSRP"]);
  const retail = retailText ? parseManifestMoney(retailText) : 0;
  if (retail === null) throw new Error(`Riga ${number}: ${stocklear ? "RRP" : "Retail"} non valido.`);
  return { nomeProdotto: name, retail, costoManifest: parseManifestMoney(value(row, ["COGS", "COST", "Unit Cost", "Unit COGS"])),
    asin: value(row, ["ASIN"]), ean: value(row, ["EAN"]), upc: value(row, ["UPC"]), fnsku: value(row, ["FNSKU"]), lpn: value(row, ["LPN"]),
    palletId: value(row, ["Pallet ID", "Pallet"]), condizioneOriginale: value(row, stocklear ? ["Quality"] : ["Condition"]), categoria: value(row, ["Category"]), sottocategoria: value(row, ["Subcategory"]), numeroSeriale: value(row, ["Serial", "Serial Number", "Numero seriale"]) };
}

function webUrl(text: string) {
  try {
    const url = new URL(text);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : "";
  } catch {
    return "";
  }
}

function appendRows(articles: ManifestArticle[], rows: Record<string, string>[], stocklear: boolean, sheet: string, firstRow: number) {
  for (const [index, row] of rows.entries()) {
    if (!Object.values(row).some(text => text.trim())) continue;
    const riga = firstRow + index;
    const article = manifestArticle(row, riga, stocklear);
    if (!stocklear) {
      if (articles.length === MAX_UNITS) throw new Error("Massimo 100.000 righe per manifest: dividi il file senza eliminare righe.");
      articles.push(article);
      continue;
    }
    const rawQuantity = value(row, ["Quantity"]);
    const quantita = Number(rawQuantity.replace(",", "."));
    if (!/^\d+(?:[.,]0+)?$/.test(rawQuantity) || !Number.isSafeInteger(quantita) || quantita < 1) {
      throw new Error(`Riga ${riga}: Quantity deve essere un numero intero positivo.`);
    }
    if (articles.length + quantita > MAX_UNITS) throw new Error("Massimo 100.000 unità per manifest: dividi il file senza eliminare righe.");
    const details = {
      sku: value(row, ["SKU"]),
      prezzoMercato: parseManifestMoney(value(row, ["OMP"])),
      valoreTotaleDichiarato: parseManifestMoney(value(row, ["Amount"])),
      peso: value(row, ["Weight"]),
      immagineProdotto: webUrl(value(row, ["Product picture"])),
      immagineSecondaria: webUrl(value(row, ["Secondary product picture"])),
      linkProdotto: webUrl(value(row, ["Source URL"])),
      marca: value(row, ["Brand"]),
      foglio: sheet, riga, quantita,
    };
    for (let unita = 1; unita <= quantita; unita++) articles.push({ ...article, stocklear: { ...details, unita } });
  }
}

function stocklearCell(sheet: XLSX.WorkSheet, header: string, r: number, c: number, formatted: string) {
  const cell = sheet[XLSX.utils.encode_cell({ r, c })];
  const key = headerKey(header);
  if (key === "ean" || key === "sku") {
    if (typeof cell?.v === "number" && Number.isSafeInteger(cell.v)) {
      return /^\d+$/.test(formatted) && Number(formatted) === cell.v ? formatted : String(cell.v);
    }
    return formatted;
  }
  if (["product picture", "secondary product picture", "source url"].includes(key)) {
    return webUrl(formatted) || webUrl(cell?.l?.Target ?? "");
  }
  if (typeof cell?.v !== "number") return formatted;
  // Excel can store computed currency cells as values such as 320.96999999999997.
  return ["rrp", "omp", "amount", "cogs", "cost", "unit cost", "unit cogs"].includes(key)
    ? cell.v.toFixed(2) : String(cell.v);
}

export function parseManifest(bytes: Uint8Array, fileName: string): ManifestArticle[] {
  const articles: ManifestArticle[] = [];
  if (/\.csv$/i.test(fileName)) {
    const { headers, rows } = parseCsv(new TextDecoder().decode(bytes));
    appendRows(articles, rows, isStocklear(headers), "", 2);
  } else if (/\.xlsx?$/i.test(fileName)) {
    const book = XLSX.read(bytes, { type: "array", cellFormula: false, cellHTML: false, cellStyles: false });
    for (const name of book.SheetNames) {
      const sheet = book.Sheets[name];
      if (!sheet["!ref"]) continue;
      const start = XLSX.utils.decode_range(sheet["!ref"]).s;
      const matrix = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1, raw: false, defval: "", blankrows: true });
      if (vidaXLPackingHeaders(matrix[3 - start.r] ?? [])) throw new Error("Apri «Integra packing list vidaXL» nel lotto Stocklear per abbinare i colli agli articoli.");
      const headerIndex = matrix.findIndex(row => isStocklear(row) || row.some(cell => TITLE_HEADERS.includes(headerKey(cell))));
      if (headerIndex < 0) continue;
      const headers = matrix[headerIndex];
      const stocklear = isStocklear(headers);
      const firstRow = start.r + headerIndex + 2;
      const rows = matrix.slice(headerIndex + 1).map((row, i) => Object.fromEntries(headers.map((key, j) => [
        key, stocklear ? stocklearCell(sheet, key, firstRow + i - 1, start.c + j, row[j] ?? "") : row[j] ?? "",
      ])));
      appendRows(articles, rows, stocklear, name, firstRow);
    }
  } else throw new Error("Carica un file CSV, XLS o XLSX.");
  if (!articles.length) throw new Error("Il manifest non contiene righe prodotto leggibili.");
  return articles;
}
