import { STOCKLEAR_INITIAL_PRICE_PERCENTAGE, stocklearInfo, type StocklearUnit } from "@/app/lib/poporama-stocklear";
import { titleInfo } from "@/app/lib/poporama-titles";
import { importContext } from "@/app/lib/poporama-import-context";
import { moneyOrNull, resolvePrice, pricingInfo, type PriceRule } from "@/app/lib/poporama-pricing";
import { parseTestPercentage } from "@/app/lib/poporama-test-pricing";
import { extractPPNumber, formatPPCode } from "@/app/lib/poporama-pp";
import { lockPPSequence, nextPPNumber, rememberPPNumber, reservePPRange, readPPReservation } from "@/app/lib/poporama-pp-sequence";
import { requirePoporamaSession } from "@/app/lib/poporama-auth";
import {
  NextRequest,
  NextResponse,
} from "next/server";

export const dynamic = "force-dynamic";

const SHOPIFY_API_VERSION = "2026-07";
const CURRENCY = "EUR";

type ArticoloBody = {
  action?: "reservePP";
  count?: number;
  ppReservation?: string;
  lottoId?: string;
  lottoHandle?: string;

  codicePP?: string;
  nomeProdotto?: string;

  asin?: string;
  ean?: string;
  upc?: string;
  fnsku?: string;
  lpn?: string;

  palletId?: string;
  condizioneOriginale?: string;

  categoria?: string;
  sottocategoria?: string;

  retail?: number | string;
  costoManifest?: number | string | null;

  grado?: string;
  percentualePrezzo?: number | string;
  prezzoPoporama?: number | string;
  prezzoManuale?: number | string | null;

  numeroSeriale?: string;
  stocklear?: StocklearUnit;
};

type ShopifyField = {
  key: string;
  value: string | null;
};

type ShopifyMetaobject = {
  id: string;
  handle: string;
  type: string;
  displayName?: string | null;
  createdAt?: string;
  updatedAt?: string;
  fields: ShopifyField[];
};

type ShopifyMetaobjectEdge = {
  cursor: string;
  node: ShopifyMetaobject;
};

// ============================================================
// AUTENTICAZIONE SHOPIFY
// ============================================================

async function getShopifyAccessToken() {
  const context = importContext();
  if (context) return context.accessToken;
  const shop = process.env.SHOPIFY_SHOP;
  const clientId =
    process.env.SHOPIFY_CLIENT_ID;
  const clientSecret =
    process.env.SHOPIFY_CLIENT_SECRET;

  if (
    !shop ||
    !clientId ||
    !clientSecret
  ) {
    throw new Error(
      "Configurazione Shopify mancante nelle variabili ambiente."
    );
  }

  const response = await fetch(
    `https://${shop}.myshopify.com/admin/oauth/access_token`,
    {
      method: "POST",
      headers: {
        "Content-Type":
          "application/json",
      },
      body: JSON.stringify({
        grant_type:
          "client_credentials",
        client_id: clientId,
        client_secret: clientSecret,
      }),
      cache: "no-store",
      signal: importContext()?.signal,
    }
  );

  const data =
    await response.json();

  if (
    !response.ok ||
    !data.access_token
  ) {
    console.error(
      "Errore autenticazione Shopify:",
      data
    );

    throw new Error(
      "Impossibile autenticarsi con Shopify."
    );
  }

  return data.access_token as string;
}

// ============================================================
// CHIAMATA GRAPHQL SHOPIFY
// ============================================================

