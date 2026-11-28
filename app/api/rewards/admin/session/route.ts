import { NextRequest, NextResponse } from "next/server";
import { adminCookie, adminTtlSeconds, authenticateAdmin, isLoopback, revokeAdmin } from "@/app/lib/rewards/admin-session";
import { flag, noStore } from "@/app/lib/rewards/db";

export const dynamic = "force-dynamic";

function isSameOrigin(request: NextRequest) {
  const host = request.headers.get("host") ?? "";
  const origin = request.headers.get("origin");
  if (request.headers.get("sec-fetch-site") === "cross-site") return false;
  return origin === `https://${host}` || (isLoopback(host) && origin === `http://${host}`);
}

function options(request: NextRequest, maxAge: number) {
  return { httpOnly: true, secure: !isLoopback(request.headers.get("host") ?? ""),
    sameSite: "strict" as const, maxAge, path: "/" };
}

export async function POST(request: NextRequest) {
  if (!flag("ADMIN")) return new Response(null, { status: 404, headers: noStore });
  if (!isSameOrigin(request)) return new Response(null, { status: 403, headers: noStore });
  if (!request.headers.get("content-type")?.startsWith("application/json") ||
      Number(request.headers.get("content-length")) > 2048) return new Response(null, { status: 400, headers: noStore });
  try {
    const input = await request.json();
    const ip = request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const result = await authenticateAdmin(typeof input?.password === "string" ? input.password : "",
      request.headers.get("host") ?? "", ip);
    if (result.status !== 200) {
      const error = result.status === 429 ? "Troppi tentativi. Riprova tra 15 minuti." :
        result.status === 503 ? "Accesso temporaneamente non disponibile." : "Credenziale non valida.";
      return Response.json({ error }, { status: result.status, headers: { ...noStore, ...(result.status === 429 ? { "Retry-After": "900" } : {}) } });
    }
    await revokeAdmin(request.cookies.get(adminCookie)?.value);
    const response = NextResponse.json({ ok: true }, { headers: noStore });
    response.cookies.set(adminCookie, result.token, options(request, adminTtlSeconds));
    return response;
  } catch {
    return Response.json({ error: "Accesso temporaneamente non disponibile." }, { status: 503, headers: noStore });
  }
}

export async function DELETE(request: NextRequest) {
  if (!flag("ADMIN")) return new Response(null, { status: 404, headers: noStore });
  if (!isSameOrigin(request)) return new Response(null, { status: 403, headers: noStore });
  try {
    await revokeAdmin(request.cookies.get(adminCookie)?.value);
    const response = NextResponse.json({ ok: true }, { headers: noStore });
    response.cookies.set(adminCookie, "", options(request, 0));
    return response;
  } catch { return new Response(null, { status: 503, headers: noStore }); }
}
