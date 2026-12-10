import {
  PDFDocument,
  PDFPage,
  type PDFImage,
  PDFFont,
  StandardFonts,
  rgb,
} from "pdf-lib";
import QRCode from "qrcode";
import { a4ImageUrl, a4Url } from "../lib/poporama-a4";
import { ink, popYellow, secondaryInk, printLines, printStrikePrice, printText, placePrintImage } from "../lib/poporama-print-layout";
import type { StocklearDetails } from "../lib/poporama-stocklear-media";

export type Grade =
  | "NEW"
  | "A"
  | "B"
  | "C"
  | "D"
  | "N";

export type LabelData = {
  code: string;
  brand: string;
  model: string;
  productType: string;

  serial?: string;
  lpn?: string;
  originCondition?: string;
  cosmeticCondition?: string;
  missingAccessories?: string;
  defects?: string;

  stocklear?: ReturnType<typeof stocklearLabelMedia>;
  priceValid?: boolean;
  referencePrice?: string;
  poporamaPrice?: string;

  grade: Grade;
  testDate: string;
};

export function stocklearLabelMedia(media?: StocklearDetails) {
  return {
    sku: media?.sku || media?.packing?.salesSku || "",
    images: [...new Set([a4Url(media?.immagineProdotto), a4Url(media?.immagineSecondaria), a4Url(media?.packing?.picture)].filter(Boolean))],
  };
}

const MM_TO_PT = 72 / 25.4;

const A6_WIDTH =
  105 * MM_TO_PT;

const A6_HEIGHT =
  148 * MM_TO_PT;

// ============================================================
// ETICHETTA SINGOLA
// ============================================================

export async function downloadPoporamaLabelPdf(
  data: LabelData
) {
  await downloadPoporamaLabelsPdf([data], createFileName(data));
}

export async function downloadPoporamaLabelsPdf(labels: LabelData[], fileName = "POPORAMA_ETICHETTE.pdf") {
  if (!labels.length) throw new Error("Nessuna etichetta da generare.");
  const pdfDoc = await PDFDocument.create();
  const regular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const bold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const photos = new Map<string, Promise<PDFImage | null>>();

  function loadPhoto(url: string) {
    if (!photos.has(url)) photos.set(url, (async () => {
      try {
        const response = await fetch(a4ImageUrl(url, true), { signal: AbortSignal.timeout(9500) });
        return response.ok ? await pdfDoc.embedJpg(await response.arrayBuffer()) : null;
      } catch {
        return null;
      }
    })());
    return photos.get(url)!;
  }

  const preload = 6;
  for (let offset = 0; offset < labels.length; offset += preload) {
    const batch = labels.slice(offset, offset + preload);
    const images = await Promise.all(batch.map(async label => {
      for (const url of label.stocklear?.images || []) {
        const image = await loadPhoto(url);
        if (image) return image;
      }
      return null;
    }));
    for (const [index, label] of batch.entries()) {
      if (label.stocklear) await addStocklearLabelPage(pdfDoc, label, regular, bold, images[index]);
      else await addPoporamaLabelPage(pdfDoc, label, regular, bold);
    }
    await yieldToBrowser();
  }

  downloadPdfBytes(await pdfDoc.save(), fileName);
}

function labelQrLink(code: string) {
  const lang = window.location.pathname.match(/^\/([a-z]{2})\/poporama-test(?:\/|$)/i)?.[1] || "it";
  return `${window.location.origin}/${lang}/poporama-test/articoli/${encodeURIComponent(code)}`;
}