async function shopifyGraphQL(
  accessToken: string,
  query: string,
  variables: Record<string, unknown> = {}
) {
  const shop =
    process.env.SHOPIFY_SHOP;

  if (!shop) {
    throw new Error(
      "SHOPIFY_SHOP non configurato."
    );
  }

  const response = await fetch(
    `https://${shop}.myshopify.com/admin/api/${SHOPIFY_API_VERSION}/graphql.json`,
    {
      method: "POST",
      headers: {
        "Content-Type":
          "application/json",
        "X-Shopify-Access-Token":
          accessToken,
      },
      body: JSON.stringify({
        query,
        variables,
      }),
      cache: "no-store",
      signal: importContext()?.signal,
    }
  );

  const data =
    await response.json();

  if (!response.ok) {
    console.error(
      "Errore HTTP Shopify:",
      data
    );

    throw new Error(
      "Errore comunicazione con Shopify."
    );
  }

  if (data.errors?.length) {
    console.error(
      "Errori GraphQL Shopify:",
      data.errors
    );

    throw new Error(
      data.errors
        .map(
          (item: {
            message?: string;
          }) =>
            item.message ||
            "Errore GraphQL"
        )
        .join(" | ")
    );
  }

  return data;
}

// ============================================================
// GET
//
// /api/poporama/articoli
//
// restituisce:
// - totale articoli
// - ultimo PP
// - prossimo PP
//
// Esempio:
//
// /api/poporama/articoli?from=2&to=600
//
// verifica l'intervallo.
//
// Con:
//
// /api/poporama/articoli?from=2&to=600&details=1
//
// restituisce anche tutti i dati degli articoli.
// ============================================================

export async function GET(
  request: NextRequest
) {
  const unauthorized = await requirePoporamaSession();
  if (unauthorized) return unauthorized;
  try {
    const accessToken =
      await getShopifyAccessToken();

    const url =
      new URL(request.url);

    const fromParam =
      url.searchParams.get("from");

    const toParam =
      url.searchParams.get("to");

    const details =
      url.searchParams.get(
        "details"
      ) === "1";

    const from =
      fromParam !== null
        ? parsePositiveInteger(
            fromParam,
            "from"
          )
        : null;

    const to =
      toParam !== null
        ? parsePositiveInteger(
            toParam,
            "to"
          )
        : null;

    if (
      from !== null &&
      to !== null &&
      from > to
    ) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Intervallo non valido: from è maggiore di to.",
        },
        { status: 400 }
      );
    }

    const articoli =
      await getAllArticoli(
        accessToken
      );

    const requestedLotto = url.searchParams.get("lottoHandle");
    if (requestedLotto && from !== null && to !== null) {
      const lottoId = await findLottoIdByHandle(accessToken, requestedLotto);
      if (!lottoId) return NextResponse.json({ ok: false, error: "Lotto non trovato." }, { status: 404 });
      const conflict = articoli.find((item) => {
        const number = extractPPNumber(getFieldValue(item, "codice_pp"));
        return number !== null && number >= from && number <= to && getFieldValue(item, "lotto") !== lottoId;
      });
      if (conflict) return NextResponse.json({ ok: false,
        error: `${getFieldValue(conflict, "codice_pp")}: codice già assegnato a un altro lotto. Nessun articolo verrà sovrascritto.`,
      }, { status: 409 });
    }

    // --------------------------------------------------------
    // NUMERI PP REALI
    //
    // Consideriamo soltanto codici nel formato:
    //
    // PP-000001
    // PP-000002
    // ...
    //
    // Quindi PP-TEST-000001 non entra nella sequenza.
    // --------------------------------------------------------

    const numeriPP =
      articoli
        .map((articolo) => {
          const codice =
            getFieldValue(
              articolo,
              "codice_pp"
            );

          return extractPPNumber(
            codice
          );
        })
        .filter(
          (
            value
          ): value is number =>
            value !== null
        )
        .sort(
          (a, b) => a - b
        );

    const ultimoNumeroPP =
      numeriPP.length > 0
        ? numeriPP[
            numeriPP.length - 1
          ]
        : 0;

    const prossimoNumeroPP =
      nextPPNumber(articoli.map((item) => getFieldValue(item, "codice_pp")));

    const prossimoCodicePP =
      formatPPCode(
        prossimoNumeroPP
      );

    // --------------------------------------------------------
    // NESSUN INTERVALLO RICHIESTO
    // --------------------------------------------------------

    if (
      from === null ||
      to === null
    ) {
      return NextResponse.json({
        ok: true,
        totaleArticoli:
          articoli.length,
        ultimoNumeroPP,
        prossimoNumeroPP,
        prossimoCodicePP,
        intervallo: null,
        ...(details ? { articoli: articoli.map(normalizeArticolo) } : {}),
      });
    }

    // --------------------------------------------------------
    // CONTROLLO INTERVALLO
    // --------------------------------------------------------

    const numeriSet =
      new Set(numeriPP);

    const codiciEsistenti: string[] =
      [];

    const codiciMancanti: string[] =
      [];

    for (
      let numero = from;
      numero <= to;
      numero += 1
    ) {
      const codice =
        formatPPCode(numero);

      if (
        numeriSet.has(numero)
      ) {
        codiciEsistenti.push(
          codice
        );
      } else {
        codiciMancanti.push(
          codice
        );
      }
    }

    // --------------------------------------------------------
    // SENZA DETTAGLI
    // --------------------------------------------------------

    if (!details) {
      return NextResponse.json({
        ok: true,

        totaleArticoli:
          articoli.length,

        ultimoNumeroPP,
        prossimoNumeroPP,
        prossimoCodicePP,

        intervallo: {
          from,
          to,

          totaleEsistenti:
            codiciEsistenti.length,

          codiciEsistenti,

          totaleMancanti:
            codiciMancanti.length,

          codiciMancanti,
        },
      });
    }

    // --------------------------------------------------------
    // CON DETTAGLI PER ETICHETTE
    // --------------------------------------------------------

    const articoliIntervallo =
      articoli
        .map((articolo) =>
          normalizeArticolo(
            articolo
          )
        )
        .filter((articolo) => {
          const numero =
            extractPPNumber(
              articolo.codicePP
            );

          return (
            numero !== null &&
            numero >= from &&
            numero <= to
          );
        })
        .sort((a, b) => {
          const numeroA =
            extractPPNumber(
              a.codicePP
            ) || 0;

          const numeroB =
            extractPPNumber(
              b.codicePP
            ) || 0;

          return (
            numeroA -
            numeroB
          );
        });

    return NextResponse.json({
      ok: true,

      totaleArticoli:
        articoli.length,

      ultimoNumeroPP,
      prossimoNumeroPP,
      prossimoCodicePP,

      intervallo: {
        from,
        to,

        totaleEsistenti:
          codiciEsistenti.length,

        codiciEsistenti,

        totaleMancanti:
          codiciMancanti.length,

        codiciMancanti,
      },

      totaleDettagli:
        articoliIntervallo.length,

      articoli:
        articoliIntervallo,
    });
  } catch (error) {
    console.error(
      "Errore GET POPORAMA articoli:",
      error
    );

    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "Errore sconosciuto.",
      },
      { status: 500 }
    );
  }
}

