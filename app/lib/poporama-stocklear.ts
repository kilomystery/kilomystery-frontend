import type { VidaXLPacking } from "./poporama-vidaxl-packing-types";
import { testDocument } from "./poporama-pricing";

export const STOCKLEAR_INITIAL_PRICE_PERCENTAGE = 40;

export type StocklearUnit = {
  sku: string;
  packing?: VidaXLPacking;
  prezzoMercato: number | null;
  valoreTotaleDichiarato: number | null;
  peso: string;
  immagineProdotto: string;
  immagineSecondaria: string;
  linkProdotto: string;
  marca: string;
  riga: number;
  quantita: number;
  unita: number;
  foglio: string;
};

export function stocklearInfo(fields: { key: string; value: string | null }[]): StocklearUnit | undefined {
  const value = testDocument(fields.find(field => field.key === "risultati_test")?.value)._poporamaStocklear;
  return value && typeof value === "object" ? value as StocklearUnit : undefined;
}
