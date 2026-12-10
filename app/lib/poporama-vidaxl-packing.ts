import * as XLSX from "xlsx";
import { parseManifestMoney } from "./poporama-pricing";
import { stocklearLink, type StocklearMatch } from "./poporama-stocklear-media";
import type { VidaXLCarton, VidaXLPacking } from "./poporama-vidaxl-packing-types";

const headers = ["product sku", "product ean", "sales sku", "sales ean", "picture link", "title", "quantity",
  "item type", "website link + title", "sales price euro", "net weight", "category"] as const;
type Header = typeof headers[number];
type Row = { row: number; sheet: string; sku: string; ean: string; salesSku: string; salesEan: string; quantity: number;
  type: string; picture: string; title: string; source: string; retail: number | null; weight: string; category: string };
export type PackingGroup = { key: string; title: string; retail: number | null; weight: string; category: string;
  sheet: string; row: number; quantity: number | null; cartonQuantity: number; packing: VidaXLPacking };
export type PackingTarget = StocklearMatch & { commercialSku: string; commercialEan: string };
export type PackingResult = {
  group: PackingGroup;
  matches: PackingTarget[];
  status: "matched" | "missing" | "review";
};

export const packingCode = (code: string) => code.trim().toUpperCase();
const headerKey = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();

export function vidaXLPackingHeaders(row: string[]) {
  const keys = new Set(row.map(value => headerKey(value || "")));
  return headers.every(header => keys.has(header));
}

export function parseVidaXLPacking(bytes: Uint8Array, filename: string) {
  if (!/\.xlsx?$/i.test(filename)) throw new Error("Seleziona il packing list Excel vidaXL (.xlsx o .xls).");
  const book = XLSX.read(bytes, { type: "array", cellHTML: false, cellStyles: false });
  const rows: Row[] = [];
  let declared = 0, hasDeclared = false;
  for (const name of book.SheetNames) {
    const sheet = book.Sheets[name];
    if (!sheet["!ref"]) continue;
    const range = XLSX.utils.decode_range(sheet["!ref"]);
    const column = new Map<string, number>();
    for (let c = range.s.c; c <= range.e.c; c++) {
      const cell = sheet[XLSX.utils.encode_cell({ r: 3, c })];
      if (cell?.v) column.set(headerKey(String(cell.v)), c);
    }
    if (!headers.every(header => column.has(header))) continue;
    const sheetCell = (r: number, header: Header): XLSX.CellObject | undefined =>
      sheet[XLSX.utils.encode_cell({ r, c: column.get(header)! })];
    const total = sheetCell(4, "quantity")?.v;
    if (total !== undefined && String(total).trim() && Number.isSafeInteger(Number(total)) && Number(total) >= 0) {
      declared += Number(total);
      hasDeclared = true;
    }
    if (range.e.r > 10005) throw new Error("Il packing list supera 10.000 righe per foglio.");
    for (let r = 5; r <= range.e.r; r++) {
      const get = (header: Header) => {
        const cell = sheetCell(r, header);
        if (!cell || cell.v === undefined || cell.v === null) return "";
        if (/ (sku|ean)$/.test(header) && typeof cell.v === "number") {
          if (!Number.isSafeInteger(cell.v)) throw new Error(`Riga ${r + 1}: codice numerico non rappresentabile.`);
          const formatted = XLSX.utils.format_cell(cell).trim();
          return /^\d+$/.test(formatted) && Number(formatted) === cell.v ? formatted : String(cell.v);
        }
        return String(cell.v).trim();
      };
      if (!headers.some(header => get(header))) continue;
      const title = get("title");
      const source = stocklearLink(sheetCell(r, "website link + title")?.l?.Target) || stocklearLink(get("website link + title"));
      const picture = stocklearLink(get("picture link")) || stocklearLink(sheetCell(r, "picture link")?.l?.Target);
      const quantity = Number(get("quantity").replace(",", "."));
      if (!Number.isSafeInteger(quantity) || quantity <= 0 || !title) throw new Error(`Riga ${r + 1} del foglio ${name}: titolo o quantità non validi.`);
      const retail = get("sales price euro");
      const rawPrice = sheetCell(r, "sales price euro")?.v;
      rows.push({ row: r + 1, sheet: name, sku: get("product sku"), ean: get("product ean"),
        salesSku: get("sales sku"), salesEan: get("sales ean"), quantity, type: get("item type"),
        title, source, picture, retail: typeof rawPrice === "number" ? parseManifestMoney(rawPrice.toFixed(2)) : parseManifestMoney(retail),
        weight: get("net weight"), category: get("category") });
    }
  }
  if (!rows.length) throw new Error("Packing list vidaXL non leggibile. Verifica le intestazioni alla riga 4 e i prodotti dalla riga 6.");
  const byProduct = new Map<string, Row[]>();
  for (const row of rows) {
    const key = row.salesSku || row.salesEan ? JSON.stringify([packingCode(row.salesSku), packingCode(row.salesEan)]) : `${row.sheet}:${row.row}`;
    const group = byProduct.get(key);
    if (group) group.push(row);
    else byProduct.set(key, [row]);
  }
  const groups = [...byProduct.entries()].map(([key, entries]): PackingGroup => {
    const cartons = new Map<string, VidaXLCarton>();
    for (const row of entries) {
      const id = JSON.stringify([packingCode(row.sku), packingCode(row.ean), row.type.toLowerCase()]);
      const carton = cartons.get(id);
      if (carton) carton.quantity += row.quantity;
      else cartons.set(id, { sku: row.sku, ean: row.ean, quantity: row.quantity, type: row.type });
    }
    const priced = entries.filter(row => row.retail !== null && row.retail > 0);
    const pricedCartons = new Set(priced.map(row => JSON.stringify([packingCode(row.sku), packingCode(row.ean)])));
    const prices = new Set(priced.map(row => row.retail));
    const preferred = priced[0] ?? entries[0];
    const positiveRetail = pricedCartons.size === 1 && prices.size === 1;
    return {
      key, title: preferred.title, retail: positiveRetail ? preferred.retail : null,
      weight: preferred.weight, category: preferred.category, row: preferred.row, sheet: preferred.sheet,
      quantity: positiveRetail ? priced.reduce((sum, row) => sum + row.quantity, 0) : null,
      cartonQuantity: entries.reduce((sum, row) => sum + row.quantity, 0),
      packing: {
        salesSku: preferred.salesSku, salesEan: preferred.salesEan, cartons: [...cartons.values()],
        picture: preferred.picture || entries.find(row => row.picture)?.picture || "",
        source: preferred.source || entries.find(row => row.source)?.source || "",
      },
    };
  });
  return { rows: rows.length, cartons: rows.reduce((sum, row) => sum + row.quantity, 0), declared: hasDeclared ? declared : null, groups };
}

