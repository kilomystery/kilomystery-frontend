const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const {spawn}=require("node:child_process");
const WS=require("next/dist/compiled/ws");
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,detail="timeout") {
  for(let i=0;i<160;i++){try{const x=await fn();if(x)return x}catch{}await sleep(100)}
  throw Error(detail);
}
async function browser(work, additional=[]) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"km2-chrome-"));
  const chrome=spawn(process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",[
    "--headless=new","--no-first-run","--disable-background-networking","--remote-debugging-port=0",
    "--enable-unsafe-swiftshader",`--user-data-dir=${dir}`,...additional,"about:blank",
  ],{stdio:"ignore"});
  let ws;
  try {
    const page=await until(async()=> {
      const [port]=fs.readFileSync(path.join(dir,"DevToolsActivePort"),"utf8").split("\n");
      return (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(p=>p.type==="page");
    },"Chrome unavailable");
    ws=new WS(page.webSocketDebuggerUrl);
    await new Promise((resolve,reject)=>{ws.once("open",resolve);ws.once("error",reject)});
    const pending=new Map(), listeners=[];
    let id=0;
    ws.on("message",raw=>{const x=JSON.parse(raw);if(x.id)pending.get(x.id)?.(x);else listeners.forEach(handler=>handler(x));});
    const call=(method,params={})=>new Promise((resolve,reject)=>{
      const key=++id;
      const timer=setTimeout(()=>reject(Error(method)),20000);
      pending.set(key,r=>{pending.delete(key);clearTimeout(timer);if(r.error)reject(Error(r.error.message));else resolve(r.result)});
      ws.send(JSON.stringify({id:key,method,params}));
    });
    const js=async expression=>{
      const x=await call("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});
      if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description||"JavaScript");
      return x.result.value;
    };
    const goto=async(url,selector="main")=>{
      await call("Page.navigate",{url});
      await until(()=>js(`location.href===${JSON.stringify(url)}&&document.readyState!=="loading"&&!!document.querySelector(${JSON.stringify(selector)})`),url+" "+selector);
    };
    const viewport=(width,height)=>call("Emulation.setDeviceMetricsOverride",{width,height,screenWidth:width,screenHeight:height,deviceScaleFactor:1,mobile:width<768});
    const screenshot=async(file,full=false)=>{
      const size=await call("Page.getLayoutMetrics");
      const clip=full?{x:0,y:0,width:size.cssLayoutViewport.clientWidth,height:Math.min(6500,size.cssContentSize.height),scale:1}:undefined;
      const r=await call("Page.captureScreenshot",{format:"jpeg",quality:82,captureBeyondViewport:full,clip});
      fs.writeFileSync(file,Buffer.from(r.data,"base64"));
    };
    await call("Page.enable");
    await call("Network.enable");
    await call("Network.setBlockedURLs",{urls:["*googletagmanager*","*connect.facebook.net*","*analytics.tiktok.com*","*google-analytics.com*"]});
    await work({call,js,goto,viewport,screenshot,listeners});
  } finally {
    ws?.close(); chrome.kill();
    await Promise.race([new Promise(resolve=>chrome.once("exit",resolve)),sleep(1200)]);
    try { fs.rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100}); } catch {}
  }
}
module.exports={browser,until,sleep};
