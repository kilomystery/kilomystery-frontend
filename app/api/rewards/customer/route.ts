import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { consumeLink, customerCookie, customerEnabled, customerTickets, startLogin } from "@/app/lib/rewards/customer";
import { database, flag, noStore } from "@/app/lib/rewards/db";
import { rewardsResendKey, sandboxRecipientAllowed } from "@/app/lib/rewards/environment";
import { digest } from "@/app/lib/rewards/crypto";

export const dynamic = "force-dynamic";
const token = z.string().regex(/^[A-Za-z0-9_-]{32}$/);
const cookieOptions = { path: "/api/rewards/customer", httpOnly: true, sameSite: "strict" as const, secure: process.env.NODE_ENV === "production" };
const unavailable = () => Response.json({ error: "Servizio temporaneamente non disponibile." }, { status: 503, headers: noStore });

export async function GET(req: NextRequest) {
  if (!customerEnabled()) return new Response(null, { status: 404, headers: noStore });
  const session = token.safeParse(req.cookies.get(customerCookie)?.value);
  if (!session.success) return new Response(null, { status: 401, headers: noStore });
  const after = req.nextUrl.searchParams.get("after") || "";
  if (after && !/^KM-[A-F0-9]{32}$/.test(after)) return new Response(null, { status: 400, headers: noStore });
  try {
    const data = await customerTickets(session.data, after);
    return data ? Response.json(data, { headers: noStore }) : new Response(null, { status: 401, headers: noStore });
  } catch { return unavailable(); }
}

export async function POST(req: NextRequest) {
  if (!customerEnabled()) return new Response(null, { status: 404, headers: noStore });
  const origin = req.headers.get("origin");
  if (req.headers.get("sec-fetch-site") === "cross-site" || !origin || !["http", "https"].some(scheme => origin === `${scheme}://${req.headers.get("host")}`)) {
    return new Response(null, { status: 403, headers: noStore });
  }
  try {
    const input = await req.json();
    if (input?.action === "request") {
      const email = z.string().trim().email().max(254).safeParse(input.email);
      if (!email.success) return new Response(null, { status: 400, headers: noStore });
      if (!flag("EMAIL") || !process.env.REWARDS_EMAIL_FROM || !rewardsResendKey()) return unavailable();
      const ip = req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() || "unknown";
      if (sandboxRecipientAllowed(email.data)) await startLogin(email.data, ip);
      return Response.json({ ok: true }, { status: 202, headers: noStore });
    }
    if (input?.action === "redeem") {
      const value = token.safeParse(input.token);
      const session = value.success ? await consumeLink(value.data) : null;
      if (!session) return Response.json({ error: "Link scaduto o già utilizzato." }, { status: 401, headers: noStore });
      const result = NextResponse.json({ ok: true }, { headers: noStore });
      result.cookies.set(customerCookie, session, { ...cookieOptions, maxAge: 86400 });
      return result;
    }
    if (input?.action === "logout") {
      const value = token.safeParse(req.cookies.get(customerCookie)?.value);
      if (value.success) await database().query("DELETE FROM rewards_customer_sessions WHERE token_hash=$1", [digest(value.data)]);
      const result = NextResponse.json({ ok: true }, { headers: noStore });
      result.cookies.set(customerCookie, "", { ...cookieOptions, maxAge: 0 });
      return result;
    }
    return new Response(null, { status: 400, headers: noStore });
  } catch { return unavailable(); }
}