// ============================================================
// POST
//
// CREA UN ARTICOLO POPORAMA
// ============================================================

export async function POST(
  request: NextRequest
) {
  const unauthorized = importContext() ? null : await requirePoporamaSession();
  if (unauthorized) return unauthorized;
  const release = await lockPPSequence();
  try {
    const body = await request.json().catch(() => null) as ArticoloBody | null;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ ok: false, error: "Richiesta JSON non valida." }, { status: 400 });
    }
    if (body.action === "reservePP") {
      if (!Number.isSafeInteger(body.count) || !body.count || body.count < 1) {
        return NextResponse.json({ ok: false, error: "Numero articoli non valido." }, { status: 400 });
      }
      const token = await getShopifyAccessToken();
      const lottoId = body.lottoId?.trim() || (body.lottoHandle ? await findLottoIdByHandle(token, body.lottoHandle.trim()) : "");
      if (!lottoId) return NextResponse.json({ ok: false, error: "Lotto non trovato." }, { status: 400 });
      const all = await getAllArticoli(token);
      const codes = all.map((item) => getFieldValue(item, "codice_pp"));
      const range = reservePPRange(codes, body.count, lottoId);
      // Verifica anche handle occupati da vecchi record con codice_pp anomalo.
      const conflict = all.some((item) => {
        const number = extractPPNumber(item.handle);
        return number !== null && number >= range.from && number <= range.to;
      });
      if (conflict) return NextResponse.json({ ok: false, error: "Range PP occupato da un handle esistente. Prepara un nuovo intervallo." }, { status: 409 });
      return NextResponse.json({ ok: true, ...range }, { headers: { "Cache-Control": "no-store" } });
    }
    if (body.action !== undefined) return NextResponse.json({ ok: false, error: "Azione non valida." }, { status: 400 });

    let codicePP = body.codicePP?.trim().toUpperCase() || "";

    const nomeProdotto =
      body.nomeProdotto?.trim() ||
      "";

    if (codicePP && (extractPPNumber(codicePP) === null || formatPPCode(extractPPNumber(codicePP)!) !== codicePP)) {
      return NextResponse.json({ ok: false, error: "Codice PP non valido: usa almeno 6 cifre." }, { status: 400 });
    }

    const grado =
      (
        body.grado?.trim() ||
        "N"
      ).toUpperCase();

    if (
      ![
        "A",
        "B",
        "C",
        "NEW",
        "N",
      ].includes(grado)
    ) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Grado POPORAMA non valido.",
        },
        { status: 400 }
      );
    }

    const retail =
      parseMoney(
        body.retail
      );

    const costoManifest = moneyOrNull(body.costoManifest);
    const explicitPercentage = body.percentualePrezzo === undefined ? undefined : parseTestPercentage(body.percentualePrezzo);
    if (explicitPercentage === null) return NextResponse.json({ ok: false, error: "Percentuale non valida." }, { status: 400 });
    const stocklear = importContext() ? body.stocklear : undefined;
    const stocklearInitialPrice = !!stocklear && grado === "N";
    let percentualePrezzo = stocklearInitialPrice ? STOCKLEAR_INITIAL_PRICE_PERCENTAGE : explicitPercentage ?? 0;
    const manualInput = body.prezzoManuale ?? body.prezzoPoporama;
    const manual = moneyOrNull(manualInput);
    if (manualInput != null && manualInput !== "" && manual === null) return NextResponse.json({ ok: false, error: "Prezzo manuale non valido." }, { status: 400 });
    let prezzoPoporama = 0;
    const accessToken =
      await getShopifyAccessToken();

    // --------------------------------------------------------
    // LOTTO
    // --------------------------------------------------------

    let lottoId =
      body.lottoId?.trim() ||
      "";

    const lottoHandle =
      body.lottoHandle?.trim() ||
      "";

    if (
      !lottoId &&
      lottoHandle
    ) {
      lottoId =
        await findLottoIdByHandle(
          accessToken,
          lottoHandle
        );
    }

    if (!lottoId) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Lotto POPORAMA non trovato.",
        },
        { status: 400 }
      );
    }

    const all = importContext()?.articles ?? await getAllArticoli(accessToken);
    const existingCodes = all.map((item) => getFieldValue(item, "codice_pp"));
    if (!stocklearInitialPrice && grado === "N" && body.percentualePrezzo === undefined) {
      const result = await shopifyGraphQL(accessToken, `query ImportListino($id: ID!) { metaobject(id: $id) { fields { key value } } }`, { id: lottoId });
      const configured = result.data?.metaobject?.fields?.find((f: ShopifyField) => f.key === "percentuale_grado_n")?.value;
      const configuredPercentage = configured === undefined || configured === null || configured === "" ? 50 : parseTestPercentage(configured);
      if (configuredPercentage === null) return NextResponse.json({ ok: false, error: "Percentuale N del lotto non valida." }, { status: 400 });
      percentualePrezzo = configuredPercentage;
    }
    const priceRule: PriceRule | null = stocklearInitialPrice ? { base: "RETAIL", percentage: percentualePrezzo }
      : explicitPercentage === undefined ? null : { base: grado === "N" ? "COGS" : "RETAIL", percentage: percentualePrezzo };
    const resolved = resolvePrice({ manual, rule: priceRule, grade: grado, percentage: percentualePrezzo,
      retail: stocklearInitialPrice && retail === 0 ? null : retail, cogs: costoManifest });
    prezzoPoporama = resolved.price ?? 0;

    const reservation = body.ppReservation === undefined ? null : readPPReservation(body.ppReservation, lottoId);
    if (body.ppReservation !== undefined && !reservation) {
      return NextResponse.json({ ok: false, error: "Piano PP non valido. Verifica e prepara nuovamente l'importazione." }, { status: 409 });
    }
    if (reservation) {
      const number = extractPPNumber(codicePP);
      if (number === null || number < reservation.from || number > reservation.to) {
        return NextResponse.json({ ok: false, error: "Il PP non appartiene al range assegnato al lotto." }, { status: 400 });
      }
      rememberPPNumber(reservation.to);
    }
    if (!codicePP) codicePP = formatPPCode(nextPPNumber(existingCodes));
    const articoloHandle = createHandleFromPP(codicePP);
    const articoloEsistente = all.find((item) => item.handle.toLowerCase() === articoloHandle ||
      extractPPNumber(getFieldValue(item, "codice_pp")) === extractPPNumber(codicePP));
    if (articoloEsistente) {
      return NextResponse.json({ ok: false, duplicate: true,
        matchesImportRow: matchesImportRow(articoloEsistente, body, lottoId),
        error: `Il codice ${codicePP} esiste già in Shopify. Nessuna modifica effettuata.`,
        articolo: articoloEsistente,
      }, { status: 409 });
    }
    const ppNumber = extractPPNumber(codicePP)!;
    if (!reservation && ppNumber !== nextPPNumber(existingCodes)) {
      return NextResponse.json({ ok: false, error: `Numerazione PP cambiata. Il prossimo codice è ${formatPPCode(nextPPNumber(existingCodes))}. Prepara un nuovo intervallo.` }, { status: 409 });
    }
    rememberPPNumber(ppNumber);

    // --------------------------------------------------------
    // MUTATION
    // --------------------------------------------------------

    const mutation = `
      mutation CreatePoporamaArticolo(
        $metaobject: MetaobjectCreateInput!
      ) {
        metaobjectCreate(
          metaobject: $metaobject
        ) {
          metaobject {
            id
            handle
            type
            displayName
            createdAt
            updatedAt

            fields {
              key
              value
            }
          }

          userErrors {
            field
            message
            code
          }
        }
      }
    `;

    const fields = [
      {
        key: "codice_pp",
        value: codicePP,
      },

      {
        key: "lotto",
        value: lottoId,
      },

      {
        key: "nome_prodotto",
        value:
          nomeProdotto,
      },

      {
        key: "asin",
        value:
          body.asin?.trim() ||
          "",
      },

      {
        key: "ean",
        value:
          body.ean?.trim() ||
          "",
      },

      {
        key: "pallet_id",
        value:
          body.palletId?.trim() ||
          "",
      },

      {
        key:
          "condizione_originale",
        value:
          body.condizioneOriginale?.trim() ||
          "",
      },

      {
        key: "upc",
        value:
          body.upc?.trim() ||
          "",
      },

      {
        key: "fnsku",
        value:
          body.fnsku?.trim() ||
          "",
      },

      {
        key: "lpn",
        value:
          body.lpn?.trim() ||
          "",
      },

      {
        key: "categoria",
        value:
          body.categoria?.trim() ||
          "",
      },

      {
        key: "sottocategoria",
        value:
          body.sottocategoria?.trim() ||
          "",
      },

      {
        key: "retail",
        value:
          moneyValueForShopify(
            retail
          ),
      },

      {
        key: "costo_manifest",
        value:
          costoManifest === null ? "" : moneyValueForShopify(costoManifest),
      },

      {
        key: "grado",
        value: grado,
      },

      {
        key:
          "percentuale_prezzo",
        value: String(
          percentualePrezzo
        ),
      },

      {
        key:
          "prezzo_poporama",
        value:
          moneyValueForShopify(
            prezzoPoporama
          ),
      },

      { key: "risultati_test", value: JSON.stringify({ ...(stocklear ? { _poporamaStocklear: stocklear } : {}), _poporamaPricing: { version: 1, manual, rule: priceRule, valid: resolved.valid }, ...(importContext()?.titles.get(nomeProdotto) ? { _poporamaTitle: importContext()!.titles.get(nomeProdotto) } : {}) }) },

      {
        key:
          "numero_seriale",
        value:
          body.numeroSeriale?.trim() ||
          "",
      },

      {
        key:
          "stato_vendita",
        value: "DISPONIBILE",
      },
    ];

    const data =
      await shopifyGraphQL(
        accessToken,
        mutation,
        {
          metaobject: {
            type:
              "poporama_articolo",

            handle:
              articoloHandle,

            fields: fields.filter(field => !(field.key === "costo_manifest" && !field.value) && !(field.key === "prezzo_poporama" && !resolved.valid)),
          },
        }
      );

    const result =
      data.data
        ?.metaobjectCreate;

    if (
      result?.userErrors
        ?.length
    ) {
      console.error(
        "Errore creazione articolo:",
        result.userErrors
      );

      return NextResponse.json(
        {
          ok: false,
          error:
            "Shopify non ha creato l'articolo.",
          details:
            result.userErrors,
        },
        { status: 400 }
      );
    }

    if (
      !result?.metaobject
    ) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Shopify non ha restituito l'articolo creato.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,

      message:
        "Articolo POPORAMA creato correttamente.",

      articolo:
        result.metaobject,

      riepilogo: {
        codicePP,
        lottoId,
        lottoHandle,
        nomeProdotto,
        grado,
        retail,
        percentualePrezzo,
        prezzoPoporama,
      },
    });
  } catch (error) {
    console.error(
      "Errore POST POPORAMA articoli:",
      error
    );

    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "Errore sconosciuto.",
      },
      { status: 500 }
    );
  } finally {
    release();
  }
}

