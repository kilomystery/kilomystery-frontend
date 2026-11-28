import { z } from "zod";
import { isLoopback, requireRewardsAdmin, validAdminOrigin } from "@/app/lib/rewards/admin-session";
import { noStore } from "@/app/lib/rewards/db";
import { sampleEmail } from "@/app/lib/rewards/email-demo";
import { isDemo, localDemo } from "@/app/lib/rewards/environment";
import { emailTestAllowed, refreshTestEmail, sendTestEmail, testEmailOverview, testEmailSample } from "@/app/lib/rewards/test-email";

export const dynamic = "force-dynamic";
const command = z.object({ action: z.enum(["send", "check"]), id: z.string().uuid() });
const fail = (error: string, status: number) => Response.json({ error }, { status, headers: noStore });

export async function GET(request: Request) {
  const sample = new URL(request.url).searchParams.has("sample");
  const host = request.headers.get("host") ?? "";
  const localSample = sample && localDemo() && isDemo() && isLoopback(host);
  if (!emailTestAllowed() && !localSample) return new Response(null, { status: 404, headers: noStore });
  const denied = await requireRewardsAdmin();
  if (denied) return denied;
  try {
    if (sample) {
      const html = localSample ? sampleEmail(`http://${host}`) : testEmailSample();
      return html ? new Response(html, { headers: { ...noStore, "Content-Type": "text/html; charset=utf-8",
        "Content-Security-Policy": "default-src 'none'; img-src https:; style-src 'unsafe-inline'" } })
        : fail("Origine Preview non disponibile.", 409);
    }
    return Response.json(await testEmailOverview(), { headers: noStore });
  }
  catch { return fail("Registro invii temporaneamente non disponibile.", 503); }
}

export async function POST(request: Request) {
  if (!emailTestAllowed()) return new Response(null, { status: 404, headers: noStore });
  if (!validAdminOrigin(request)) return fail("Origine richiesta non consentita.", 403);
  const denied = await requireRewardsAdmin();
  if (denied) return denied;
  try {
    if (!request.headers.get("content-type")?.startsWith("application/json")) return fail("Richiesta non valida.", 400);
    const body = await request.text();
    if (body.length > 1024) return fail("Richiesta non valida.", 413);
    const parsed = command.safeParse(JSON.parse(body));
    if (!parsed.success) return fail("Richiesta non valida.", 400);
    const { id, action } = parsed.data;
    const result = action === "send" ? await sendTestEmail(id) : await refreshTestEmail(id);
    return Response.json({ ...await testEmailOverview(), error: result.error }, { status: result.status, headers: noStore });
  } catch (error) {
    return error instanceof SyntaxError ? fail("Richiesta non valida.", 400) : fail("Servizio email temporaneamente non disponibile.", 503);
  }
}