async function addStocklearLabelPage(pdf: PDFDocument, data: LabelData, regular: PDFFont, bold: PDFFont, photo: PDFImage | null) {
  const page = pdf.addPage([A6_WIDTH, A6_HEIGHT]);
  const margin = 15;
  const width = A6_WIDTH - 2 * margin;
  const text = (value: string, x: number, y: number, size: number, font = regular, color = ink) =>
    page.drawText(printText(value), { x, y, size, font, color });
  page.drawRectangle({ x: margin, y: 371, width, height: 33, color: popYellow });
  text("POPORAMA", margin + 9, 382, 18, bold);
  text("Marchi top, prezzi POP", A6_WIDTH - margin - 88, 385, 7.5, bold);

  let titleSize = 13;
  let title = printLines(data.model || data.code, bold, titleSize, width, 4);
  if (title.length === 4) {
    titleSize = 11;
    title = printLines(data.model || data.code, bold, titleSize, width, 3);
  }
  title.forEach((line, index) => text(line, margin, 352 - index * 16, titleSize, bold));
  const top = 342 - Math.max(0, title.length - 1) * 16;
  const showList = hasPrice(data.referencePrice, false);
  const showSale = data.priceValid !== false && hasPrice(data.poporamaPrice);
  const priceHeight = showSale ? (showList ? 70 : 53) : showList ? 28 : 0;
  const priceBottom = photo ? 86 : top - priceHeight - 8;
  if (photo) {
    const bottom = priceBottom + priceHeight + 8;
    placePrintImage(page, photo, margin, bottom, width, top - bottom);
  }
  if (priceHeight) {
    page.drawRectangle({ x: margin, y: priceBottom, width, height: priceHeight, color: popYellow });
    if (showList) {
      const y = priceBottom + priceHeight - 16;
      text("Prezzo di listino", margin + 10, y, 9);
      const amount = printText(formatPrice(data.referencePrice!));
      const size = Math.min(11, (width - 99) / regular.widthOfTextAtSize(amount, 1));
      printStrikePrice(page, amount, margin + 88, y, size, regular);
    }
    if (showSale) {
      text("Prezzo Poporama", margin + 10, priceBottom + 40, 9, bold);
      const amount = printText(formatPrice(data.poporamaPrice!));
      text(amount, margin + 9, priceBottom + 8, Math.min(30, (width - 20) / bold.widthOfTextAtSize(amount, 1)), bold);
    }
  }

  const footer = priceBottom - 16;
  text(`Grado ${data.grade === "NEW" ? "NUOVO" : data.grade}`, margin, footer, 11, bold);
  const condition = getGradeDescription(data.grade);
  if (condition) text(condition, margin, footer - 11, 6.7, regular, secondaryInk);
  text(data.code, margin, footer - 28, 12, bold);
  if (data.stocklear?.sku) {
    printLines(`SKU ${data.stocklear.sku}`, regular, 9, width - 63, 2).forEach((line, index) =>
      text(line, margin, footer - 41 - index * 10, 9));
  }
  const qr = await pdf.embedPng(await QRCode.toDataURL(labelQrLink(data.code), { margin: 4, width: 220, errorCorrectionLevel: "M" }));
  page.drawImage(qr, { x: A6_WIDTH - margin - 58, y: footer - 53, width: 58, height: 58 });
}

// ============================================================
// CREA UNA PAGINA A6
// ============================================================

