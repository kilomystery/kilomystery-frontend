const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {browser,sleep,until}=require("./helpers/chrome-preview.cjs");

const origin=process.env.KM2_ORIGIN||"http://127.0.0.1:3230";
const fixturePath=process.env.KM2_PUBLIC_CATALOG_FIXTURE;
const fixture=fixturePath?JSON.parse(fs.readFileSync(fixturePath,"utf8")):null;
const artifacts=process.env.KM2_EVIDENCE_DIR;
const oldOffer=/15\s*(?:kg)?\s*\+\s*1\s*kg|16\s*kg\b|\b(?:STD|PRM)\b|due modi di sorprenderti/i;
const expectedSize=/80 × 40 × 40 cm/;
const offer=fixture?.offers.offers;

async function setup(call,listeners) {
  await call("Page.addScriptToEvaluateOnNewDocument",{source:`
    localStorage.setItem("km-cookie-consent","accept");
    localStorage.setItem("km-newsletter-dismissed","1");
    document.cookie="km_cookie_consent=accept; Path=/";
  `});
  if(!fixture)return;
  await call("Fetch.enable",{patterns:[{urlPattern:"*/api/showroom/catalog*"}]});
  listeners.push(event=>{
    if(event.method!=="Fetch.requestPaused")return;
    const {requestId,request}=event.params;
    const payload=request.url.includes("?offers")?fixture.offers:fixture.variants;
    void call("Fetch.fulfillRequest",{requestId,responseCode:200,body:Buffer.from(JSON.stringify(payload)).toString("base64"),
      responseHeaders:[{name:"Content-Type",value:"application/json"}]}).catch(()=>{});
  });
}

