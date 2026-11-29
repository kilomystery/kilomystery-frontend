const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {browser,until,sleep}=require("./helpers/chrome-preview.cjs");

const origin=process.env.KM2_ORIGIN || "http://127.0.0.1:3198";
const artifacts=process.env.KM2_EVIDENCE_DIR;
const fixture=JSON.parse(fs.readFileSync(process.env.KM2_PUBLIC_CATALOG_FIXTURE || "/tmp/km2-catalog-data.json","utf8"));
if(artifacts)fs.mkdirSync(artifacts,{recursive:true});

async function ui() {
  const oldWeight=/15\s*(?:kg)?\s*\+\s*1\s*kg|16\s*kg\b/i;
  const proposedSize=/80 × 40 × 40 cm/;
  await browser(async({call,js,goto,viewport,screenshot,listeners})=>{
    let checkoutCalls=0, posts=0;
    listeners.push(event=>{
      if(event.method==="Network.requestWillBeSent"){
        const req=event.params.request;
        if(req.url.includes("/api/checkout/")||req.url.includes(".myshopify.com"))checkoutCalls++;
        if(req.method==="POST")posts++;
      }
      if(event.method==="Fetch.requestPaused"){
        const {requestId,request}=event.params;
        const body=Buffer.from(JSON.stringify(request.url.includes("?offers")?fixture.offers:fixture.variants)).toString("base64");
        void call("Fetch.fulfillRequest",{requestId,responseCode:200,body,
          responseHeaders:[{name:"Content-Type",value:"application/json"}]}).catch(error=>{
          if(!error.message.includes("Invalid InterceptionId"))process.exitCode=1;
        });
      }
    });
    await call("Fetch.enable",{patterns:[{urlPattern:"*/api/showroom/catalog*"}]});
    await call("Page.addScriptToEvaluateOnNewDocument",{source:`if(!sessionStorage.getItem("km2-ready")) {
      sessionStorage.setItem("km2-ready","1");
      localStorage.removeItem("km-cart-v1");
      document.cookie="km_cookie_consent=reject; Path=/";
      localStorage.setItem("km-cookie-consent","reject");
      localStorage.setItem("km-newsletter-dismissed","1");
    }`});
    const url=(route)=>origin+"/it"+route;
    const snap=async(filename,full=false)=>{if(artifacts)await screenshot(path.join(artifacts,filename+".jpg"),full)};
    const click=selector=>js(`document.querySelector(${JSON.stringify(selector)}).click()`);
    const selectFormat=id=>click(`input[name=returns-format][value=${id}]`);
    const engine=()=>js(`document.querySelector("main [data-engine]")?.dataset.engine`);
    const isOpen=()=>js(`document.querySelector("main [data-open]")?.dataset.open==="true"`);
    const openButton='main figure button[aria-pressed]';
    const waitEngine=()=>until(async()=>await engine()==="webgl","WebGL scene unavailable");
    await viewport(1440,960);
    await goto(url(""),"#home-returns-title");
    assert.equal(await js(`document.querySelector("#premium-home-title").innerText.trim().replace(/\\s+/g," ")`),"Il prossimo colpo di scena.");
    assert.equal(await js(`document.querySelector("#premium-home-title").closest("section").nextElementSibling.querySelector("h2").id`),"home-returns-title");
    assert.match(await js(`document.querySelector("#home-explorer-title").textContent`),/DUE MONDI/);
    assert.deepEqual(await js(`[...document.querySelectorAll('header nav[aria-label="Menu"] a')].map(a=>a.pathname).slice(0,4)`),
      ["/it/products","/it/kilomystery-box","/it/amazon-returns-box","/it/explorer-box"]);
    await js(`document.querySelectorAll('main img').forEach(i=>i.loading='eager')`);
    await sleep(800); await snap("homepage-desktop");
    await js(`document.querySelector("#home-returns-title").closest("section").scrollIntoView({block:"start"})`);
    await sleep(350); await snap("homepage-desktop-esperienze");
    await viewport(390,844); await js(`window.scrollTo({top:0,behavior:"instant"})`); await sleep(450); await snap("homepage-mobile");
    await js(`document.querySelector("#home-returns-title").closest("section").scrollIntoView({block:"start",behavior:"instant"}); window.scrollBy({top:-84,behavior:"instant"});`);
    await sleep(400); await snap("homepage-mobile-esperienze");

    await viewport(1440,960);
    await goto(url("/products"),"main [data-filter]");
    await until(()=>js(`document.querySelector('[data-catalog-line=postal] strong').textContent.includes("€")`),"Catalog price");
    assert.equal(await js(`document.querySelectorAll("[data-catalog-line]").length`),3);
    await js(`document.querySelectorAll('main img').forEach(i=>i.loading='eager');document.querySelector('fieldset [data-filter]').closest('fieldset').scrollIntoView({block:"start",behavior:"instant"}); window.scrollBy({top:-108,behavior:"instant"});`);
    await sleep(450); await snap("catalogo-prodotti");
    for(const [filter,expected] of [["returns",["returns"]],["explorer",["explorer"]],["postal",["postal"]],["all",["postal","returns","explorer"]]]){
      await click(`[data-filter=${filter}]`);
      await until(()=>js(`JSON.stringify([...document.querySelectorAll("[data-catalog-line]")].map(n=>n.dataset.catalogLine))===${JSON.stringify(JSON.stringify(expected))}`),filter);
    }
    await goto(url("/kilomystery-box#buy-5"),"#prodotti");
    await until(()=>js(`document.querySelector('button[aria-label="5 kg"]')?.getAttribute("aria-pressed")==="true" && document.querySelector('[data-testid="showroom-price"]')?.textContent.includes("€")`),"Postal weight or price");
    await snap("scheda-kilomystery");
    await click("#prodotti button[class*=buy]");
    await until(()=>js(`JSON.parse(localStorage.getItem("km-cart-v1"))?.some(x=>x.shopifyId===${JSON.stringify(fixture.variants.variants.find(x=>x.kg===5).id)})`),"Existing postal add to cart");
    assert.equal(await js(`document.querySelector("#storefront-cart").open`),true);
    const previous=await js(`localStorage.getItem("km-cart-v1")`);
    await click('#storefront-cart button[aria-label*="Chiudi"]');

    await goto(url("/amazon-returns-box?format=XL"),"input[name=returns-format]");
    await waitEngine();
    assert.equal(await js(`document.querySelector("input[name=returns-format]:checked").value`),"XL");
    assert.match(await js(`document.querySelector('meta[name="robots"]').content`),/noindex/);
    const beforePosts=posts;
    for(const [id,price] of [["S","49,90"],["M","99,90"],["XL","199,90"]]){
      await selectFormat(id);
      await until(()=>js(`document.querySelector('[data-testid=experience-price]').textContent.includes(${JSON.stringify(price)})`),id);
      if(artifacts){await sleep(580);await snap("formato-"+id);}
    }
    await js(`document.querySelector("input[value=XL]").focus()`);
    for(const type of ["keyDown","keyUp"])await call("Input.dispatchKeyEvent",{type,key:"ArrowLeft",code:"ArrowLeft",windowsVirtualKeyCode:37});
    await until(()=>js(`document.querySelector("input[name=returns-format]:checked").value==="M"`),"Keyboard format selection");
    await click(openButton);
    await until(isOpen,"Open box");
    await sleep(1100);
    await snap("landing-amazon-returns");
    if(artifacts){
      await viewport(390,844); await sleep(420); await snap("landing-amazon-returns-mobile");
      await viewport(1440,960); await sleep(420);
    }
    await click(openButton);
    await until(async()=>!await isOpen(),"Close box");
    await click('main form button[type=submit]');
    await until(()=>js(`document.querySelector('main [role=status]').textContent.includes("confermata")`));
    assert.equal(posts,beforePosts);
    assert.equal(checkoutCalls,0);
    assert.equal(await js(`localStorage.getItem("km-cart-v1")`),previous);
    if(artifacts){
      const raw=await js(`new Promise((resolve,reject)=>{
        const canvas=document.querySelector("main canvas");
        const stream=canvas.captureStream(25);
        const recorder=new MediaRecorder(stream,{mimeType:"video/webm"});
        const parts=[];
        recorder.ondataavailable=event=>parts.push(event.data);
        recorder.onstop=()=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(new Blob(parts,{type:"video/webm"}));stream.getTracks().forEach(t=>t.stop());};
        recorder.start();
        setTimeout(()=>document.querySelector(${JSON.stringify(openButton)}).click(),300);
        setTimeout(()=>document.querySelector("input[value=XL]").click(),1300);
        setTimeout(()=>document.querySelector("input[value=S]").click(),2300);
        setTimeout(()=>document.querySelector(${JSON.stringify(openButton)}).click(),3450);
        setTimeout(()=>recorder.stop(),4200);
      })`);
      fs.writeFileSync(path.join(artifacts,"apertura-e-formati.webm"),Buffer.from(raw.split(",")[1],"base64"));
    }

    await goto(url("/explorer-box"),"main h1");
    assert.match(await js(`document.querySelector("main h1").textContent`),/DUE MONDI/);
    assert.match(await js(`document.querySelector('[data-testid=experience-price]').textContent`),/329,90/);
    assert.match(await js(`document.querySelector("main form").textContent`),proposedSize);
    assert.match(await js(`document.querySelector("main form").textContent`),/da confermare/);
    assert.doesNotMatch(await js(`document.querySelector("main").textContent`),oldWeight);
    await waitEngine();
    await click(openButton);
    await sleep(1300);
    await snap("scheda-explorer");
    for(const width of [320,375,390,430,768,1024,1440]){
      await viewport(width,900);
      await until(()=>js(`Math.round(screen.width)===${width}`),`Screen width ${width}`);
      assert.ok(await js(`document.documentElement.scrollWidth<=document.documentElement.clientWidth+1`),`Overflow ${width}`);
    }
    await viewport(390,844);
    await call("Emulation.setTouchEmulationEnabled",{enabled:true,maxTouchPoints:1});
    await js(`document.querySelector("[data-journey] figure").scrollIntoView({block:"start",behavior:"instant"})`);
    await sleep(300);
    if(!await isOpen()) await click(openButton);
    await until(isOpen,"Open before touch");
    const point=await js(`(()=>{const r=document.querySelector(${JSON.stringify(openButton)}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
    await call("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[point]});
    await call("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    await until(async()=>!await isOpen(),"Touch close");
    await call("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]});
    await until(async()=>await engine()==="fallback","Reduced motion removes WebGL");
    await click(openButton);
    await until(isOpen,"Reduced motion still responds");
    assert.equal(await js(`document.querySelector("main canvas")!==null`),false);
    for(const lang of ["it","en","es","fr","de"]){
      await goto(origin+`/${lang}`,"#home-explorer-title");
      assert.match(await js(`document.querySelector("[aria-labelledby=home-explorer-title]").textContent`),proposedSize);
      assert.doesNotMatch(await js(`document.querySelector('meta[name="description"]').content`),oldWeight);
      await goto(origin+`/${lang}/products`,"[data-filter]");
      assert.equal(await js(`document.querySelectorAll("[data-filter]").length`),4);
      assert.match(await js(`document.querySelector("[data-catalog-line=explorer]").textContent`),proposedSize);
      assert.doesNotMatch(await js(`document.documentElement.textContent`),oldWeight);
      assert.doesNotMatch(await js(`document.querySelector('meta[name="description"]').content`),oldWeight);
      await goto(origin+`/${lang}/amazon-returns-box`,"main form");
      assert.equal(await js(`document.querySelectorAll("input[name=returns-format]").length`),3);
      assert.doesNotMatch(await js(`document.querySelector("main").textContent`),/\b\d+(?:[.,]\d+)?\s*(?:cm|kg)\b/);
      await goto(origin+`/${lang}/explorer-box`,"main form");
      assert.ok(await js(`document.querySelector('main [data-testid=experience-price]').textContent.includes("329")`));
      assert.match(await js(`document.querySelector("main form").textContent`),proposedSize);
      assert.doesNotMatch(await js(`document.documentElement.textContent`),oldWeight);
      await goto(origin+`/${lang}/faq`,"main");
      assert.match(await js(`document.querySelector("main").textContent`),proposedSize);
      assert.doesNotMatch(await js(`document.documentElement.textContent`),oldWeight);
    }
    for(const route of ["","/products","/amazon-returns-box","/kilomystery-box"]){
      await goto(url(route));
      for(const width of [320,375,390,430,768,1024,1440]){
        await viewport(width,900);
        await until(()=>js(`Math.round(screen.width)===${width}`),`Screen width ${width}`);
        assert.ok(await js(`document.documentElement.scrollWidth<=document.documentElement.clientWidth+1`),`Overflow ${route} ${width}`);
      }
    }
    assert.equal(checkoutCalls,0);
    console.log("PASS homepage, catalog filters, live postal fixture prices, original cart, format changes, WebGL, mouse/touch controls, reduced motion, isolation, 7 widths, and 5 languages.");
  });
  await browser(async({js,goto,viewport})=>{
    await viewport(390,844);
    await goto(origin+"/it/amazon-returns-box","main form");
    await until(()=>js(`document.querySelector("[data-journey]").dataset.mode==="static"`),"Static mode after hydration");
    assert.equal(await js(`document.querySelector("main [data-engine]").dataset.engine`),"fallback");
    assert.equal(await js(`document.querySelector("main canvas")!==null`),false);
    await until(async()=>{
      await js(`document.querySelector("input[value=S]").click()`);
      return js(`document.querySelector("[data-testid=experience-price]").textContent.includes("49,90")`);
    },"Format after browser hydration");
    console.log("PASS no WebGL fallback and live price selection.");
  },["--disable-webgl","--disable-gpu"]);
}
ui().catch(error=>{console.error(error);process.exitCode=1;});