export function matchVidaXLPacking(groups: PackingGroup[], existing: PackingTarget[]): PackingResult[] {
  const bySku = new Map<string, PackingTarget[]>(), byEan = new Map<string, PackingTarget[]>();
  const index = (map: Map<string, PackingTarget[]>, code: string, entry: PackingTarget) => {
    if (!code) return;
    const list = map.get(code);
    if (list) list.push(entry);
    else map.set(code, [entry]);
  };
  for (const entry of existing) {
    index(bySku, packingCode(entry.commercialSku), entry);
    index(byEan, packingCode(entry.commercialEan), entry);
  }
  const sales = new Map<string, number>();
  for (const { packing } of groups) {
    for (const [type, code] of [["sku", packing.salesSku], ["ean", packing.salesEan]]) {
      if (code) {
        const key = type + ":" + packingCode(code);
        sales.set(key, (sales.get(key) || 0) + 1);
      }
    }
  }
  return groups.map(group => {
    const sku = packingCode(group.packing.salesSku), ean = packingCode(group.packing.salesEan);
    if ((!sku && !ean) || (sales.get("sku:" + sku) || 0) > 1 || (sales.get("ean:" + ean) || 0) > 1) {
      return { group, matches: [], status: "review" };
    }
    const candidates = [...new Set([...(bySku.get(sku) || []), ...(byEan.get(ean) || [])])];
    const matches = candidates.filter(entry =>
      (!sku || !entry.commercialSku || sku === packingCode(entry.commercialSku)) &&
      (!ean || !entry.commercialEan || ean === packingCode(entry.commercialEan)));
    if (matches.length < candidates.length) return { group, matches: [], status: "review" };
    return { group, matches, status: matches.length ? "matched" : "missing" };
  });
}