async function addPoporamaLabelPage(
  pdfDoc: PDFDocument,
  data: LabelData,
  regularFont: PDFFont,
  boldFont: PDFFont
) {
  const page =
    pdfDoc.addPage([
      A6_WIDTH,
      A6_HEIGHT,
    ]);

  const black =
    rgb(0, 0, 0);

  const white =
    rgb(1, 1, 1);

  const gray =
    rgb(
      0.35,
      0.35,
      0.35
    );

  const margin = 17;

  let y =
    A6_HEIGHT - 22;

  // ==========================================================
  // POPORAMA
  // ==========================================================

  drawCenteredText(
    page,
    "POPORAMA",
    y,
    21,
    boldFont,
    black
  );

  y -= 15;

  drawCenteredText(
    page,
    "I MIGLIORI MARCHI A PREZZI POPOLARI",
    y,
    7,
    boldFont,
    black
  );

  y -= 10;

  page.drawLine({
    start: {
      x: margin,
      y,
    },

    end: {
      x:
        A6_WIDTH -
        margin,
      y,
    },

    thickness: 2,
    color: black,
  });

  y -= 17;

  // ==========================================================
  // TIPO PRODOTTO
  // ==========================================================

  const productType = cleanPdfText(data.productType || "").trim();
  if (productType) {
    drawCenteredTextFit(page, productType.toUpperCase(), y, 7, 5, boldFont, gray, A6_WIDTH - margin * 2);
    y -= 15;
  }

  // ==========================================================
  // NOME PRODOTTO
  // ==========================================================

  const productName =
    cleanPdfText(
      `${data.brand || ""} ${
        data.model || ""
      }`
    )
      .trim()
      .toUpperCase() ||
    "PRODOTTO";

  drawCenteredTextFit(
    page,
    productName,
    y,
    16,
    7,
    boldFont,
    black,
    A6_WIDTH -
      margin * 2
  );

  y -= 25;

  // ==========================================================
  // BOX GRADO
  // ==========================================================

  const gradeBoxHeight = data.lpn ? 89 : 105;

  page.drawRectangle({
    x: margin,

    y:
      y -
      gradeBoxHeight,

    width:
      A6_WIDTH -
      margin * 2,

    height:
      gradeBoxHeight,

    borderColor: black,
    borderWidth: 3,
  });

  drawCenteredText(
    page,
    "GRADO",
    y - 15,
    9,
    boldFont,
    black
  );

  drawCenteredTextFit(
    page,
    data.grade === "NEW" ? "NUOVO" : data.grade,
    y - (data.lpn ? 66 : 76),
    61,
    24,
    boldFont,
    black,
    A6_WIDTH - margin * 2 - 12
  );

  drawCenteredTextFit(
    page,
    getGradeDescription(
      data.grade
    ),
    y - (data.lpn ? 81 : 96),
    8,
    5.5,
    boldFont,
    black,
    A6_WIDTH -
      margin * 2 -
      12
  );

  y -=
    gradeBoxHeight +
    10;

  // ==========================================================
  // DIFETTO C / D
  // ==========================================================

  if (
    data.defects &&
    (
      data.grade === "C" ||
      data.grade === "D"
    )
  ) {
    const defectText =
      truncate(
        cleanPdfText(
          data.defects
        ),
        95
      );

    page.drawRectangle({
      x: margin,

      y: y - 34,

      width:
        A6_WIDTH -
        margin * 2,

      height: 34,

      borderColor:
        black,

      borderWidth:
        1.5,
    });

    page.drawText(
      "DIFETTO DICHIARATO",
      {
        x:
          margin +
          6,

        y:
          y -
          11,

        size: 6.5,
        font: boldFont,
        color: black,
      }
    );

    drawWrappedText(
      page,
      defectText,
      margin + 6,
      y - 21,

      A6_WIDTH -
        margin * 2 -
        12,

      7,
      8,
      boldFont,
      black,
      2
    );

    y -= 38;
  }

  // ==========================================================
  // CONDIZIONI
  // ==========================================================

  if (data.cosmeticCondition?.trim()) {
    y = drawInfoRow(page, "Estetica", cleanPdfText(data.cosmeticCondition), margin, y, boldFont, regularFont);
  }
  if (data.missingAccessories?.trim()) {
    y = drawInfoRow(page, "Accessori", cleanPdfText(`Mancanti: ${data.missingAccessories}`), margin, y, boldFont, regularFont);
  }

  if (data.lpn) {
    const text = cleanPdfText(`LPN: ${data.lpn}`);
    const available = A6_WIDTH - margin * 2;
    const size = Math.min(7, available / boldFont.widthOfTextAtSize(text, 1));
    page.drawText(text, { x: margin, y, size, font: boldFont, color: black });
    y -= 11;
  }

  // ==========================================================
  // PREZZO DI LISTINO
  // ==========================================================

  const showListPrice = hasPrice(data.referencePrice, false);
  const showPoporama = data.priceValid !== false && hasPrice(data.poporamaPrice);
  if (showListPrice || showPoporama) {
    page.drawLine({ start: { x: margin, y }, end: { x: A6_WIDTH - margin, y }, thickness: 0.8, color: black });
    y -= 16;
  }

  if (showListPrice) {
    page.drawText(
      "Prezzo di listino",
      {
        x: margin,
        y,

        size: 8.5,
        font: boldFont,
        color: black,
      }
    );

    const referenceText =
      formatPrice(
        data.referencePrice!
      );

    const referenceSize =
      14;

    const referenceWidth =
      boldFont.widthOfTextAtSize(
        referenceText,
        referenceSize
      );

    const referenceX =
      A6_WIDTH -
      margin -
      referenceWidth;

    page.drawText(
      referenceText,
      {
        x:
          referenceX,

        y:
          y -
          2,

        size:
          referenceSize,

        font:
          boldFont,

        color:
          black,
      }
    );

    // SBARRATURA RETAIL

    page.drawLine({
      start: {
        x:
          referenceX -
          2,

        y:
          y +
          4,
      },

      end: {
        x:
          referenceX +
          referenceWidth +
          2,

        y:
          y +
          4,
      },

      thickness:
        1.7,

      color:
        black,
    });

    y -= 18;
  }

  // ==========================================================
  // PREZZO POPORAMA
  //
  // IMPORTANTE:
  // viene mostrato ANCHE per il grado N.
  // ==========================================================

  if (showPoporama) {
    const priceBoxHeight =
      48;

    page.drawRectangle({
      x: margin,

      y:
        y -
        priceBoxHeight,

      width:
        A6_WIDTH -
        margin * 2,

      height:
        priceBoxHeight,

      color: black,
    });

    drawCenteredText(
      page,
      "Prezzo Poporama",
      y - 12,
      7,
      boldFont,
      white
    );

    drawCenteredText(
      page,

      formatPrice(
        data.poporamaPrice!
      ),

      y - 38,
      22,
      boldFont,
      white
    );

    y -=
      priceBoxHeight +
      8;
  }

  // ==========================================================
  // CODICE PP
  // ==========================================================

  page.drawLine({
    start: {
      x: margin,
      y,
    },

    end: {
      x:
        A6_WIDTH -
        margin,
      y,
    },

    thickness:
      0.8,

    color:
      black,
  });

  y -= 13;

  page.drawText(
    cleanPdfText(
      data.code
    ),
    {
      x: margin,
      y,

      size: 10,
      font: boldFont,
      color: black,
    }
  );

  // ==========================================================
  // SERIALE
  // ==========================================================

  if (data.serial) {
    y -= 9;

    page.drawText(
      `Seriale: ${truncate(
        cleanPdfText(
          data.serial
        ),
        28
      )}`,
      {
        x: margin,
        y,

        size: 6.5,
        font: regularFont,
        color: black,
      }
    );
  }

  // ==========================================================
  // QR CODE
  // ==========================================================

  const qrValue = labelQrLink(data.code);

  const qrDataUrl =
    await QRCode.toDataURL(
      qrValue,
      {
        margin: 0,
        width: 220,

        errorCorrectionLevel:
          "M",
      }
    );

  const qrBase64 =
    qrDataUrl.split(
      ","
    )[1];

  const qrBytes =
    base64ToUint8Array(
      qrBase64
    );

  const qrImage =
    await pdfDoc.embedPng(
      qrBytes
    );

  const qrSize = 47;

  page.drawImage(
    qrImage,
    {
      x:
        A6_WIDTH -
        margin -
        qrSize,

      y: 17,

      width:
        qrSize,

      height:
        qrSize,
    }
  );
}