// ============================================================
// RECUPERA TUTTI GLI ARTICOLI SHOPIFY
//
// Usa paginazione GraphQL.
// Quindi non siamo limitati ai primi 250 articoli.
// ============================================================

async function getAllArticoli(
  accessToken: string
) {
  const articoli: ShopifyMetaobject[] =
    [];

  const cursors = new Set<string>();
  let hasNextPage = true;

  let after:
    | string
    | null = null;

  const query = `
    query GetPoporamaArticoli(
      $first: Int!
      $after: String
    ) {
      metaobjects(
        type: "poporama_articolo"
        first: $first
        after: $after
      ) {
        edges {
          cursor

          node {
            id
            handle
            type
            displayName
            createdAt
            updatedAt

            fields {
              key
              value
            }
          }
        }

        pageInfo {
          hasNextPage
          endCursor
        }
      }
    }
  `;

  while (hasNextPage) {
    const data =
      await shopifyGraphQL(
        accessToken,
        query,
        {
          first: 250,
          after,
        }
      );

    const connection =
      data.data?.metaobjects;

    if (!Array.isArray(connection?.edges) || typeof connection?.pageInfo?.hasNextPage !== "boolean") {
      throw new Error("Lettura globale PP incompleta: nessun codice assegnato.");
    }
    const edges:
      ShopifyMetaobjectEdge[] =
        connection?.edges ||
        [];

    for (
      const edge of edges
    ) {
      if (!edge.node?.id || !Array.isArray(edge.node.fields)) throw new Error("Articolo Shopify incompleto.");
      articoli.push(edge.node);
    }

    hasNextPage =
      Boolean(
        connection?.pageInfo
          ?.hasNextPage
      );

    after =
      connection?.pageInfo
        ?.endCursor ||
      null;

    if (
      hasNextPage &&
      (!after || cursors.has(after))
    ) {
      throw new Error(
        "Paginazione Shopify non valida."
      );
    }
    if (after) cursors.add(after);
  }

  return [...new Map(articoli.map((item) => [item.id, item])).values()];
}

