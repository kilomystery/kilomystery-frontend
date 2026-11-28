// Runs against npm run rewards:preview. Catalog, checkout and email providers are isolated.
const assert = require("node:assert/strict");
const { mkdtempSync, rmSync } = require("node:fs");
const { spawn } = require("node:child_process");
const os = require("node:os");
const path = require("node:path");
const WebSocket = require("next/dist/compiled/ws");
const origin = process.env.REWARDS_PREVIEW_ORIGIN || "http://127.0.0.1:3101";
const temp = mkdtempSync(path.join(os.tmpdir(),"km-rewards-ui-"));
const sleep = ms => new Promise(resolve => setTimeout(resolve,ms));
async function until(test, message) {
  const timeout = Date.now() + 45000;
  while (Date.now() < timeout) {
    try { if (await test()) return; } catch {}
    await sleep(150);
  }
  throw new Error(message);
}

(async () => {
  const chrome=spawn(process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",[
    "--headless=new","--no-first-run","--disable-background-networking","--disable-extensions","--remote-debugging-port=9336",
    `--user-data-dir=${temp}`,"about:blank",
  ],{stdio:"ignore"});
  let socket;
  try {
    let page;
    await until(async () => page=(await (await fetch("http://127.0.0.1:9336/json/list")).json()).find(entry=>entry.type==="page"),"Chrome non disponibile");
    socket=new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolve,reject)=>{socket.once("open",resolve);socket.once("error",reject)});
    let seq=0;
    const pending=new Map();
    const call=(method,params={})=>new Promise((resolve,reject)=>{
      const id=++seq;
      const timeout=setTimeout(()=>{pending.delete(id);reject(new Error(method))},15000);
      pending.set(id,response=>{clearTimeout(timeout);response.error?reject(Error(JSON.stringify(response.error))):resolve(response.result)});
      socket.send(JSON.stringify({id,method,params}));
    });
    let availability="normal";
    const requests=[];
    socket.on("message", raw => {
      const message=JSON.parse(raw);
      if (message.id) {
        pending.get(message.id)?.(message);
        pending.delete(message.id);
      }
      if (message.method!=="Fetch.requestPaused") return;
      const {requestId,request}=message.params;
      if (request.url.includes("/api/checkout/create")) requests.push(JSON.parse(request.postData));
      if (availability==="error" && request.url.includes("/api/rewards/campaign")) {
        void call("Fetch.fulfillRequest",{requestId,responseCode:503,body:"",responseHeaders:[]});
      } else void call("Fetch.continueRequest",{requestId});
    });
    const evaluate=async expression=>{
      const data=await call("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});
      if (data.exceptionDetails) throw Error(JSON.stringify(data.exceptionDetails));
      return data.result.value;
    };
    const navigate=pathname=>call("Page.navigate",{url:origin+pathname});
    await call("Page.enable");
    await call("Runtime.enable");
    await call("Fetch.enable",{patterns:[{urlPattern:"*/api/checkout/create*"},{urlPattern:"*/api/rewards/campaign*"}]});
    await call("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]});
    await call("Page.addScriptToEvaluateOnNewDocument",{source:`
      localStorage.setItem("km-newsletter-dismissed","1");
      localStorage.setItem("km-cookie-consent","reject");
      document.cookie="km_cookie_consent=reject; Path=/";
    `});
    await call("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});
    await navigate("/it");
    await until(()=>evaluate(`!!document.querySelector("#home-rewards-title") && !!document.querySelector('#prodotti button[aria-label="1 kg, 1 ticket"]')`),"Rewards non visibile in homepage");
    assert.equal(await evaluate(`document.querySelectorAll("h1").length`),1);
    assert.equal(await evaluate(`document.documentElement.scrollWidth <= innerWidth`),true);
    assert.equal(await evaluate(`getComputedStyle(document.querySelector('[role="progressbar"] span')).transitionDuration`),"0s");
    await evaluate(`document.querySelector('#prodotti button[aria-label="5 kg, 10 ticket"]').click()`);
    await until(()=>evaluate(`document.querySelector("#prodotti").textContent.includes("10 partecipazioni stimate")`),"Stima variante non aggiornata");
    await evaluate(`[...document.querySelectorAll("#prodotti button")].find(b=>b.textContent.includes("Aggiungi al carrello")).click()`);
    await until(()=>evaluate(`document.querySelector("#prodotti").textContent.includes("Aggiunta al carrello")`),"Carrello non aggiornato");
    await navigate("/it/cart");
    await until(()=>evaluate(`document.body.textContent.includes("10 partecipazioni stimate")`),"Stima carrello assente");
    await evaluate(`[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==="+").click()`);
    await until(()=>evaluate(`document.body.textContent.includes("20 partecipazioni stimate")`),"Stima quantità non aggiornata");
    await evaluate(`[...document.querySelectorAll("button")].find(b=>b.textContent.includes("Vai al checkout")).click()`);
    await until(()=>requests.length,"Checkout Shopify non avviato");
    assert.equal(requests[0].items[0].shopifyId,"52045370458450");
    assert.equal(requests[0].items.length,1);
    assert.equal(requests[0].items[0].qty,2);
    await until(()=>evaluate(`document.querySelector("#rewards-title")?.textContent.includes("Premio dimostrativo")`),"Checkout dimostrativo non terminato");
    assert.equal(await evaluate(`document.querySelectorAll("video").length`),2);
    const meta=await evaluate(`document.querySelector('meta[name="robots"]').content`);
    assert.match(meta,/noindex/);
    console.log("PASS mobile, reduced motion, variante, carrello, checkout simulato e landing Rewards.");

    availability="error";
    await navigate("/it/rewards");
    await until(()=>evaluate(`document.body.textContent.includes("Aggiornamento del contatore temporaneamente non disponibile")`),"Errore API non mostrato");
    availability="normal";
    const denied=await fetch(origin+"/api/rewards/admin");
    assert.equal(denied.status,401);
    assert.equal((await fetch(origin+"/api/rewards/customer")).status,404);
    await navigate("/it/rewards/admin");
    await until(()=>evaluate(`location.pathname.endsWith("/rewards/admin/accesso")`),"Pagina amministrativa accessibile senza sessione");
    const login=await evaluate(`fetch("/api/rewards/admin/session",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({password:${JSON.stringify(process.env.REWARDS_PREVIEW_PIN || "314159")}})}).then(r=>r.status)`);
    assert.equal(login,200);
    await navigate("/it/rewards/admin");
    await until(()=>evaluate(`document.body.textContent.includes("iPhone 18 Pro") && document.body.textContent.includes("Audit log")`),"Dashboard autenticata non disponibile");
    assert.equal(await evaluate(`document.documentElement.scrollWidth <= innerWidth`),true);
    const savedDraft = await evaluate(`(async () => {
      const endpoint = "/api/rewards/admin";
      const base = (await (await fetch(endpoint)).json()).selected;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 20;
      canvas.getContext("2d").fillRect(0, 0, 20, 20);
      const logo = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
      const form = new FormData();
      form.set("asset", logo, "fixture.png");
      const asset = await (await fetch(endpoint, {method:"POST", body:form})).json();
      return fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action:"save",id:base.id,edition:base.edition,opensAt:null,endsAt:null,
          config:{...base.config,images:[asset.url]}})}).then(r=>r.status);
    })()`);
    assert.equal(savedDraft,200);
    await navigate("/it/rewards/admin");
    await until(()=>evaluate(`!!document.querySelector('canvas[aria-label="Anteprima della grafica social"]:not([hidden])')`),"Anteprima PNG non disponibile");
    assert.equal(await evaluate(`document.querySelector('canvas[aria-label="Anteprima della grafica social"]').width`),1080);
    assert.equal(await evaluate(`document.querySelector('canvas[aria-label="Anteprima della grafica social"]').height`),1920);
    assert.equal(await evaluate(`document.querySelector('canvas[aria-label="Anteprima della grafica social"]').toDataURL("image/png").startsWith("data:image/png;base64,")`),true);
    console.log("PASS errore API, accessi protetti, dashboard autenticata e grafica PNG.");
  } finally {
    socket?.close();
    chrome.kill();
    await sleep(250);
    rmSync(temp,{recursive:true,force:true});
  }
})().catch(error=>{console.error(error.message);process.exitCode=1});
