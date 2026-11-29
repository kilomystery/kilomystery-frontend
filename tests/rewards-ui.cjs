// Runs against npm run rewards:preview. Catalog, checkout and email providers are isolated.
const assert = require("node:assert/strict");
const { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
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
    "--headless=new","--no-first-run","--disable-background-networking","--disable-extensions","--remote-debugging-port=0",
    `--user-data-dir=${temp}`,"about:blank",
  ],{stdio:"ignore"});
  let socket;
  try {
    let page;
    await until(async () => {
      const [port] = readFileSync(path.join(temp, "DevToolsActivePort"), "utf8").split("\n");
      const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      page = pages.find(entry => entry.type === "page");
      return page;
    }, "Chrome non disponibile");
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
    const fixtureCampaign=(await (await fetch(origin+"/api/rewards/campaign")).json()).campaign;
    const requests=[];
    const respond = (method, params) => {
      void call(method, params).catch(error => {
        if (!error.message.includes("Invalid InterceptionId")) throw error;
      });
    };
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
        respond("Fetch.fulfillRequest",{requestId,responseCode:503,body:"",responseHeaders:[]});
      } else if (["scheduled", "draft"].includes(availability) && request.url.includes("/api/rewards/campaign")) {
        const body = Buffer.from(JSON.stringify({campaign:{...fixtureCampaign,state:availability,simulation:false,demo:false}})).toString("base64");
        respond("Fetch.fulfillRequest",{requestId,responseCode:200,body,responseHeaders:[{name:"Content-Type",value:"application/json"}]});
      } else respond("Fetch.continueRequest",{requestId});
    });
    const evaluate=async expression=>{
      const data=await call("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});
      if (data.exceptionDetails) throw Error(JSON.stringify(data.exceptionDetails));
      return data.result.value;
    };
    const navigate=pathname=>call("Page.navigate",{url:origin+pathname});
    const viewport=(width,height,mobile)=>call("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile});
    const reduced=value=>call("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value}]});
    const clickText=(selector,text)=>evaluate(`[...document.querySelectorAll(${JSON.stringify(selector)})].find(node=>node.textContent.trim()===${JSON.stringify(text)}).click()`);
    async function screenshot(name, width, endSelector) {
      const dir=process.env.REWARDS_SCREENSHOTS_DIR;
      if (!dir) return;
      mkdirSync(dir,{recursive:true});
      await evaluate(`(async()=>{
        for (const img of document.querySelectorAll('main img, #rewards img')) img.loading='eager';
        await Promise.race([Promise.all([...document.images].map(img=>img.decode().catch(()=>{}))),new Promise(resolve=>setTimeout(resolve,4500))]);
        window.scrollTo({top:0,left:0,behavior:"instant"});
      })()`);
      const height=await evaluate(`Math.ceil(document.querySelector(${JSON.stringify(endSelector)}).getBoundingClientRect().bottom)+2`);
      const {data}=await call("Page.captureScreenshot",{format:"jpeg",quality:89,captureBeyondViewport:true,fromSurface:true,clip:{x:0,y:0,width,height,scale:1}});
      writeFileSync(path.join(dir,name),Buffer.from(data,"base64"));
    }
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
    await navigate("/it?utm_source=meta&utm_campaign=demo-rewards&fbclid=ignored");
    await until(()=>evaluate(`!!document.querySelector("#home-rewards-title") && !!document.querySelector('#prodotti button[aria-label="1 kg, 1 ticket"]:not(:disabled)')`),"Rewards non visibile in homepage");
    assert.equal(await evaluate(`document.querySelectorAll("h1").length`),1);
    assert.match(await evaluate(`document.querySelector("#home-rewards-title").textContent`),/30 giorni\. 3 livelli\. Un solo montepremi/i);
    await until(()=>evaluate(`[...document.querySelectorAll('a')].some(a=>a.href.includes('/it/rewards?utm_source=meta&utm_campaign=demo-rewards')&&
      a.textContent.includes("0 / 2.000 kg")&&!a.href.includes("fbclid"))`),"Barra Rewards e UTM assenti");
    assert.equal(await evaluate(`document.documentElement.scrollWidth <= innerWidth`),true);
    assert.equal(await evaluate(`getComputedStyle(document.querySelector('[role="progressbar"] span')).transitionDuration`),"0s");
    await evaluate(`document.querySelector('#prodotti button[aria-label="5 kg, 10 ticket"]').click()`);
    await until(()=>evaluate(`document.querySelector("#prodotti").textContent.includes("10 partecipazioni stimate")`),"Stima variante non aggiornata");
    await evaluate(`document.querySelector('#prodotti button[aria-label="Aumenta quantità"]').click()`);
    await until(()=>evaluate(`document.querySelector("#prodotti").textContent.includes("30 partecipazioni stimate")`),"Stima quantità nella scheda non aggiornata");
    await evaluate(`document.querySelector('#prodotti button[aria-label="Diminuisci quantità"]').click()`);
    await until(()=>evaluate(`document.querySelector('#prodotti button[aria-label="Diminuisci quantità"]').disabled &&
      document.querySelector("#prodotti").textContent.includes("10 partecipazioni stimate")`), "Quantità singola non ripristinata");
    await evaluate(`[...document.querySelectorAll("#prodotti button")].find(b=>b.textContent.includes("Aggiungi al carrello")).click()`);
    await until(()=>evaluate(`document.querySelector("#prodotti").textContent.includes("Aggiunta al carrello")`),"Carrello non aggiornato");
    await until(()=>evaluate(`document.querySelector("#storefront-cart[open]")?.textContent.includes("10 partecipazioni stimate")`),"Drawer non aperto automaticamente o stima assente");
    assert.equal(await evaluate(`document.querySelector('header button[aria-controls="storefront-cart"][aria-expanded=true]').textContent.trim()`),"1");
    await until(()=>evaluate(`document.querySelector("#storefront-cart[open]")?.textContent.includes("21,90")`),"Offerta extra nel drawer assente");
    await clickText("#storefront-cart button","Aggiungi 1 kg extra");
    await until(()=>evaluate(`JSON.parse(localStorage.getItem("km-cart-v1")).some(item=>item.shopifyId==="52089042993490" && item.pricePerKg===21.9)`),"Extra non aggiunto");
    await until(()=>evaluate(`document.querySelector("#storefront-cart[open]")?.textContent.includes("10 partecipazioni stimate")`),"Acquisto extra ha alterato la stima");
    await clickText("#storefront-cart button","Rimuovi");
    await until(()=>evaluate(`!document.querySelector("#storefront-cart[open]")?.textContent.includes("KiloMystery Box · 5 kg")`),"Rimozione box non riflessa");
    await evaluate(`document.querySelector('#storefront-cart button[aria-label="Chiudi carrello"]').click()`);
    await evaluate(`[...document.querySelectorAll("#prodotti button")].find(b=>b.textContent.includes("Aggiungi al carrello")).click()`);
    await until(()=>evaluate(`document.querySelector("#storefront-cart[open]")?.textContent.includes("10 partecipazioni stimate")`),"Box non ripristinata");

    await evaluate(`document.querySelector('#storefront-cart button[aria-label="Chiudi carrello"]').click()`);
    await evaluate(`document.querySelector('#prodotti button[aria-label="2 kg, 3 ticket"]').click()`);
    await evaluate(`[...document.querySelectorAll("#prodotti button")].find(b=>b.textContent.includes("Aggiungi al carrello")).click()`);
    await until(()=>evaluate(`document.querySelector("#storefront-cart[open]")?.textContent.includes("16 partecipazioni stimate")`),"5 kg + 2 kg non restituisce 16 ticket");
    await evaluate(`[...document.querySelectorAll("#storefront-cart li")].find(row=>row.textContent.includes("· 2 kg")).querySelector('button:last-child').click()`);
    await until(()=>evaluate(`document.querySelector("#storefront-cart[open]")?.textContent.includes("10 partecipazioni stimate")`),"Carrello 5 kg non ripristinato");
    await evaluate(`document.querySelector('#storefront-cart a[href*="/it/cart"]').click()`);
    await until(()=>evaluate(`location.pathname === "/it/cart" && !document.querySelector("#storefront-cart[open]")`),"Passaggio dal drawer al carrello non riuscito");
    await until(()=>evaluate(`document.body.textContent.includes("10 partecipazioni stimate")`),"Stima carrello assente");
    await evaluate(`[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==="+").click()`);
    await until(()=>evaluate(`document.body.textContent.includes("30 partecipazioni stimate")`),"Stima quantità non aggiornata");
    await until(()=>evaluate(`document.querySelector("main").textContent.includes("30 partecipazioni stimate")`),"Stima finale oltre 10 kg errata");
    assert.equal(await evaluate(`document.body.textContent.includes("dopo il pagamento e la verifica")`),true);
    await evaluate(`[...document.querySelectorAll("button")].find(b=>b.textContent.includes("Vai al checkout")).click()`);
    await until(()=>requests.length,"Checkout Shopify non avviato");
    assert.equal(requests[0].items[0].shopifyId,"52045402669394");
    assert.equal(requests[0].items.length,1);
    assert.equal(requests[0].items[0].qty,2);
    await until(()=>evaluate(`document.querySelector("#rewards-title")?.closest("section")?.textContent.includes("iPhone 18 Pro")`),"Checkout dimostrativo non terminato");
    assert.equal(await evaluate(`document.querySelectorAll("video").length`),0);
    assert.match(await evaluate(`document.querySelector("#rewards-title").textContent`),/Acquista pacchi non reclamati. Puoi vincere un iPhone 18 Pro./);
    assert.match(await evaluate(`document.querySelector("#rewards-title").parentElement.textContent`),/30 giorni. Un vincitore. Un premio che cresce/);
    assert.equal(await evaluate(`!!document.querySelector("#storico-rewards")`),false);
    assert.equal(await evaluate(`document.querySelector("#come-partecipare").textContent.includes("Partecipa all’estrazione")`),true);
    assert.match(await evaluate(`document.querySelector('img[alt="iPhone 18 Pro"]').getAttribute("src")`),/iphone-18-pro-apple/);
    assert.equal(await evaluate(`[...document.querySelectorAll("#mystery-box li img")].filter(img=>img.src.includes("cdn.shopify.com")).length`),2);
    await until(()=>evaluate(`document.querySelector("#selettore-ticket")?.textContent.includes("Prezzo di collaudo")`),"Prezzo della fixture non disponibile");
    for (const width of [320,390,768,1440]) {
      await viewport(width,width < 768 ? 844 : 1000,width < 768);
      assert.equal(await evaluate(`document.documentElement.scrollWidth <= innerWidth`),true,`Overflow a ${width}px`);
    }
    await viewport(390,844,true);
    assert.equal(await evaluate(`document.querySelector('a[href="#mystery-box"]').getBoundingClientRect().bottom < innerHeight`),true);
    await evaluate(`document.getElementById("faq-rewards").scrollIntoView()`);
    await until(()=>evaluate(`!!document.querySelector('[class*="mobilePurchase"]') && document.querySelector('[class*="mobilePurchase"]').getBoundingClientRect().bottom <= innerHeight`),"CTA persistente non visibile");
    await evaluate(`document.querySelector('[class*="mobilePurchase"]').click()`);
    await until(()=>evaluate(`location.hash === "#selettore-ticket" && !document.querySelector('[class*="mobilePurchase"]')`),"La CTA mobile non lascia spazio al selettore");
    await clickText('fieldset button[aria-pressed]',"1.387 kg");
    await until(()=>evaluate(`document.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')==="69.35"`),"Avanzamento 69,35% assente");
    assert.equal(await evaluate(`document.querySelector('[role="progressbar"]').getAttribute('aria-valuetext')`),"1.387 kg su 2.000 kg");
    await clickText('fieldset button[aria-pressed]',"2.500 kg");
    await until(()=>evaluate(`document.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')==="100"`),"Obiettivo simulato assente");
    await clickText('fieldset button[aria-pressed]',"500 kg");
    await until(()=>evaluate(`document.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')==="25"`),"Diminuzione del valore non mostrata");
    await until(()=>evaluate(`document.querySelector('[role="timer"]')?.textContent.includes("Secondi")`),"Countdown mobile assente");
    assert.equal(await evaluate(`document.body.textContent.includes("Attiva · Simulazione") && document.body.textContent.includes("Countdown dimostrativo")`),true);
    assert.equal(await evaluate(`[...document.querySelectorAll('[aria-label="Soglie dell’obiettivo"] li')].map(n=>n.textContent).join(",")`),
      "1.000 kg,2.000 kg");
    const clock = await evaluate(`document.querySelector('[role="timer"]').textContent`);
    await until(()=>evaluate(`document.querySelector('[role="timer"]').textContent!==${JSON.stringify(clock)}`),"Il countdown non avanza");
    const liveDemo = await (await fetch(origin+"/api/rewards/campaign")).json();
    assert.equal(liveDemo.campaign.grams,0);
    await evaluate(`document.querySelector('#selettore-ticket button[data-weight="5 kg"]').click()`);
    assert.equal(await evaluate(`document.querySelector('#selettore-ticket button[data-weight="5 kg"] strong').textContent`),"10 ticket");
    await until(()=>evaluate(`document.querySelector("#selettore-ticket").textContent.includes("KiloMystery Box · 5 kg") && document.querySelector("#selettore-ticket").textContent.includes("122,50")`),"Variante o prezzo non aggiornati");
    await evaluate(`[...document.querySelectorAll("#selettore-ticket button")].find(node=>node.textContent.includes("Aggiungi al carrello")).click()`);
    await until(()=>evaluate(`document.querySelector("#selettore-ticket [role=status]")?.textContent.includes("aggiunta")`),"Selettore non aggiunge la variante");
    assert.equal(await evaluate(`JSON.parse(localStorage.getItem("km-cart-v1")).some(item=>item.shopifyId==="52045402669394")`),true);
    await until(()=>evaluate(`!!document.querySelector("#storefront-cart[open]") && !document.querySelector('[class*="mobilePurchase"]')`),"Drawer o gestione della CTA mobile non disponibili");
    await evaluate(`document.querySelector('#storefront-cart button[aria-label="Chiudi carrello"]').click()`);
    await until(()=>evaluate(`!document.querySelector("#storefront-cart[open]")`),"Carrello non si chiude");
    await evaluate(`window.scrollTo({top:1200,behavior:"instant"})`);
    assert.equal(await evaluate(`document.querySelector('header button[aria-controls="storefront-cart"]').getBoundingClientRect().top < 100`),true);
    await evaluate(`document.querySelector('#selettore-ticket button[data-weight="Explorer 15+1 kg"]').click()`);
    await until(()=>evaluate(`document.querySelector("#selettore-ticket").textContent.includes("50ticket digitali") || document.querySelector("#selettore-ticket").textContent.includes("50 ticket digitali")`),"Stima Explorer assente");
    const reels='button[aria-label^="Riproduci Unboxing"]';
    assert.equal(await evaluate(`document.querySelectorAll('${reels}').length`),2);
    await evaluate(`document.querySelectorAll('${reels}')[0].click()`);
    await until(()=>evaluate(`document.querySelectorAll("main video").length===1`),"Video non attivato");
    await evaluate(`document.querySelector('${reels}').click()`);
    await until(()=>evaluate(`document.querySelectorAll("main video").length===1 && document.querySelector("main video").getAttribute("aria-label").includes("3kg")`),"Secondo video non sostituisce il primo");
    await evaluate(`document.querySelector("#faq-rewards summary").focus();`);
    await until(()=>evaluate(`document.activeElement === document.querySelector("#faq-rewards summary")`),"Focus FAQ assente");
    await call("Input.dispatchKeyEvent",{type:"keyDown",key:"Enter",code:"Enter",windowsVirtualKeyCode:13,text:"\r"});
    await call("Input.dispatchKeyEvent",{type:"keyUp",key:"Enter",code:"Enter",windowsVirtualKeyCode:13});
    await until(()=>evaluate(`document.querySelector("#faq-rewards details").open`),"FAQ non utilizzabile da tastiera");
    const meta=await evaluate(`document.querySelector('meta[name="robots"]').content`);
    assert.match(meta,/noindex/);
    console.log("PASS mobile, reduced motion, variante, carrello, checkout simulato e landing Rewards.");

    await reduced("no-preference");
    assert.notEqual(await evaluate(`getComputedStyle(document.querySelector('[role="progressbar"] span')).transitionDuration`),"0s");
    if (process.env.REWARDS_SCREENSHOTS_DIR) {
      await evaluate(`localStorage.setItem("km-cart-v1",JSON.stringify([
        {id:"Premium-5",title:"KiloMystery Box · 5 kg",tier:"Premium",shopifyId:"52045402669394",weightKg:5,pricePerKg:24.5,qty:1}
      ]))`);
      for (const [width,height,mobile] of [[320,760,true],[390,844,true],[768,1024,false],[1440,1000,false]]) {
        await viewport(width,height,mobile);
        await reduced("reduce");
        for (const [route,pageName,ready,end,hasSimulation] of [
          ["/it","homepage","#home-rewards-title","#rewards",true],
          ["/it/rewards","landing","#rewards-title","main",true],
          ["/it/products","prodotti","#explorer-box","main",false],
          ["/it/rewards/regolamento","regolamento","h1","main",false],
          ["/it/cart","carrello","aside[aria-label='Partecipazioni stimate']","main",false],
        ]) {
          await navigate(route);
          await until(()=>evaluate(`location.pathname === ${JSON.stringify(route)} &&
            !!document.querySelector(${JSON.stringify(ready)})`),`Anteprima screenshot non pronta: ${pageName} ${width}px`);
          if (hasSimulation) {
            await until(()=>evaluate(`[...document.querySelectorAll("fieldset button")].some(button=>button.textContent.trim()==="1.387 kg")`),"Simulazione non pronta");
            await clickText('fieldset button[aria-pressed]',"1.387 kg");
            await until(()=>evaluate(`document.querySelector('[role=progressbar]').getAttribute("aria-valuenow")==="69.35"`),"Contatore screenshot non pronto");
          }
          if(pageName==="carrello") await until(()=>evaluate(`document.querySelector("main").textContent.includes("21,90")`),"Extra non pronto per lo screenshot");
          if(pageName==="prodotti") await until(()=>evaluate(`document.querySelector("#prodotti [data-testid=showroom-price]")?.textContent.includes("€")`),"Catalogo non pronto");
          assert.equal(await evaluate(`document.documentElement.scrollWidth <= innerWidth`),true,`Overflow ${pageName} ${width}px`);
          await screenshot(`${pageName}-${width}.jpg`,width,end);
          if (pageName === "carrello") {
            await evaluate(`document.querySelector('header button[aria-controls="storefront-cart"]').click()`);
            await until(()=>evaluate(`!!document.querySelector("#storefront-cart[open]")`),"Drawer non pronto per lo screenshot");
            const {data}=await call("Page.captureScreenshot",{format:"jpeg",quality:89,fromSurface:true});
            writeFileSync(path.join(process.env.REWARDS_SCREENSHOTS_DIR,`drawer-${width}.jpg`),Buffer.from(data,"base64"));
          }
        }
      }
    }

    availability="error";
    await navigate("/it/rewards");
    await until(()=>evaluate(`document.body.textContent.includes("Aggiornamento del contatore temporaneamente non disponibile")`),"Errore API non mostrato");
    availability="scheduled";
    await navigate("/it/rewards");
    await until(()=>evaluate(`document.querySelector("#rewards-title")?.closest("section").querySelector('a[href="/it#prodotti"]') && !document.querySelector("#selettore-ticket")`),"CTA catalogo assente con campagna programmata");
    availability="draft";
    await navigate("/it/rewards");
    await until(()=>evaluate(`document.querySelector('a[id="rewards-primary-purchase"][href="/it#prodotti"]') && !document.querySelector('[role=timer]') &&
      !document.querySelector('#selettore-ticket') && !document.body.textContent.includes("Attiva · Simulazione") &&
      !document.body.textContent.includes("Simula l’avanzamento")`),"La bozza non deve mostrare stato attivo, timer o simulatore");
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
    await clickText("details summary","Configurazione e pubblicazione");
    assert.equal(await evaluate(`document.querySelector('input[name="opens"]').type`),"datetime-local");
    const edition = await evaluate(`fetch("/api/rewards/admin").then(r => r.json()).then(({selected:s}) =>
      ({ state:s.state, grams:s.grams, days:s.config.durationDays, prizes:s.config.prizeLevels.map(p=>[p.key,p.grams,p.winners]), version:s.config.rules.version }))`);
    assert.deepEqual(edition,{state:"draft",grams:0,days:30,
      prizes:[["airpods",0,1],["ps5",1000000,1],["iphone",2000000,1]],version:"bozza-12"});
    if (await evaluate(`[...document.querySelectorAll('button')].some(button=>button.textContent.trim()==="Configura i livelli Mega")`))
      await clickText("button","Configura i livelli Mega");
    assert.equal(await evaluate(`[...document.querySelectorAll("output")].some(output=>output.textContent==="30 giorni fissi")`),true);
    await until(()=>evaluate(`!!document.querySelector('input[aria-label="Aderente: Explorer · 15 kg + 1 kg omaggio"]') && document.body.textContent.includes("329,90")`),"Catalogo con prezzo e checkbox non disponibile");
    await evaluate(`const mode=document.querySelector('select[name="ticketMode"]'); mode.value="aggregate_weight_v1"; mode.dispatchEvent(new Event("change",{bubbles:true}));`);
    const explorerCheckbox = 'input[aria-label="Aderente: Explorer · 15 kg + 1 kg omaggio"]';
    assert.equal(await evaluate(`document.querySelector(${JSON.stringify(explorerCheckbox)}).checked`),true);
    await evaluate(`document.querySelector(${JSON.stringify(explorerCheckbox)}).click()`);
    await clickText("button","Salva bozza");
    await until(()=>evaluate(`document.querySelector('[role=status]').textContent === "Operazione registrata."`),"Selezione catalogo non salvata");
    assert.equal(await evaluate(`fetch("/api/rewards/admin").then(r=>r.json()).then(r=>Object.hasOwn(r.selected.config.variants,"52089141363026"))`),false);
    await until(()=>evaluate(`!!document.querySelector(${JSON.stringify(explorerCheckbox)})`),"Ricarica catalogo non disponibile");
    await evaluate(`document.querySelector(${JSON.stringify(explorerCheckbox)}).click()`);
    await clickText("button","Salva bozza");
    await until(()=>evaluate(`fetch("/api/rewards/admin").then(r=>r.json()).then(r=>r.selected.config.variants["52089141363026"]?.grams===15000)`),"Ripristino Explorer non salvato");
    await clickText("details summary","Simulatore ticket");
    assert.equal(await evaluate(`document.querySelector('output[aria-label="Ticket stimati nel simulatore"]').textContent`),"34 ticket");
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
          config:{...base.config,prizeLevels:base.config.prizeLevels.map((level,index)=>index===0?{...level,image:asset.url}:level),showDemoPrize:true}})}).then(r=>r.status);
    })()`);
    assert.equal(savedDraft,200);
    const demoView = (await (await fetch(origin+"/api/rewards/campaign")).json()).campaign;
    assert.match(demoView.images[0],/^\/api\/rewards\/assets\/.*\.png$/);
    assert.equal(demoView.grams,0);
    assert.equal((await fetch(origin+demoView.images[0])).status,200);
    await navigate("/it/rewards/admin");
    await until(()=>evaluate(`!!document.querySelector('canvas[aria-label="Anteprima della grafica social"]:not([hidden])')`),"Anteprima PNG non disponibile");
    assert.equal(await evaluate(`document.querySelector('canvas[aria-label="Anteprima della grafica social"]').width`),1080);
    assert.equal(await evaluate(`document.querySelector('canvas[aria-label="Anteprima della grafica social"]').height`),1920);
    assert.equal(await evaluate(`document.querySelector('canvas[aria-label="Anteprima della grafica social"]').toDataURL("image/png").startsWith("data:image/png;base64,")`),true);
    console.log("PASS errore API, accessi protetti, dashboard autenticata e grafica PNG.");
    if (process.env.REWARDS_SCREENSHOTS_DIR) {
      for (const width of [390,1440]) {
        await viewport(width,width === 390 ? 844 : 1000,width === 390);
        await evaluate(`[...document.querySelectorAll("details")].find(node=>node.querySelector("summary").textContent==="Configurazione e pubblicazione").open=true`);
        const form = 'fieldset[class*="variantChooser"]:has(> legend + p)';
        await until(()=>evaluate(`document.querySelector('${form}')?.textContent.includes("Montepremi progressivo")`),"Livelli admin non visibili");
        await screenshot(`dashboard-${width}.jpg`,width,form);
      }
    }
    await navigate("/it/rewards/admin/estrazione");
    await until(()=>evaluate(`document.querySelector("iframe[title='Schermata dimostrativa di assegnazione']")?.srcdoc.includes("KM-••••-DEMO")`),"Schermata dimostrativa di assegnazione assente");
    assert.equal(await evaluate(`document.querySelector("iframe").allowFullscreen`),true);
    assert.match(await evaluate(`document.querySelector("iframe").srcdoc`),/Content-Security-Policy/);
    await navigate("/api/rewards/admin/test-email?sample=1");
    await until(()=>evaluate(`document.body.textContent.includes("DEMO-KM-5KG")`),"Anteprima email non caricata");
    for (const width of [320, 390, 1440]) {
      await viewport(width, 850, width < 768);
      assert.equal(await evaluate(`document.documentElement.scrollWidth <= innerWidth`),true,`Overflow email a ${width}px`);
      assert.equal(await evaluate(`document.querySelectorAll('strong').length >= 10 && document.body.textContent.includes("5 kg")`),true);
      assert.equal(await evaluate(`getComputedStyle(document.querySelector('a')).backgroundColor === 'rgb(208, 250, 96)' &&
        getComputedStyle(document.body).backgroundColor === 'rgb(21, 14, 30)'`),true);
    }
    const emailLinks = await evaluate(`[...document.querySelectorAll('a')].map(node => node.href)`);
    assert.deepEqual(emailLinks,[origin+"/it/rewards/email-demo",origin+"/it/rewards#faq-rewards"]);
    await navigate("/it/rewards/email-demo");
    await until(()=>evaluate(`document.querySelectorAll('main li code').length===10`),"Link ticket dimostrativo non disponibile");
    await navigate("/it/rewards#faq-rewards");
    await until(()=>evaluate(`!!document.querySelector('#faq-rewards')`),"Link condizioni dimostrative non disponibile");
    console.log("PASS anteprima email viola/lime con 10 codici e link funzionanti a 320, 390 e 1440 px.");
  } finally {
    socket?.close();
    chrome.kill();
    await sleep(250);
    rmSync(temp,{recursive:true,force:true});
  }
})().catch(error=>{console.error(error.stack);process.exitCode=1});
