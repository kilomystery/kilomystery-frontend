// Generates the surface artwork from the site's original KiloMystery logo.
import {mkdir} from "node:fs/promises";
import sharp from "sharp";

const root=new URL("../public/",import.meta.url);
const directory=new URL("amazon-returns/packaging/",root);
await mkdir(directory,{recursive:true});
const logo=await sharp(new URL("logo.svg",root).pathname,{density:192}).trim().png().toBuffer();
const art=async(name,width,height,background,details,logoPlacement)=>{
  const svg=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect width="100%" height="100%" fill="${background}"/>${details}</svg>`);
  const render=sharp(svg);
  if(logoPlacement){
    const {left,top,width}=logoPlacement;
    const ink=await sharp(logo).resize({width}).png().toBuffer();
    render.composite([{input:ink,left,top}]);
  }
  await render.webp({quality:92}).toFile(new URL(name+".webp",directory).pathname);
};

await art("postal-front",1024,512,"#35302c",`
  <g fill="#ddc4a0" text-anchor="middle">
    <text x="59" y="62" font-family="sans-serif" font-size="22" letter-spacing="4" opacity=".65">KM</text>
    <text x="512" y="321" font-family="Georgia,serif" font-size="181">?</text>
    <text x="512" y="371" font-family="sans-serif" font-size="32" letter-spacing="15">BOX</text>
    <path d="M135 408h754" fill="none" stroke="#ddc4a0" opacity=".4" stroke-width="2"/>
    <text x="512" y="451" font-family="sans-serif" font-size="21" letter-spacing="8" opacity=".7">THE UNEXPECTED INSIDE.</text>
  </g>`,{left:407,top:82,width:210});
await art("postal-side",768,512,"#262120",`
  <g text-anchor="middle" fill="#ddc4a0" font-family="sans-serif" font-weight="bold" font-size="38" letter-spacing="11" opacity=".64" transform="rotate(-90 384 256)">
    <text x="384" y="250">KILO</text><text x="384" y="302">MYSTERY</text>
  </g>`);
await art("postal-lid",1024,352,"#494036",`
  <text x="512" y="186" text-anchor="middle" font-family="sans-serif" font-size="24" letter-spacing="10" fill="#ddc4a0" opacity=".62">KILOMYSTERY / BOX</text>`);
await art("returns-front-neutral",1024,512,"#a97650","",{left:113,top:344,width:161});

await art("explorer-front",1024,512,"#201b26",`
  <defs><linearGradient id="violet"><stop stop-color="#6d32a0"/><stop offset="1" stop-color="#412761"/></linearGradient></defs>
  <path d="M0 430H1024V475H0Z" fill="url(#violet)"/>
  <path d="M775 355l213-208m-214 247 214-209" stroke="#9661ce" stroke-opacity=".25" stroke-width="2"/>
  <path d="M837 400h109m-47 16h47M76 98h90M951 101h-27v27" stroke="#badd4c" stroke-width="3" fill="none"/>
  <g font-family="sans-serif" fill="#f5ecdf">
    <text x="72" y="280" font-size="58" font-weight="bold" letter-spacing="3" textLength="606" lengthAdjust="spacingAndGlyphs">EXPLORER EDITION</text>
    <text x="77" y="323" font-size="25" font-weight="bold" letter-spacing="5">THE ULTIMATE EXPERIENCE</text>
    <text x="77" y="377" font-size="22" letter-spacing="6" fill="#d5e99d">EXPECT THE UNEXPECTED</text>
  </g>`,{left:75,top:128,width:304});
