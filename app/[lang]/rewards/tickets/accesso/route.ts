import { randomBytes } from "node:crypto";
import { customerEnabled } from "@/app/lib/rewards/customer";
import { noStore } from "@/app/lib/rewards/db";
import { normalizeLang } from "@/i18n/lang";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ lang: string }> }) {
  if (!customerEnabled()) return new Response(null, { status: 404, headers: noStore });
  const nonce = randomBytes(18).toString("base64");
  const tickets = `/${normalizeLang((await params).lang)}/rewards/tickets`;
  return new Response(`<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Accedi ai tuoi ticket · KiloMystery Rewards</title>
    <style nonce="${nonce}">body{background:#190e26;color:#fff;font:1rem system-ui;padding:2rem;max-width:38rem;margin:auto}button{background:#cef85e;color:#152000;border:none;border-radius:.6rem;font:700 1rem system-ui;padding:.8rem 1rem}a{color:#d1fa8a}</style>
    <main><h1>Accedi ai tuoi ticket</h1><button id="open" hidden>Apri le mie partecipazioni</button><p id="status" role="status"></p>
    <a href="${tickets}">Richiedi un nuovo link</a></main>
    <script nonce="${nonce}">
    const token = window.location.hash.slice(1);
    history.replaceState(null, "", window.location.pathname);
    const button = document.getElementById("open");
    const status = document.getElementById("status");
    if (/^[A-Za-z0-9_-]{32}$/.test(token)) button.hidden = false;
    else status.textContent = "Link di accesso mancante o non valido.";
    button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        const result = await fetch("/api/rewards/customer", { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "redeem", token }) });
        if (result.ok) location.replace("${tickets}");
        else status.textContent = result.status === 401 ? "Link scaduto o già utilizzato." : "Accesso temporaneamente non disponibile.";
      } catch { status.textContent = "Accesso temporaneamente non disponibile."; }
      finally { button.disabled = false; }
    });
    </script></html>`, { headers: { ...noStore, "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": `default-src 'none'; connect-src 'self'; frame-ancestors 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'`,
      "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow" } });
}
