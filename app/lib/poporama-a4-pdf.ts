import { PDFDocument, StandardFonts, type PDFImage } from "pdf-lib";
import QRCode from "qrcode";
import { a4ImageUrl, a4Money, a4PrintPrices, type a4Card } from "./poporama-a4";
import { ink, popYellow, secondaryInk, printLines, printStrikePrice, printText, placePrintImage } from "./poporama-print-layout";

type Card = ReturnType<typeof a4Card>;
const A4: [number, number] = [595.28, 841.89];
const margin = 30;
const width = A4[0] - 2 * margin;

async function loadFromImageRoute(url: string) {
  const response = await fetch(a4ImageUrl(url, true), { signal: AbortSignal.timeout(9500) });
  return response.ok ? new Uint8Array(await response.arrayBuffer()) : null;
}

export async function buildA4Pdf(cards: Card[], link: (pp: string) => string, progress?: (done: number) => void,
  loadImage: (url: string) => Promise<Uint8Array | null> = loadFromImageRoute) {
  const pdf = await PDFDocument.create();
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const photos = new Map<string, Promise<PDFImage | null>>();

  function loadPhoto(url: string) {
    if (!photos.has(url)) photos.set(url, (async () => {
      try {
        const bytes = await loadImage(url);
        return bytes ? await pdf.embedJpg(bytes) : null;
      } catch { return null; }
    })());
    return photos.get(url)!;
  }

  for (const [i, card] of cards.entries()) {
    const page = pdf.addPage(A4);
    const article = card.article;
    const stocklear = article.stocklear;
    const text = (value: string, x: number, y: number, size: number, font = regular, color = ink) =>
      page.drawText(printText(value), { x, y, size, font, color });

    page.drawRectangle({ x: margin, y: 765, width, height: 48, color: popYellow });
    text("POPORAMA", margin + 13, 781, 25, bold);
    text("Marchi top, prezzi POP", A4[0] - margin - 132, 784, 11, bold);

    let titleSize = 23;
    let title = printLines(article.nomeProdotto, bold, titleSize, width, 4);
    if (title.length === 4) {
      titleSize = 20;
      title = printLines(article.nomeProdotto, bold, titleSize, width, 3);
    }
    title.forEach((line, index) => text(line, margin, 734 - index * (titleSize + 4), titleSize, bold));
    let cursor = 734 - Math.max(0, title.length - 1) * (titleSize + 4) - 13;

    const images = (await Promise.all(card.images.slice(0, 3).map(loadPhoto))).filter((image): image is PDFImage => image !== null);
    const facts = [
      card.dimensions && `Dimensioni: ${card.dimensions}`,
      stocklear?.marca && `Marca: ${stocklear.marca}`,
      stocklear?.peso && `Peso: ${stocklear.peso}`,
    ].filter(Boolean).join("  •  ");
    const sections = [
      { title: "Caratteristiche", lines: printLines(card.features || "", regular, 11, width, images.length ? 5 : 6) },
      { title: "Descrizione", lines: printLines(card.description || "", regular, 11, width, images.length ? 5 : 7) },
    ].filter(section => section.lines.length);
    const factLines = printLines(facts, bold, 11, width, 2);
    const detailsHeight = factLines.length * 15 + sections.reduce((sum, section) => sum + 20 + section.lines.length * 15, 0);
    const { listino, poporama } = a4PrintPrices(article);
    const priceHeight = poporama !== null ? 103 : listino !== null ? 43 : 0;
    const priceBottom = 122;
    if (images.length) {
      const bottom = priceBottom + priceHeight + detailsHeight + 20;
      const imageHeight = cursor - bottom;
      const sideWidth = 135;
      const sideBySide = images.length > 1 && images[0].width / images[0].height < 1.65;
      if (sideBySide) {
        placePrintImage(page, images[0], margin, bottom + 6, width - sideWidth - 14, imageHeight - 12);
        const tileHeight = imageHeight / (images.length - 1);
        images.slice(1).forEach((image, index) =>
          placePrintImage(page, image, A4[0] - margin - sideWidth, cursor - (index + 1) * tileHeight + 6, sideWidth, tileHeight - 12));
      } else {
        const strip = images.length > 1 ? Math.min(87, imageHeight * .29) : 0;
        placePrintImage(page, images[0], margin, bottom + strip + 6, width, imageHeight - strip - 12);
        images.slice(1).forEach((image, index) => {
          const tileWidth = width / (images.length - 1);
          placePrintImage(page, image, margin + index * tileWidth + 6, bottom + 4, tileWidth - 12, strip - 8);
        });
      }
      cursor = bottom - 3;
    }
    for (const line of factLines) {
      text(line, margin, cursor, 11, bold);
      cursor -= 15;
    }
    for (const section of sections) {
      text(section.title, margin, cursor, 12, bold);
      cursor -= 17;
      for (const line of section.lines) {
        text(line, margin, cursor, 11);
        cursor -= 15;
      }
      cursor -= 3;
    }

    // Con foto, prezzi e codici restano nella stessa posizione su tutto il lotto.
    const bottom = images.length ? priceBottom : cursor - priceHeight - 14;
    if (priceHeight) {
      page.drawRectangle({ x: margin, y: bottom, width, height: priceHeight, color: popYellow });
      if (listino !== null) {
        const y = bottom + priceHeight - 22;
        text("Prezzo di listino", margin + 14, y, 11, regular, secondaryInk);
        const amount = printText(a4Money(listino));
        printStrikePrice(page, amount, margin + 105, y, Math.min(13, (width - 120) / regular.widthOfTextAtSize(amount, 1)), regular);
      }
      if (poporama !== null) {
        text("Prezzo Poporama", margin + 15, bottom + 57, 12, bold);
        const amount = printText(a4Money(poporama));
        const saving = listino === null ? 0 : Math.floor(100 * (1 - poporama / listino) + 1e-8);
        const amountWidth = width - (saving > 0 ? 162 : 30);
        text(amount, margin + 13, bottom + 13, Math.min(46, amountWidth / bold.widthOfTextAtSize(amount, 1)), bold);
        if (saving > 0) {
          page.drawRectangle({ x: A4[0] - margin - 125, y: bottom + 17, width: 110, height: 32, color: ink });
          text(`Risparmi il ${saving}%`, A4[0] - margin - 115, bottom + 28, 11, bold, popYellow);
        }
      }
    }

    const footer = bottom - 19;
    const barcode = await pdf.embedPng(await QRCode.toDataURL(link(article.codicePP), { margin: 4, width: 260, errorCorrectionLevel: "M" }));
    page.drawImage(barcode, { x: A4[0] - margin - 76, y: footer - 74, width: 76, height: 76 });
    const identifiers = [article.grado && `Grado ${article.grado === "NEW" ? "NUOVO" : article.grado}`, article.codicePP].filter(Boolean).join("  •  ");
    const codes = [stocklear?.sku && `SKU ${stocklear.sku}`, article.ean && `EAN ${article.ean}`].filter(Boolean).join("  •  ");
    const cartons = card.manual?.parent ? `Cartone della scheda ${card.manual.parent}`
      : card.manual?.cartons || card.components.length
        ? `Cartoni: ${card.manual?.cartons ?? 1 + card.components.length}${card.components.length ? `  •  PP collegati: ${card.components.join(", ")}` : ""}` : "";
    text(identifiers, margin, footer - 7, 14, bold);
    printLines(codes, regular, 10, width - 90, 2).forEach((line, index) => text(line, margin, footer - 26 - index * 12, 10));
    printLines(cartons, regular, 9, width - 90, 2).forEach((line, index) => text(line, margin, footer - 53 - index * 11, 9));
    progress?.(i + 1);
  }
  return pdf.save();
}
