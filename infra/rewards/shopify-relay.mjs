const events = new Set(["orders/paid","orders/edited","orders/updated","orders/cancelled","refunds/create"]);
export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    const meta = env.ENABLE_META_TEST === "true" && path === "/api/shopify/webhooks/order-paid";
    if (request.method !== "POST" || (path !== "/api/rewards/webhook" && !meta)) return new Response(null,{status:404});
    const header = request.headers;
    if (!env.SHOPIFY_SIGNING_SECRET || !env.VERCEL_AUTOMATION_BYPASS_SECRET || !env.SHOPIFY_TEST_DOMAIN ||
      env.SHOPIFY_TEST_DOMAIN === "kilomystery.myshopify.com" || header.get("x-shopify-shop-domain") !== env.SHOPIFY_TEST_DOMAIN ||
      (!events.has(header.get("x-shopify-topic")) || (meta && header.get("x-shopify-topic") !== "orders/paid"))) return new Response(null,{status:401});
    if (Number(header.get("content-length")) > 4_000_000) return new Response(null,{status:413});
    const bytes = await request.arrayBuffer();
    if (bytes.byteLength > 4_000_000) return new Response(null,{status:413});
    let signature;
    try { signature = Uint8Array.from(atob(header.get("x-shopify-hmac-sha256") || ""), value => value.charCodeAt(0)); }
    catch { return new Response(null,{status:401}); }
    const key = await crypto.subtle.importKey("raw",new TextEncoder().encode(env.SHOPIFY_SIGNING_SECRET),{name:"HMAC",hash:"SHA-256"},false,["verify"]);
    if (!await crypto.subtle.verify("HMAC",key,signature,bytes)) return new Response(null,{status:401});
    try {
      const target = new URL(env.VERCEL_PREVIEW_ORIGIN);
      if (target.protocol !== "https:" || !target.hostname.endsWith(".vercel.app") || target.username || target.password ||
        target.pathname !== "/" || target.hash || target.search || target.port) return new Response(null,{status:503});
      const forwarded = new Headers({"Content-Type":"application/json","x-vercel-protection-bypass":env.VERCEL_AUTOMATION_BYPASS_SECRET});
      for (const name of ["x-shopify-shop-domain","x-shopify-topic","x-shopify-hmac-sha256","x-shopify-event-id",
        "x-shopify-webhook-id","x-shopify-triggered-at","x-km-rewards-probe"]) {
        const value = header.get(name);
        if (value) forwarded.set(name,value);
      }
      const response = await fetch(new URL(path,target),{
        method:"POST",headers:forwarded,body:bytes,redirect:"error",signal:AbortSignal.timeout(4000),
      });
      return new Response(null,{status:response.status === 204 ? 204 : response.ok ? 202 : 503});
    } catch { return new Response(null,{status:503}); }
  },
};
