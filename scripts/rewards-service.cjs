const { createHash, randomUUID } = require("node:crypto");
const { readFileSync } = require("node:fs");

async function main() {
  const action = process.argv[2];
  if (action === "email-test") {
    const key = process.env.REWARDS_RESEND_API_KEY;
    const to = process.env.REWARDS_TEST_EMAIL;
    const allow = (process.env.REWARDS_PREVIEW_EMAIL_ALLOWLIST || "").toLowerCase().split(",").map(x => x.trim());
    if (!key || !to || !allow.includes(to.toLowerCase()) || !/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(to) ||
        process.env.REWARDS_EMAIL_FROM !== "KiloMystery Rewards <rewards@kilomystery.com>") {
      throw new Error("Prepara chiave dedicata, mittente e destinatario incluso nell’allowlist");
    }
    const ts = require("typescript");
    const compiled = ts.transpileModule(readFileSync("app/lib/rewards/mail.ts","utf8"), {
      compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020},
    }).outputText;
    const { _compile } = module;
    const mail = new module.constructor("rewards-mail");
    _compile.call(mail,compiled,"rewards-mail.js");
    const title = "Collaudo KiloMystery Rewards";
    const response = await fetch("https://api.resend.com/emails", {
      method:"POST",signal:AbortSignal.timeout(8000),
      headers:{Authorization:`Bearer ${key}`,"Content-Type":"application/json","Idempotency-Key":`rewards-manual-${randomUUID()}`},
      body:JSON.stringify({from:process.env.REWARDS_EMAIL_FROM,to,subject:title,
        html:mail.exports.rewardsEmail(title,"<p>Invio di prova del canale transazionale KiloMystery Rewards.</p>")}),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(`Invio Resend respinto (HTTP ${response.status})`);
    console.log(`Email accettata da Resend. ID consegna: ${result.id}`);
    return;
  }

  if (!["cron","health","verify-export"].includes(action)) throw new Error("Usa cron, health, email-test o verify-export");
  if (action === "verify-export") {
    const file = process.argv[3];
    const fingerprint = process.argv[4];
    if (!file || !/^[a-f0-9]{64}$/i.test(fingerprint || "")) throw new Error("Servono percorso export e SHA-256 ufficiale");
    if (createHash("sha256").update(readFileSync(file)).digest("hex") !== fingerprint.toLowerCase()) throw new Error("Impronta export differente");
    console.log("Impronta export verificata");
    return;
  }

  const base = new URL(process.env.REWARDS_SITE_URL || "about:blank");
  const secret = process.env.CRON_SECRET;
  if (base.protocol !== "https:" || base.username || base.password || base.pathname !== "/" ||
      base.search || base.hash || !secret || secret.length < 32) throw new Error("Servono origine HTTPS e CRON_SECRET");
  if (!base.hostname.endsWith(".vercel.app")) throw new Error("Il job di questa fase accetta solo l’hostname Vercel di preview");
  const request = await fetch(new URL(`/api/rewards/${action}`,base), {
    redirect:"error", signal:AbortSignal.timeout(65000), headers:{
      Authorization:`Bearer ${secret}`,
      ...(process.env.VERCEL_AUTOMATION_BYPASS_SECRET ? {"x-vercel-protection-bypass":process.env.VERCEL_AUTOMATION_BYPASS_SECRET} : {}),
    },
  });
  if (!request.ok) throw new Error(`Rewards ${action} HTTP ${request.status}`);
  console.log(JSON.stringify(await request.json()));
}

main().catch(error => {
  console.error(/^(Impronta|Usa|Servono|Il job|Prepara|Invio Resend|Rewards )/.test(error.message) ? error.message : `Operazione non riuscita (${error.name})`);
  process.exitCode = 1;
});