// ============================================================
// TROVA LOTTO DA HANDLE
// ============================================================

async function findLottoIdByHandle(
  accessToken: string,
  handle: string
) {
  const query = `
    query GetPoporamaLotti(
      $first: Int!
      $after: String
    ) {
      metaobjects(
        type: "poporama_lotto"
        first: $first
        after: $after
      ) {
        edges {
          cursor

          node {
            id
            handle
            type
          }
        }

        pageInfo {
          hasNextPage
          endCursor
        }
      }
    }
  `;

  let hasNextPage = true;

  let after:
    | string
    | null = null;

  while (hasNextPage) {
    const data =
      await shopifyGraphQL(
        accessToken,
        query,
        {
          first: 250,
          after,
        }
      );

    const connection =
      data.data?.metaobjects;

    const edges =
      connection?.edges ||
      [];

    for (
      const edge of edges
    ) {
      if (
        edge.node?.handle ===
        handle
      ) {
        return edge.node.id as string;
      }
    }

    hasNextPage =
      Boolean(
        connection?.pageInfo
          ?.hasNextPage
      );

    after =
      connection?.pageInfo
        ?.endCursor ||
      null;

    if (
      hasNextPage &&
      !after
    ) {
      break;
    }
  }

  return "";
}

// ============================================================
// TROVA ARTICOLO DA HANDLE
// ============================================================

