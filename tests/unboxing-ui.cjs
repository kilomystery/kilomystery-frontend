const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {browser,sleep,until}=require("./helpers/chrome-preview.cjs");

const origin=process.env.KM2_ORIGIN||"http://127.0.0.1:3210";
const artifacts=process.env.KM21_EVIDENCE_DIR;
const routes={
  postal:"/it/kilomystery-box",
  returns:"/it/amazon-returns-box",
  explorer:"/it/explorer-box",
};

const getTravel=`(() => {
  const rail=document.querySelector("[data-journey]");
  const figure=rail.querySelector("figure");
  const pin=parseFloat(getComputedStyle(figure).top);
  return {start:scrollY+rail.getBoundingClientRect().top-pin,travel:rail.offsetHeight-figure.offsetHeight,pin};
})()`;
const readProgress=`Number(document.querySelector("[data-rendered-progress]")?.dataset.renderedProgress)`;

async function run() {
  await browser(async({call,js,goto,viewport,screenshot,listeners})=>{
    let frames;
    listeners.push(event=>{
      if(event.method!=="Page.screencastFrame")return;
      const {data,metadata,sessionId}=event.params;
      if(frames) frames.push({data,time:metadata.timestamp});
      void call("Page.screencastFrameAck",{sessionId}).catch(()=>{});
    });
    await call("Page.addScriptToEvaluateOnNewDocument",{source:`
      localStorage.setItem("km-cookie-consent","reject");
      localStorage.setItem("km-newsletter-dismissed","1");
      document.cookie="km_cookie_consent=reject; Path=/";
    `});
    for(const [device,width,height] of [["desktop",1440,960],["mobile",390,844]]){
      await viewport(width,height);
      await call("Emulation.setTouchEmulationEnabled",{enabled:device==="mobile",maxTouchPoints:1});
      for(const [kind,route] of Object.entries(routes)){
        const filename=`${kind}-${device}`;
        await goto(origin+route,`[data-journey=${kind}]`);
        const {start:before}=await js(getTravel);
        await js(`scrollTo({top:${Math.max(0,before-65)},behavior:"instant"})`);
        await until(()=>js(`document.querySelector("[data-journey]").dataset.mode==="ready"`),`WebGL ${filename}`);
        const {start,travel,pin}=await js(getTravel);
        assert.ok(Number.isFinite(pin)&&travel>260,`Scroll distance ${filename}`);
        const move=async(progress,smooth=false)=>js(`scrollTo({top:${Math.round(start+travel*progress)},behavior:${JSON.stringify(smooth?"smooth":"instant")}})`);
        const expect=async progress=>until(async()=>Math.abs(await js(readProgress)-progress)<.016,`${filename} progress ${progress}`);
        await move(0);await expect(0);
        if(artifacts){
          await sleep(410);
          fs.mkdirSync(artifacts,{recursive:true});
          await screenshot(path.join(artifacts,filename+"-chiusa.jpg"));
        }
        await move(.25);await expect(.25);
        const keepCentered=await js(`document.querySelector("[data-journey] figure").getBoundingClientRect().top`);
        assert.ok(Math.abs(keepCentered-pin)<2,`Sticky position ${filename}: ${keepCentered} vs ${pin}`);
        await move(.67);await expect(.67);
        await move(1);await expect(1);
        assert.ok(await js(`document.querySelector("[data-journey] [data-box-toggle]").getAttribute("aria-pressed")==="true"`));
        if(artifacts)await screenshot(path.join(artifacts,filename+"-aperta.jpg"));
        await move(.55);await expect(.55);
        await move(0);await expect(0);
        assert.ok(await js(`document.querySelector("[data-journey] [data-box-toggle]").getAttribute("aria-pressed")==="false"`));
        if(artifacts){
          frames=[];
          await call("Page.startScreencast",{format:"jpeg",quality:80,maxWidth:width,maxHeight:height,everyNthFrame:2});
          await js(`new Promise(resolve=>{
            const startTime=performance.now();
            const position=time=>{
              const elapsed=time-startTime;
              const phase=elapsed<400?0:elapsed<2400?(elapsed-400)/2000:elapsed<3200?1:Math.max(0,1-(elapsed-3200)/1700);
              scrollTo({top:Math.round(${start}+${travel}*phase),behavior:"instant"});
              if(elapsed<5500) requestAnimationFrame(position); else resolve();
            };
            requestAnimationFrame(position);
          })`);
          await call("Page.stopScreencast");
          const recording=frames;
          frames=undefined;
          assert.ok(recording.length>=20,`Screencast frame count ${filename}: ${recording.length}`);
          const directory=path.join(artifacts,filename+"-frames");
          fs.mkdirSync(directory,{recursive:true});
          recording.forEach(({data},i)=>fs.writeFileSync(path.join(directory,`${i}.jpg`),Buffer.from(data,"base64")));
          const entries=recording.map(({time},i)=>{
            const next=recording[i+1]?.time;
            return `file '${i}.jpg'\nduration ${next?Math.max(.025,next-time):.4}`;
          });
          fs.writeFileSync(path.join(directory,"frames.txt"),entries.join("\n")+ `\nfile '${recording.length-1}.jpg'\n`);
        }
        const after=await js(`({width:document.documentElement.clientWidth,content:document.documentElement.scrollWidth})`);
        assert.ok(after.content<=after.width+1,`No horizontal overflow ${filename}`);
        console.log(`PASS ${filename}: sticky, progress 0 → .25 → .67 → 1 → .55 → 0.`);
      }
    }
    await goto(origin+routes.returns,"[data-journey]");
    const photoButton=`[...document.querySelectorAll("main button")].find(button=>button.textContent==="Vista illustrativa")`;
    await until(()=>js(`document.querySelector("[data-journey]").dataset.mode!=="pending" && (${photoButton})?.matches("button")`),"Illustration control after hydration");
    assert.equal(await js(`document.querySelector("main [data-illustration]")===null`),true);
    assert.deepEqual(await js(`[...document.querySelectorAll('main [data-view] button')].map(button=>button.textContent).slice(0,2)`),["Scena interattiva","Vista illustrativa"]);
    await js(`(${photoButton}).click()`);
    await until(()=>js(`document.querySelector("main [data-illustration]")?.naturalWidth>0`),"Illustration manually selected");
    await js(`[...document.querySelectorAll("main button")].find(button=>button.textContent==="Scena interattiva").click()`);
    assert.equal(await js(`document.querySelector("main [data-illustration]")===null`),true);

    for(const [width,height] of [[1440,960],[390,844]]){
      await viewport(width,height);
      await goto(origin+"/it","[data-journey=returns]");
      assert.equal(await js(`document.querySelectorAll("main [data-journey]").length`),3);
      assert.equal(await js(`document.querySelector("main [data-illustration]")===null`),true);
      for(const kind of ["returns","explorer","postal"]){
        const rail=JSON.stringify(`[data-journey=${kind}]`);
        await js(`document.querySelector(${rail}).scrollIntoView({block:"start",behavior:"instant"})`);
        await until(()=>js(`document.querySelector(${rail}).dataset.mode==="ready"`),`Home WebGL ${kind} ${width}`);
        const {start,travel}=await js(getTravel.replace('"[data-journey]"',rail));
        const progress=readProgress.replace('"[data-rendered-progress]"',JSON.stringify(`[data-journey=${kind}] [data-rendered-progress]`));
        for(const value of [0,1,0]){
          await js(`scrollTo({top:${Math.round(start+travel*value)},behavior:"instant"})`);
          await until(async()=>Math.abs(await js(progress)-value)<.02,`Home ${kind} ${width}: ${value}`);
        }
        const button=`[...document.querySelector(${rail}).querySelectorAll("button")].find(button=>button.textContent==="Vista illustrativa")`;
        await js(`(${button}).click()`);
        await until(()=>js(`document.querySelector(${rail}).querySelector("[data-illustration]")?.naturalWidth>0`),"Home illustration on request");
        await js(`document.querySelector(${rail}).querySelector("[data-view] button").click()`);
        console.log(`PASS homepage ${kind} ${width}: scroll reversibile e vista su richiesta.`);
      }
    }
    await goto(origin+"/it/products");
    assert.equal(await js(`document.querySelectorAll("[data-journey]").length`),0);
    await call("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]});
    await goto(origin+routes.returns,"[data-journey]");
    await until(()=>js(`document.querySelector("[data-journey]").dataset.mode==="static"`),"Reduced motion");
    assert.equal(await js(`document.querySelector("[data-journey] canvas")===null`),true);
    assert.equal(await js(`getComputedStyle(document.querySelector("[data-journey]"),"::after").height`),"0px");
  });
  await browser(async({js,goto,viewport,listeners})=>{
    let downloads=0;
    listeners.push(event=>{
      if(event.method==="Network.requestWillBeSent" && event.params.request.url.endsWith(".glb"))downloads++;
    });
    await viewport(390,844);
    await goto(origin+routes.explorer,"[data-journey]");
    await js(`document.querySelector("[data-journey]").scrollIntoView({block:"center",behavior:"instant"})`);
    await until(()=>js(`document.querySelector("[data-journey]").dataset.mode==="static"`),"WebGL fallback");
    assert.equal(downloads,0);
    assert.equal(await js(`document.querySelector("[data-journey] img")===null`),true);
    await js(`document.querySelector("[data-journey] figure button:nth-child(2)").click()`);
    await until(()=>js(`document.querySelector("[data-journey] [data-illustration]")?.naturalWidth>0`),"Static illustration on request");
    assert.equal(await js(`getComputedStyle(document.querySelector("[data-journey] figure")).position`),"static");
    console.log("PASS fallback statico, reduced motion, nessun GLB senza WebGL e nessuna sequenza scroll nel catalogo.");
  },["--disable-gpu","--disable-webgl"]);
}

run().catch(error=>{console.error(error);process.exitCode=1;});