async function verify() {
  await browser(async({call,js,goto,viewport,screenshot,listeners})=>{
    let checkoutCalls=0,marketingRequests=0;
    listeners.push(event=>{
      if(event.method!=="Network.requestWillBeSent")return;
      const {url}=event.params.request;
      if(url.includes("/api/checkout/"))checkoutCalls++;
      if(/connect\.facebook\.net|graph\.facebook\.com|googletagmanager|analytics\.tiktok/.test(url))marketingRequests++;
    });
    await setup(call,listeners);
    const visit=(route,selector)=>goto(origin+"/it"+route,selector);
    const selectorValue=(selector)=>JSON.stringify(selector);
    const ready=(selector)=>until(()=>js(`document.querySelector(${selectorValue(selector)})?.textContent.includes("€")`),selector);
    const press=(selector)=>js(`document.querySelector(${selectorValue(selector)}).click()`);
    const drawer="#storefront-cart";
    const close=()=>press(drawer+' button[aria-label="Chiudi carrello"]');
    const select=(key,value)=>js(`(()=>{const element=document.querySelector(${selectorValue(key)});element.value=${JSON.stringify(value)};element.dispatchEvent(new Event("change",{bubbles:true}));})()`);
    const snapshot=async file=>{if(artifacts){fs.mkdirSync(artifacts,{recursive:true});await screenshot(path.join(artifacts,file+".jpg"));}};

    await viewport(1440,960);
    await visit("","#come-funziona [data-how-step]");
    assert.equal(await js(`document.querySelector("#premium-home-title").innerText.trim().replace(/\\s+/g," ")`),"Il prossimo colpo di scena.");
    assert.equal(await js(`document.querySelectorAll("#come-funziona [data-how-step]").length`),4);
    assert.doesNotMatch(await js(`document.querySelector("#come-funziona").textContent`),oldOffer);
    assert.deepEqual(await js(`[...document.querySelectorAll('[data-how-step="1"] a')].map(a=>a.pathname)`),
      ["/it/kilomystery-box","/it/amazon-returns-box","/it/explorer-box"]);
    await js(`document.querySelector('[data-how-step="4"]').scrollIntoView({block:"center",behavior:"instant"})`);
    await until(()=>js(`document.querySelector('[data-how-step="4"]').dataset.active==="true" && !!document.querySelector('#come-funziona video')`),"step 4 video");
    await until(()=>js(`document.querySelector('#come-funziona video')?.currentTime>.15`),"video is playing");
    assert.equal(await js(`document.querySelector("#come-funziona canvas")===null`),true);
    await js(`document.querySelector('#come-funziona').scrollIntoView({block:"start",behavior:"instant"})`);
    await until(()=>js(`document.querySelector('[data-how-step="1"]').dataset.active==="true" && !document.querySelector('#come-funziona video')`),"scroll up restores step 1");
    await snapshot("come-funziona");
    await visit("/products","#esperienze");
    assert.equal(await js(`document.querySelectorAll("[data-catalog-line]").length`),3);
    assert.equal(await js(`document.querySelector("[data-catalog-line=postal] canvas")===null`),true);
    await js(`document.querySelector("#esperienze").scrollIntoView({block:"start",behavior:"instant"})`);
    const scene="[data-catalog-line=postal] figure";
    await press(scene+" button");
    await until(()=>js(`document.querySelector("${scene} [data-rendered-progress]")?.dataset.renderedProgress==="1.000"`),"light postal opening");
    assert.equal(await js(`document.querySelector("[data-catalog-line=postal] [data-journey]")===null`),true);
    await snapshot("catalogo-postale");
    for(const mode of ["returns","explorer","postal","all"]){
      await press(`[data-filter=${mode}]`);
      await until(()=>js(`document.querySelector('[data-filter=${mode}]').getAttribute('aria-pressed')==='true'`),mode);
      assert.equal(await js(`document.querySelectorAll("[data-catalog-line]").length`),mode==="all"?3:1);
    }

    await visit("/explorer-box","main form");
    await ready("[data-testid=experience-price]");
    await press('main form button[type="submit"]');
    await until(()=>js(`document.querySelector("${drawer}").open`),"Explorer cart");
    assert.match(await js(`document.querySelector("${drawer}").textContent`),/Explorer Edition/);
    assert.doesNotMatch(await js(`document.querySelector("${drawer}").textContent`),/extra/i);
    await close();

    await visit("/amazon-returns-box?format=XL","main form");
    await ready("[data-testid=experience-price]");
    assert.match(await js(`document.querySelector("[data-testid=experience-price]").textContent`),/199,90/);
    for(const [format,price] of [["S","49,90"],["M","99,90"]]){
      await press(`input[name=returns-format][value=${format}]`);
      await until(()=>js(`document.querySelector("[data-testid=experience-price]").textContent.includes("${price}")`),format);
    }
    await select("main form select","2");
    await press('main form button[type="submit"]');
    await until(()=>js(`document.querySelector("${drawer}").open`),"Returns cart");
    const beforePostal=await js(`document.querySelector("${drawer}").textContent`);
    assert.match(beforePostal,/Amazon Returns Box · M/);
    assert.doesNotMatch(beforePostal,/extra/i);
    await close();

    await visit("/kilomystery-box#buy-5","#prodotti");
    await until(()=>js(`document.querySelector('input[name=postal-weight]:checked')?.value==="5"`),"legacy variant anchor");
    await ready("[data-testid=showroom-price]");
    await press('#prodotti button[type="submit"]');
    await until(()=>js(`document.querySelector("${drawer}").open && /extra/i.test(document.querySelector("${drawer}").textContent)`),"Postal enables upsell");
    await press(drawer+' button[aria-label="Chiudi carrello"]');
    await visit("/cart","main h1");
    await until(()=>js(`document.querySelector("main").textContent.includes("KiloMystery Box · 5 kg")`),"mixed cart");
    assert.doesNotMatch(await js(`document.querySelector("main").textContent`),oldOffer);
    const saved=await js(`JSON.parse(localStorage.getItem("km-cart-v1"))`);
    assert.equal(saved.length,3);
    assert.equal(saved.filter(line=>line.weightKg===0).length,2);
    assert.equal(saved.find(item=>item.tier==="Amazon Returns").qty,2);
    assert.equal(saved.reduce((sum,row)=>sum+Math.round((row.price??row.weightKg*row.pricePerKg)*100)*row.qty,0),65220);
    if(offer)assert.deepEqual(saved.slice(0,2).map(item=>item.shopifyId),[offer.explorer.id,offer.returns.M.id]);
    await snapshot("carrello-misto");
    await js(`[...document.querySelectorAll("main button")].find(button=>/checkout|pagamento/i.test(button.textContent)).click()`);
    await until(()=>js(`document.querySelector("main").textContent.includes("pagamenti disattivati")`),"preview checkout guard");
    assert.equal(checkoutCalls,1);
    const mixedCart=()=>js(`JSON.parse(localStorage.getItem("km-cart-v1"))`);
    const extraButton=`[...document.querySelectorAll("main button")].find(button=>button.textContent.includes("Aggiungi 1 kg extra"))`;
    await until(()=>js(`!!(${extraButton})`),"live extra offer loaded");
    await js(`(${extraButton}).click()`);
    await until(async()=>(await mixedCart())?.some(item=>item.isUpsell),"postal extra added");
    await js(`[...document.querySelectorAll("main h2")].find(heading=>heading.textContent.includes("KiloMystery Box · 5 kg")).closest("div.flex-col").querySelector("button.text-rose-400").click()`);
    await until(async()=>{const lines=await mixedCart();return lines?.length===2&&lines.every(line=>!line.isUpsell&&line.weightKg===0);},"postal removal drops the extra while preserving the other two lines");

    for(const [lang,badge] of [["it","Novità"],["en","New"],["es","Novedad"],["fr","Nouveauté"],["de","Neu"]]){
      await goto(origin+`/${lang}/products`,"[data-filter]");
      assert.match(await js(`document.querySelector("[data-catalog-line=returns]").textContent`),new RegExp(badge));
      assert.match(await js(`document.querySelector("[data-catalog-line=explorer]").textContent`),expectedSize);
      assert.doesNotMatch(await js(`document.documentElement.textContent`),oldOffer);
      assert.doesNotMatch(await js(`document.querySelector('meta[name=description]').content`),oldOffer);
      await goto(origin+`/${lang}/amazon-returns-box`,"main form");
      assert.equal(await js(`document.querySelectorAll("input[name=returns-format]").length`),3);
      assert.doesNotMatch(await js(`document.querySelector("main").textContent`),/\b\d+\s*(?:cm|kg)\b/);
      await goto(origin+`/${lang}/faq`,"main");
      assert.match(await js(`document.querySelector("main").textContent`),expectedSize);
    }
    for(const route of ["","/products","/amazon-returns-box","/kilomystery-box","/explorer-box"]){
      await visit(route);
      for(const width of [320,375,390,430,768,1024,1440]){
        await viewport(width,900);
        await sleep(60);
        assert.ok(await js(`document.documentElement.scrollWidth<=document.documentElement.clientWidth+1`),`Overflow ${route} ${width}`);
      }
    }
    assert.equal(marketingRequests,0);
    console.log("PASS four scroll steps, three line links, click-only 3D catalog, all currencies/prices and mixed cart, postal-only extra, Preview checkout/analytics block, five languages and seven widths.");
  });
  await browser(async({call,js,goto,viewport,listeners})=>{
    await setup(call,listeners);
    await viewport(390,844);
    await goto(origin+"/it/amazon-returns-box","main form");
    await until(()=>js(`document.querySelector("[data-journey]").dataset.mode==="static"`),"no-WebGL fallback");
    await until(()=>js(`document.querySelector("[data-testid=experience-price]").textContent.includes("99,90")`),"initial Shopify price");
    await js(`document.querySelector("input[name=returns-format][value=S]").click()`);
    await until(()=>js(`document.querySelector("[data-testid=experience-price]").textContent.includes("49,90")`),"format selection without WebGL");
    console.log("PASS no-WebGL mobile and live price selection.");
  },["--disable-webgl","--disable-gpu"]);
}
verify().catch(error=>{console.error(error);process.exitCode=1;});