// ============================================================
// NORMALIZZA ARTICOLO
//
// Questa è la struttura che useremo per le etichette.
// ============================================================

function normalizeArticolo(
  articolo: ShopifyMetaobject
) {
  return {
    ...pricingInfo(articolo.fields),
    lottoId: getFieldValue(articolo, "lotto"),
    id:
      articolo.id,

    handle:
      articolo.handle,

    codicePP:
      getFieldValue(
        articolo,
        "codice_pp"
      ),

    ...titleInfo(articolo.fields),
    stocklear: stocklearInfo(articolo.fields),

    asin:
      getFieldValue(
        articolo,
        "asin"
      ),

    ean:
      getFieldValue(
        articolo,
        "ean"
      ),

    upc:
      getFieldValue(
        articolo,
        "upc"
      ),

    fnsku:
      getFieldValue(
        articolo,
        "fnsku"
      ),

    lpn:
      getFieldValue(
        articolo,
        "lpn"
      ),

    palletId:
      getFieldValue(
        articolo,
        "pallet_id"
      ),

    condizioneOriginale:
      getFieldValue(
        articolo,
        "condizione_originale"
      ),

    categoria:
      getFieldValue(
        articolo,
        "categoria"
      ),

    sottocategoria:
      getFieldValue(
        articolo,
        "sottocategoria"
      ),

    retail:
      parseShopifyMoney(
        getFieldValue(
          articolo,
          "retail"
        )
      ),

    costoManifest:
      parseShopifyMoney(
        getFieldValue(
          articolo,
          "costo_manifest"
        )
      ),

    grado:
      getFieldValue(
        articolo,
        "grado"
      ) || "N",

    percentualePrezzo:
      parseShopifyDecimal(
        getFieldValue(
          articolo,
          "percentuale_prezzo"
        )
      ),

    prezzoPoporama:
      pricingInfo(articolo.fields).prezzoValido ? parseShopifyMoney(
        getFieldValue(
          articolo,
          "prezzo_poporama"
        )
      ) : 0,

    condizioneEstetica:
      getFieldValue(
        articolo,
        "condizione_estetica"
      ),

    accessoriMancanti:
      getFieldValue(
        articolo,
        "accessori_mancanti"
      ),

    difettiDichiarati:
      getFieldValue(
        articolo,
        "difetti_dichiarati"
      ),

    noteTest:
      getFieldValue(
        articolo,
        "note_test"
      ),

    risultatiTest:
      getFieldValue(
        articolo,
        "risultati_test"
      ),

    testatoDa:
      getFieldValue(
        articolo,
        "testato_da"
      ),

    dataTest:
      getFieldValue(
        articolo,
        "data_test"
      ),

    statoVendita:
      getFieldValue(
        articolo,
        "stato_vendita"
      ),

    prezzoVendita:
      parseShopifyMoney(
        getFieldValue(
          articolo,
          "prezzo_vendita"
        )
      ),

    dataVendita:
      getFieldValue(
        articolo,
        "data_vendita"
      ),

    numeroSeriale:
      getFieldValue(
        articolo,
        "numero_seriale"
      ),

    createdAt:
      articolo.createdAt ||
      "",

    updatedAt:
      articolo.updatedAt ||
      "",
  };
}

