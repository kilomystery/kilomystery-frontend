import { isSandbox, onlinePreview, sandboxMeta } from "@/app/lib/rewards/environment";
import { NextRequest, NextResponse } from "next/server";

const SHOPIFY_STORE_DOMAIN = process.env.SHOPIFY_STORE_DOMAIN;
const SHOPIFY_ADMIN_ACCESS_TOKEN = process.env.SHOPIFY_ADMIN_ACCESS_TOKEN;
const API_VERSION = process.env.SHOPIFY_API_VERSION || "2024-01";

export async function GET(req: NextRequest) {
  if (onlinePreview() && !sandboxMeta()) return new Response(null,{status:404});
  try {
    const sid = req.nextUrl.searchParams.get("sid");

    if (!sid || !/^(?:[a-f0-9-]{36}|km_[0-9]+_[a-z0-9]{1,8})$/.test(sid)) {
      return NextResponse.json({ ok: false, error: "Missing sid" }, { status: 400 });
    }

    const query = `
      query OrdersRecent {
        orders(first: 25, sortKey: CREATED_AT, reverse: true) {
          edges {
            node {
              id
              name
              note
              createdAt
              displayFinancialStatus
              cancelledAt
              test
              customAttributes { key value }
              totalPriceSet { shopMoney { amount currencyCode } }
              currentTotalPriceSet {
                shopMoney {
                  amount
                  currencyCode
                }
              }
              lineItems(first: 20) {
                edges {
                  node {
                    title
                    quantity
                  }
                }
              }
            }
          }
        }
      }
    `;

    const response = await fetch(
      `https://${SHOPIFY_STORE_DOMAIN}/admin/api/${API_VERSION}/graphql.json`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": SHOPIFY_ADMIN_ACCESS_TOKEN!,
        },
        body: JSON.stringify({ query }),
        cache: "no-store",
      }
    );

    const data = await response.json();

    if (data?.errors) {
      return NextResponse.json({
        ok: false,
        error: "Shopify GraphQL error",

      });
    }

    const edges = data?.data?.orders?.edges ?? [];

    let order = null;

    for (const edge of edges) {
      const n = edge?.node;
      if (!n) continue;
      const attribute = n.customAttributes?.find((value: { key: string }) => value.key === "sid")?.value;
      const fromNote = n.note?.match(/(?:^|\s)SID:([A-Za-z0-9_-]+)(?:\s|$)/)?.[1];
      if ((attribute || fromNote) === sid) {
        order = n;
        break;
      }
    }

    if (!order) {
      return NextResponse.json({ ok: true, found: false });
    }

    const amount = Number(order?.currentTotalPriceSet?.shopMoney?.amount || 0);
    const currency =
      order?.currentTotalPriceSet?.shopMoney?.currencyCode || "EUR";

    const items =
      order?.lineItems?.edges?.map((edge: any) => ({
        title: edge?.node?.title || "",
        quantity: Number(edge?.node?.quantity || 1),
      })) || [];

    const metaPurchase = process.env.META_PURCHASE_OWNER === "paired" &&
      req.cookies.get("km_cookie_consent")?.value === "accept" &&
      order.customAttributes?.some((value: { key: string; value: string }) => value.key === "kmMarketingConsent" && value.value === "granted") &&
      order.displayFinancialStatus === "PAID" && Boolean(order.test) === isSandbox() && !order.cancelledAt
      ? { eventId: sid, value:Number(order.totalPriceSet.shopMoney.amount), currency:order.totalPriceSet.shopMoney.currencyCode }
      : null;

    return NextResponse.json({
      ok: true,
      found: true,
      order: {
        id: order.id,
        name: order.name,
        metaPurchase,
        createdAt: order.createdAt,
        value: amount,
        currency,
        items,
      },
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (err: any) {
    return NextResponse.json(
      {
        ok: false,
        error: "Internal server error",

      },
      { status: 500 }
    );
  }
}