// ============================================================
// DOWNLOAD
// ============================================================

function downloadPdfBytes(
  pdfBytes: Uint8Array,
  fileName: string
) {
  const blob =
    new Blob(
      [
        new Uint8Array(
          pdfBytes
        ),
      ],
      {
        type:
          "application/pdf",
      }
    );

  const url =
    URL.createObjectURL(
      blob
    );

  const link =
    document.createElement(
      "a"
    );

  link.href = url;

  link.download =
    fileName;

  document.body.appendChild(
    link
  );

  link.click();

  document.body.removeChild(
    link
  );

  setTimeout(() => {
    URL.revokeObjectURL(
      url
    );
  }, 1500);
}

// ============================================================
// TESTO CENTRATO
// ============================================================

function drawCenteredText(
  page: PDFPage,
  text: string,
  y: number,
  size: number,
  font: PDFFont,
  color: ReturnType<
    typeof rgb
  >
) {
  const safeText =
    cleanPdfText(text);

  const width =
    font.widthOfTextAtSize(
      safeText,
      size
    );

  page.drawText(
    safeText,
    {
      x:
        (
          A6_WIDTH -
          width
        ) / 2,

      y,
      size,
      font,
      color,
    }
  );
}

// ============================================================
// TESTO CENTRATO CON RIDUZIONE FONT
// ============================================================