// ============================================================
// FIELD HELPER
// ============================================================

function getFieldValue(
  articolo: ShopifyMetaobject,
  key: string
) {
  const field =
    articolo.fields?.find(
      (item) =>
        item.key === key
    );

  return (
    field?.value || ""
  );
}

// ============================================================
// PP
// ============================================================

function createHandleFromPP(
  codicePP: string
) {
  return codicePP
    .trim()
    .toLowerCase()
    .replace(
      /[^a-z0-9-]/g,
      "-"
    )
    .replace(
      /-+/g,
      "-"
    )
    .replace(
      /^-|-$/g,
      ""
    );
}

// ============================================================
// MONEY
// ============================================================

function parseMoney(
  value:
    | number
    | string
    | undefined
) {
  if (
    value === undefined ||
    value === null ||
    value === ""
  ) {
    return 0;
  }

  const normalized =
    typeof value === "string"
      ? value
          .trim()
          .replace(",", ".")
      : value;

  const number =
    Number(normalized);

  if (
    !Number.isFinite(
      number
    ) ||
    number < 0
  ) {
    throw new Error(
      "Importo non valido."
    );
  }

  return roundMoney(
    number
  );
}

function parseShopifyMoney(
  value: string
) {
  if (!value) {
    return 0;
  }

  try {
    const parsed =
      JSON.parse(value);

    const amount =
      Number(
        parsed?.amount
      );

    if (
      Number.isFinite(
        amount
      )
    ) {
      return roundMoney(
        amount
      );
    }
  } catch {
    const amount =
      Number(
        value.replace(
          ",",
          "."
        )
      );

    if (
      Number.isFinite(
        amount
      )
    ) {
      return roundMoney(
        amount
      );
    }
  }

  return 0;
}

