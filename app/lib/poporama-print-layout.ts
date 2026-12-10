import { rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";

export const ink = rgb(.08, .08, .08);
export const popYellow = rgb(1, .83, .08);
export const secondaryInk = rgb(.32, .32, .32);

export function printText(value: string) {
  return value.replace(/[\u00a0\u202f]/g, " ").replace(/[^\x20-\x7e\xa0-\xff\u2018\u2019\u2013\u2014\u2022\u20ac\n]/g, " ").trim();
}

export function printLines(value: string, font: PDFFont, size: number, width: number, limit: number) {
  const lines: string[] = [];
  const fits = (line: string) => font.widthOfTextAtSize(line, size) <= width;
  for (const paragraph of printText(value).split("\n")) {
    let line = "";
    for (let word of paragraph.trim().split(/\s+/)) {
      const joined = line ? line + " " + word : word;
      if (fits(joined)) { line = joined; continue; }
      if (line) lines.push(line);
      while (!fits(word) && word.length > 1) {
        let cut = 1;
        while (cut < word.length && fits(word.slice(0, cut + 1))) cut++;
        lines.push(word.slice(0, cut));
        word = word.slice(cut);
      }
      line = word;
    }
    if (line) lines.push(line);
  }
  if (lines.length > limit && limit > 0) {
    let last = lines[limit - 1];
    while (last && !fits(last + "...")) last = last.slice(0, -1);
    lines[limit - 1] = last.trimEnd() + "...";
  }
  return lines.slice(0, limit);
}

export function placePrintImage(page: PDFPage, image: PDFImage, x: number, y: number, width: number, height: number) {
  const size = image.scaleToFit(width, height);
  page.drawImage(image, { x: x + (width - size.width) / 2, y: y + (height - size.height) / 2, ...size });
}

export function printStrikePrice(page: PDFPage, amount: string, x: number, y: number, size: number, font: PDFFont) {
  page.drawText(amount, { x, y, size, font, color: secondaryInk });
  page.drawLine({
    start: { x, y: y + size * .34 },
    end: { x: x + font.widthOfTextAtSize(amount, size), y: y + size * .34 },
    thickness: 1.1, color: secondaryInk,
  });
}