function drawCenteredTextFit(
  page: PDFPage,
  text: string,
  y: number,
  startSize: number,
  minSize: number,
  font: PDFFont,
  color: ReturnType<
    typeof rgb
  >,
  maxWidth: number
) {
  const safeText =
    cleanPdfText(text);

  let size =
    startSize;

  while (
    font.widthOfTextAtSize(
      safeText,
      size
    ) >
      maxWidth &&
    size >
      minSize
  ) {
    size -= 0.5;
  }

  let finalText =
    safeText;

  if (
    font.widthOfTextAtSize(
      finalText,
      size
    ) >
    maxWidth
  ) {
    finalText =
      fitText(
        finalText,
        font,
        size,
        maxWidth
      );
  }

  drawCenteredText(
    page,
    finalText,
    y,
    size,
    font,
    color
  );
}

// ============================================================
// RIGA INFORMAZIONE
// ============================================================

function drawInfoRow(
  page: PDFPage,
  label: string,
  value: string,
  x: number,
  y: number,
  boldFont: PDFFont,
  regularFont: PDFFont
) {
  const labelText =
    `${label}:`;

  page.drawText(
    labelText,
    {
      x,
      y,

      size: 6.5,
      font: boldFont,

      color:
        rgb(
          0,
          0,
          0
        ),
    }
  );

  const labelWidth =
    boldFont.widthOfTextAtSize(
      labelText,
      6.5
    );

  const availableWidth =
    A6_WIDTH -
    x -
    17 -
    labelWidth -
    5;

  const valueText =
    fitText(
      cleanPdfText(
        value
      ),
      regularFont,
      6.5,
      availableWidth
    );

  page.drawText(
    valueText,
    {
      x:
        x +
        labelWidth +
        4,

      y,

      size: 6.5,

      font:
        regularFont,

      color:
        rgb(
          0,
          0,
          0
        ),
    }
  );

  return y - 11;
}

// ============================================================
// TESTO MULTIRIGA
// ============================================================

function drawWrappedText(
  page: PDFPage,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  fontSize: number,
  lineHeight: number,
  font: PDFFont,
  color: ReturnType<
    typeof rgb
  >,
  maxLines: number
) {
  const safeText =
    cleanPdfText(text);

  const words =
    safeText.split(
      /\s+/
    );

  const lines:
    string[] = [];

  let currentLine =
    "";

  for (
    const word of words
  ) {
    const testLine =
      currentLine
        ? `${currentLine} ${word}`
        : word;

    const width =
      font.widthOfTextAtSize(
        testLine,
        fontSize
      );

    if (
      width <=
      maxWidth
    ) {
      currentLine =
        testLine;
    } else {
      if (
        currentLine
      ) {
        lines.push(
          currentLine
        );
      }

      currentLine =
        word;

      if (
        lines.length >=
        maxLines
      ) {
        break;
      }
    }
  }

  if (
    currentLine &&
    lines.length <
      maxLines
  ) {
    lines.push(
      currentLine
    );
  }

  lines
    .slice(
      0,
      maxLines
    )
    .forEach(
      (
        line,
        index
      ) => {
        page.drawText(
          line,
          {
            x,

            y:
              y -
              index *
                lineHeight,

            size:
              fontSize,

            font,
            color,
          }
        );
      }
    );
}

// ============================================================
// RIDUZIONE TESTO
// ============================================================

function fitText(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
) {
  const safeText =
    cleanPdfText(text);

  if (
    font.widthOfTextAtSize(
      safeText,
      fontSize
    ) <= maxWidth
  ) {
    return safeText;
  }

  let shortened =
    safeText;

  while (
    shortened.length >
      3 &&
    font.widthOfTextAtSize(
      `${shortened}...`,
      fontSize
    ) >
      maxWidth
  ) {
    shortened =
      shortened.slice(
        0,
        -1
      );
  }

  return `${shortened}...`;
}

