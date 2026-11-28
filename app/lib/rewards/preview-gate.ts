import { sandboxRun, sandboxMeta } from "./environment";
import { NextResponse } from "next/server";

const protocols = new Set(["/api/rewards/webhook", "/api/rewards/cron", "/api/rewards/health"]);

export function restrictRewardsPreview(request: Request, pathname: string) {
  const deploymentHost = new URL(request.url).hostname;
  const preview = process.env.VERCEL_ENV === "preview" ||
    (process.env.VERCEL_ENV !== "production" && deploymentHost.endsWith(".vercel.app"));
  if (!preview) return null;
  // Vercel Authentication protects generated preview domains before middleware runs.
  // Keep production and custom domains out of this preview.
  if (process.env.VERCEL === "1" && !deploymentHost.endsWith(".vercel.app")) {
    return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  if (protocols.has(pathname)) return null;
  if (pathname.startsWith("/api/") && !pathname.startsWith("/api/rewards/") && pathname !== "/api/showroom/catalog" &&
      !(sandboxRun() && pathname === "/api/checkout/create") &&
      !(sandboxMeta() && ["/api/order-by-sid","/api/shopify/webhooks/order-paid"].includes(pathname))) {
    return new NextResponse(null, {status:404,headers:{"Cache-Control":"no-store"}});
  }
  return null;
}
