import { createHash } from "node:crypto";
const escape = text => String(text).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const number = new Intl.NumberFormat("it-IT");
const fullscreen = `document.querySelector("button").addEventListener("click",async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{document.querySelector("button").textContent="Usa lo schermo intero del browser"}});`;
const scriptHash = createHash("sha256").update(fullscreen).digest("base64");

export function presentation(data) {
  return `<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-${scriptHash}'; base-uri 'none'; form-action 'none'">
<title>Mega Rewards · Edizione ${escape(data.edition)}</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100dvh;display:grid;place-items:center;background:radial-gradient(ellipse at 85% 12%,#492063,#140e20 55%);color:#fff;font:1rem system-ui,sans-serif}main{width:min(100%,1000px);padding:clamp(1rem,5vw,4rem)}h1{font-size:clamp(2.1rem,8vw,5.2rem);line-height:1;margin:.35em 0;color:#dcff93}header{display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-wrap:wrap}header p{font-weight:800;letter-spacing:.08em}button{border:1px solid #c9f37d;border-radius:.6rem;padding:.65rem .85rem;background:#211532;color:#f1fee0;cursor:pointer}dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(115px,1fr));gap:.6rem}dl div{background:#261933;border:1px solid #5e4678;padding:.75rem;border-radius:.6rem}dt{color:#e2cce9}dd{font-size:clamp(1.15rem,4vw,2rem);margin:.22rem 0 0;font-weight:800}ol{display:grid;gap:.45rem;padding-left:1.35rem}code{color:#d6ff88;font-size:clamp(1.3rem,4vw,2.4rem);font-weight:750}section{animation:reveal .6s ease-out both}@keyframes reveal{from{opacity:.65;transform:translateY(.35rem)}to{opacity:1;transform:none}}@media(prefers-reduced-motion:reduce){section{animation:none}}
</style><main><header><p>KILOMYSTERY MEGA REWARDS · EDIZIONE ${escape(data.edition)}</p><button type="button">Schermo intero</button></header>
<p role="status">${escape(data.status)}</p><h1>${escape(data.prize)}</h1><dl>
${[["Kg definitivi", data.grams / 1000], ["Partecipanti", data.participants], ["Ticket validi", data.tickets], ["Vincitori", data.winners]].map(([label, value]) => `<div><dt>${label}</dt><dd>${number.format(value)}</dd></div>`).join("")}</dl>
<section><h2>Codici vincenti oscurati</h2><ol>${data.results.map(row => `<li><code>${escape(row.code)}</code></li>`).join("")}</ol></section></main><script>${fullscreen}</script></html>`;
}

export const demoPresentation = {
  edition: "DEMO", grams: 0, prize: "Visualizzazione di collaudo", participants: 0, tickets: 0, winners: 1,
  status: "Dimostrazione sintetica · nessuna assegnazione", results: [{ rank: 1, code: "KM-••••-DEMO" }],
};