// ============================================================
// TRONCA STRINGA
// ============================================================

function truncate(
  text: string,
  maxLength: number
) {
  if (
    text.length <=
    maxLength
  ) {
    return text;
  }

  return `${text.slice(
    0,
    maxLength - 3
  )}...`;
}

// ============================================================
// PREZZO
// ============================================================

function hasPrice(
  value?: string,
  allowZero = true
) {
  if (
    value === undefined ||
    value === null ||
    value.trim() === ""
  ) {
    return false;
  }

  const number =
    Number(
      value
        .trim()
        .replace(
          ",",
          "."
        )
    );

  return (
    Number.isFinite(
      number
    ) &&
    (allowZero ? number >= 0 : number > 0)
  );
}

function formatPrice(
  value: string
) {
  const number =
    Number(
      value
        .trim()
        .replace(
          ",",
          "."
        )
    );

  if (
    !Number.isFinite(
      number
    )
  ) {
    return "€ 0,00";
  }

  return new Intl.NumberFormat(
    "it-IT",
    {
      style:
        "currency",

      currency:
        "EUR",
    }
  ).format(
    number
  );
}

// ============================================================
// DESCRIZIONE GRADO
// ============================================================

function getGradeDescription(
  grade: Grade
) {
  switch (grade) {
    case "NEW":
      return "PRODOTTO NUOVO";

    case "A":
      return "TESTATO - PIENAMENTE FUNZIONANTE";

    case "B":
      return "TESTATO - FUNZIONANTE CON INCOMPLETEZZA";

    case "C":
      return "TESTATO - NON FUNZIONANTE";

    case "D":
      return "LEGACY - NON FUNZIONANTE / RICAMBI";

    case "N":
      return "Non testato";

    default:
      return "";
  }
}

// ============================================================
// NOME FILE SINGOLO
// ============================================================

function createFileName(
  data: LabelData
) {
  const clean = (
    value: string
  ) =>
    value
      .trim()
      .toUpperCase()
      .replace(
        /[^A-Z0-9]+/g,
        "-"
      )
      .replace(
        /^-|-$/g,
        ""
      );

  return [
    "POPORAMA",
    clean(
      data.code
    ),
    clean(
      data.brand
    ),
    clean(
      data.model
    ),
    `GRADO-${data.grade === "NEW" ? "NUOVO" : data.grade}`,
  ]
    .filter(Boolean)
    .join("_")
    .concat(".pdf");
}

// ============================================================
// BASE64 -> UINT8ARRAY
//
// Non dipende direttamente da atob.
// Funziona nel browser moderno.
// ============================================================

function base64ToUint8Array(
  base64: string
) {
  const binary =
    window.atob(
      base64
    );

  const bytes =
    new Uint8Array(
      binary.length
    );

  for (
    let index = 0;
    index <
    binary.length;
    index += 1
  ) {
    bytes[index] =
      binary.charCodeAt(
        index
      );
  }

  return bytes;
}

// ============================================================
// PULIZIA TESTO PER HELVETICA PDF
//
// I manifest possono contenere caratteri Unicode
// non supportati da StandardFonts.Helvetica.
// Evitiamo che una singola descrizione faccia fallire
// l'intero PDF da centinaia di pagine.
// ============================================================

function cleanPdfText(
  value: string
) {
  return String(
    value || ""
  )
    .normalize("NFKD")
    .replace(
      /[\u0300-\u036f]/g,
      ""
    )
    .replace(
      /[\u2018\u2019]/g,
      "'"
    )
    .replace(
      /[\u201C\u201D]/g,
      '"'
    )
    .replace(
      /[\u2013\u2014]/g,
      "-"
    )
    .replace(
      /\u2026/g,
      "..."
    )
    .replace(
      /[^\x20-\x7E\u00A0-\u00FF\u20AC]/g,
      ""
    )
    .replace(
      /\s+/g,
      " "
    )
    .trim();
}

// ============================================================
// LASCIA RESPIRARE IL BROWSER
// ============================================================

function yieldToBrowser() {
  return new Promise<void>(
    (resolve) => {
      setTimeout(
        resolve,
        0
      );
    }
  );
}