function moneyValueForShopify(
  amount: number
) {
  return JSON.stringify({
    amount:
      amount.toFixed(2),
    currency_code:
      CURRENCY,
  });
}

function roundMoney(
  value: number
) {
  return (
    Math.round(
      (
        value +
        Number.EPSILON
      ) * 100
    ) / 100
  );
}

// ============================================================
// PERCENTUALI
// ============================================================

function parseShopifyDecimal(
  value: string
) {
  if (!value) {
    return 0;
  }

  const number =
    Number(
      value.replace(
        ",",
        "."
      )
    );

  if (
    !Number.isFinite(
      number
    )
  ) {
    return 0;
  }

  return number;
}

// ============================================================
// INTEGER QUERY PARAM
// ============================================================

function parsePositiveInteger(
  value: string,
  name: string
) {
  const number =
    Number(value);

  if (
    !Number.isInteger(
      number
    ) ||
    number < 1
  ) {
    throw new Error(
      `Parametro ${name} non valido.`
    );
  }

  return number;
}
function matchesImportRow(article: ShopifyMetaobject, body: ArticoloBody, lottoId: string) {
  if (getFieldValue(article, "lotto") !== lottoId) return false;
  if (body.stocklear) {
    const stored = stocklearInfo(article.fields);
    if (!stored || Object.entries(body.stocklear).some(([key, value]) => JSON.stringify(stored[key as keyof StocklearUnit]) !== JSON.stringify(value))) return false;
  }
  const pairs = [
    ["nome_prodotto", body.nomeProdotto], ["asin", body.asin], ["ean", body.ean],
    ["upc", body.upc], ["fnsku", body.fnsku], ["lpn", body.lpn], ["pallet_id", body.palletId],
    ["condizione_originale", body.condizioneOriginale], ["categoria", body.categoria], ["sottocategoria", body.sottocategoria],
  ];
  return pairs.every(([key, value]) => getFieldValue(article, key!).trim() === (value?.trim() || "")) &&
    parseShopifyMoney(getFieldValue(article, "retail")) === parseMoney(body.retail) &&
    moneyOrNull(getFieldValue(article, "costo_manifest")) === moneyOrNull(body.costoManifest);
}
