export type VidaXLCarton = {
  sku: string;
  ean: string;
  quantity: number;
  type: string;
};

export type VidaXLPacking = {
  salesSku: string;
  salesEan: string;
  cartons: VidaXLCarton[];
  picture: string;
  source: string;
};

export function packingSearchTerms(packing?: VidaXLPacking) {
  return packing ? [packing.salesSku, packing.salesEan, ...packing.cartons.flatMap(({ sku, ean }) => [sku, ean])] : [];
}
