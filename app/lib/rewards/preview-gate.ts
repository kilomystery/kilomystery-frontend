import { isSandbox, sandboxMeta } from "./environment";
import { NextResponse } from "next/server";

const protocols = new Set(["/api/rewards/webhook", "/api/rewards/cron", "/api/rewards/health"]);

export async function protectRewardsPreview(request: Request, pathname: string) {
  const deploymentHost = new URL(request.url).hostname;
  const preview = process.env.VERCEL_ENV === "preview" ||
    (process.env.VERCEL_ENV !== "production" && deploymentHost.endsWith(".vercel.app"));
  if (!preview || protocols.has(pathname)) return null;
  if (pathname.startsWith("/api/") && !pathname.startsWith("/api/rewards/") && pathname !== "/api/showroom/catalog" &&
      !(isSandbox() && pathname === "/api/checkout/create") &&
      !(sandboxMeta() && ["/api/order-by-sid","/api/shopify/webhooks/order-paid"].includes(pathname))) {
    return new NextResponse(null, {status:404,headers:{"Cache-Control":"no-store"}});
  }
  if (sandboxMeta() && pathname === "/api/shopify/webhooks/order-paid") return null;
  const secret = process.env.REWARDS_PREVIEW_ACCESS_SECRET;
  const headers = { "Cache-Control":"private, no-store", "X-Robots-Tag":"noindex, nofollow" };
  if (!secret || !/^[a-f0-9]{64}$/i.test(secret)) return new NextResponse("Preview in configurazione.", { status:503, headers });
  const token = request.headers.get("authorization") ?? "";
  if (token.length < 260) {
    const encoder = new TextEncoder();
    const digests = await Promise.all([token, `Basic ${btoa(`rewards:${secret}`)}`].map(value => crypto.subtle.digest("SHA-256",encoder.encode(value))));
    const left = new Uint8Array(digests[0]), right = new Uint8Array(digests[1]);
    let difference = 0;
    for (let i = 0; i < left.length; i++) difference |= left[i] ^ right[i];
    if (difference === 0) return null;
  }
  return new NextResponse("Accesso alla preview riservato.", {
    status:401, headers:{...headers,"WWW-Authenticate":'Basic realm="KiloMystery Rewards Preview", charset="UTF-8"'},
  });
}
