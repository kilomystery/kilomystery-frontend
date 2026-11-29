/**
 * Original KiloMystery GLB meshes and synthetic packaging graphics.
 * Run with npm exec --yes --package gltfpack@0.25.0 -- node scripts/build-unboxing-assets.mjs
 */
import fs from "node:fs/promises";
import {execFileSync} from "node:child_process";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import sharp from "sharp";

globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend?.();
  }
};

const directory = new URL("../public/amazon-returns/models/", import.meta.url);
const material = (name, color, roughness=.66, metalness=0) =>
  new T.MeshStandardMaterial({name,color,roughness,metalness});
const matte = material("Graphite polymer",0x24252b,.49);
const satin = material("Satin graphite",0x3d4148,.39,.24);
const rubber = material("Soft black rubber",0x17191b,.85);
const textile = material("Acoustic weave",0x292930,.91);
const nickel = material("Brushed aluminum",0x9da9ac,.34,.69);
const polymer = material("Warm porcelain polymer",0xeae6db,.26);
const power = material("Eucalyptus anodized aluminum",0x657976,.38,.52);
const flax = material("Ivory fabric",0xd6c8ae,.96);
const candleSurface = material("Terracotta",0x935443,.61);
const wax = material("Ivory wax",0xf0dcb8,.85);
const paper = material("Recycled linen card",0xc29a6b,.88);
const darkerPaper = material("Corrugated card",0x97704a,.86);
const translucentTape = material("Satin clear packing tape",0xd3b891,.31);
const brownTape = material("Brown adhesive paper",0x8c5b36,.54);
const mailerWhite = material("Off-white polyethylene",0xdfdbcb,.48);
const mailerGray = material("Gray recycled polyethylene",0x747c83,.48);
const mailerBlack = material("Black polyethylene",0x313036,.49);
const violet = material("Violet retail stock",0x5e4174,.76);
const whiteCard = material("Off-white retail stock",0xcfc5b7,.81);
const led = material("Green status light",0xb9ed70,.33);
const ink = material("Synthetic parcel label",0xffffff,.74);
const retailArt = material("Original retail artwork",0xffffff,.73);
const signal = material("Electrical contact",0xc5a773,.4,.65);

const vec = (x,y,z) => new T.Vector3(x,y,z);
const object = name => Object.assign(new T.Group(),{name});

function mesh(target,geometry,surface,x=0,y=0,z=0,rx=0,ry=0,rz=0) {
  const out = new T.Mesh(geometry,surface);
  out.position.set(x,y,z);
  out.rotation.set(rx,ry,rz);
  target.add(out);
  return out;
}
function rounded(target,surface,w,h,d,r,x=0,y=0,z=0,rx=0,ry=0,rz=0,segments=2) {
  return mesh(target,new RoundedBoxGeometry(w,h,d,segments,Math.min(r,w*.49,h*.49,d*.49)),surface,x,y,z,rx,ry,rz);
}
function tube(target,surface,points,radius,segments=28,radial=7) {
  const curve = new T.CatmullRomCurve3(points.map(point=>vec(...point)));
  return mesh(target,new T.TubeGeometry(curve,segments,radius,radial,false),surface);
}
function ellipse(centerX,centerY,z,radiusX,radiusY,start=0,end=Math.PI*2,segments=26) {
  return Array.from({length:segments+1},(_,i)=>{
    const angle=T.MathUtils.lerp(start,end,i/segments);
    return [centerX+Math.cos(angle)*radiusX,centerY+Math.sin(angle)*radiusY,z];
  });
}
function disc(target,surface,radius,depth,x,y,z,scaleY=1) {
  const out=mesh(target,new T.CylinderGeometry(radius,radius,depth,24),surface,x,y,z,Math.PI/2);
  out.scale.z=scaleY;
  return out;
}
function topLabel(target,w,d,x,y,z) {
  return mesh(target,new T.PlaneGeometry(w,d),ink,x,y,z,-Math.PI/2);
}
function dented(w,h,d,r,seed,fold,amount=1) {
  const geometry=new RoundedBoxGeometry(w,h,d,4,r);
  const positions=geometry.getAttribute("position");
  for(let n=0;n<positions.count;n++) {
    const x=positions.getX(n),y=positions.getY(n),z=positions.getZ(n);
    const u=x/w,v=y/h,q=z/d;
    const edge=Math.pow(Math.max(Math.abs(u),Math.abs(q))*2,1.45);
    const wave=Math.sin(u*24 + q*11 + seed)*Math.sin(q*17-u*5)*.012;
    const crease=Math.exp(-((u+.42)*(u+.42)*80+(q-.30)*(q-.30)*35));
    positions.setXYZ(n,x+fold*.04*Math.sin(q*8+seed)*edge,
      y+amount*((wave+Math.cos(u*16+q*21)*.01)*edge-.072*crease)*Math.sign(y),
      z+fold*.024*Math.cos(u*14+q*4+seed)*edge);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function headphones() {
  const part=object("headphones");
  const arch=ellipse(0,.12,-.015,.375,.39,.10,Math.PI-.10,26);
  tube(part,satin,arch,.051,36,10);
  tube(part,rubber,ellipse(0,.127,.023,.323,.339,.38,Math.PI-.38,22),.049,32,9);
  for(const side of [-1,1]) {
    rounded(part,matte,.073,.19,.092,.022,side*.386,.143,0,0,0,side*.12);
    rounded(part,nickel,.040,.105,.024,.008,side*.385,.144,.042,0,0,side*.12);
    for(const z of [-.095,.105]) rounded(part,satin,.052,.135,.046,.016,side*.362,.018,z);
    const cup=object(side<0?"left-cup":"right-cup");
    cup.position.set(side*.315,-.104,.003);
    cup.rotation.x=.12;
    cup.rotation.y=side*.15;
    disc(cup,satin,.169,.083,0,0,0,1.27);
    disc(cup,matte,.151,.016,0,0,.050,1.23);
    disc(cup,textile,.111,.013,0,0,.063,1.28);
    tube(cup,rubber,ellipse(0,0,.073,.128,.158),.032,40,9);
    rounded(cup,satin,.061,.023,.019,.008,.063,-.164,.025);
    rounded(cup,rubber,.048,.017,.009,.004,-.059,-.169,.044);
    if(side>0) disc(cup,led,.009,.004,.096,-.142,.042);
    part.add(cup);
  }
  return part;
}
function earbuds() {
  const part=object("earbud-case");
  rounded(part,polymer,.50,.26,.29,.102,0,-.045,0);
  rounded(part,matte,.452,.013,.252,.006,0,.065,-.003);
  rounded(part,polymer,.497,.112,.284,.063,0,.129,-.004);
  rounded(part,nickel,.135,.026,.014,.006,0,.051,-.146);
  disc(part,led,.010,.005,0,.019,.147);
  rounded(part,matte,.082,.020,.006,.004,0,-.139,.098,-.65);
  return part;
}
function powerbank() {
  const part=object("powerbank");
  rounded(part,power,.49,.70,.169,.059,0,.025,0);
  rounded(part,satin,.456,.092,.157,.041,0,-.279,.002);
  for(const x of [-.123,.10]) {
    rounded(part,nickel,x<0?.135:.098,.055,.014,.012,x,-.27,.080);
    rounded(part,rubber,x<0?.112:.072,.034,.009,.010,x,-.27,.089);
    rounded(part,signal,.049,.009,.003,.001,x,-.276,.095);
  }
  for(let i=0;i<4;i++) disc(part,i<2?led:rubber,.009,.005,-.06+i*.037,.227,.087);
  rounded(part,power,.065,.132,.070,.019,.236,.129,0);
  return part;
}
function cable() {
  const part=object("braided-cable");
  const points=Array.from({length:66},(_,i)=>{
    const a=i/65*Math.PI*4.7,r=.12+i*.0028;
    return [Math.cos(a)*r,Math.sin(a)*r,-.022+i*.0008];
  });
  tube(part,flax,points,.023,76,7);
  for(const sign of [-1,1]){
    rounded(part,polymer,.087,.15,.069,.018,.18*sign,.16*sign,.04,0,0,-.62);
    rounded(part,nickel,.062,.055,.032,.009,.211*sign,.21*sign,.04,0,0,-.62);
    rounded(part,rubber,.042,.012,.012,.004,.222*sign,.225*sign,.056,0,0,-.62);
  }
  return part;
}
function candle() {
  const part=object("ribbed-candle");
  const profile=[[0,-.23],[.15,-.23],[.184,-.21],[.19,-.166],[.19,.155],[.18,.198],[.169,.202],[.156,.192],[.151,.160],[.151,.095],[0,.095]]
    .map(([x,y])=>new T.Vector2(x,y));
  mesh(part,new T.LatheGeometry(profile,36),candleSurface);
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12;
    rounded(part,candleSurface,.025,.282,.025,.011,Math.sin(a)*.185,-.008,Math.cos(a)*.185);
  }
  mesh(part,new T.CylinderGeometry(.151,.151,.009,28),wax,0,.147,0);
  rounded(part,rubber,.016,.054,.016,.007,0,.17,0,0,0,.17);
  return part;
}
function retailCarton() {
  const part=object("retail-carton");
  rounded(part,whiteCard,.52,.67,.24,.025);
  rounded(part,violet,.524,.089,.246,.013,0,-.282,.001);
  rounded(part,paper,.42,.011,.15,.005,0,.335,0);
  mesh(part,new T.PlaneGeometry(.456,.57),retailArt,0,.021,.124);
  rounded(part,violet,.006,.32,.105,.003,.263,.09,.012);
  return part;
}
function pouch() {
  const part=object("fabric-pouch");
  mesh(part,dented(.63,.23,.42,.104,2,.32,.22),flax);
  const stitch=Array.from({length:13},(_,i)=>[-.245+i*.04,.027+Math.cos(i*.34)*.016,.197]);
  tube(part,paper,stitch,.010,22);
  rounded(part,nickel,.05,.022,.072,.009,.257,.044,.208,0,.24);
  return part;
}
function parcel(name,w,h,d,seed) {
  const part=object(name);
  mesh(part,dented(w,h,d,.064,seed,.31,.45),seed===2?darkerPaper:paper);
  const tape=seed===2?brownTape:translucentTape;
  rounded(part,tape,w*.19,.013,d*.94,.006,-w*.135,h*.5+.009,0);
  rounded(part,tape,w*.19,h*.49,.008,.003,-w*.135,h*.245,d*.50+.007);
  rounded(part,darkerPaper,w*.94,.008,.012,.003,0,h*.49+.006,-d*.08);
  topLabel(part,w*.47,d*.48,w*.19,h*.50+.025,d*.012);
  mesh(part,new T.PlaneGeometry(w*.31,h*.48),ink,w*.19,0,d*.50+.013,0,0,-.05);
  return part;
}
function mailer(name,surface,w,d,seed) {
  const part=object(name);
  mesh(part,dented(w,.20,d,.097,seed,.87,1),surface);
  rounded(part,surface,w*.93,.029,.085,.014,0,-.014,d*.473,0,.05*seed,0);
  for(let x=-4;x<5;x++){
    const xx=x*w*.09;
    tube(part,surface,[[xx,-.008,d*.49],[xx+.017,.015,d*.349],[xx-.015,.04,d*.238]],.008,7,5);
  }
  topLabel(part,w*.43,d*.41,-.057,.125,-d*.08);
  return part;
}
function padded() {
  const part=object("padded-envelope");
  mesh(part,dented(.64,.147,.77,.070,13,.46,.44),paper);
  rounded(part,darkerPaper,.56,.012,.113,.006,0,.076,.278);
  topLabel(part,.29,.37,-.085,.095,-.057);
  return part;
}

function batch(part) {
  part.updateMatrixWorld(true);
  const groups=new Map();
  part.traverse(node=>{
    if(!node.isMesh) return;
    let geom=node.geometry.clone().applyMatrix4(node.matrixWorld);
    delete geom.attributes.color;
    if(!geom.index) geom=mergeVertices(geom);
    if(!groups.has(node.material)) groups.set(node.material,[]);
    groups.get(node.material).push(geom);
  });
  const out=object(part.name);
  for(const [surface, geometries] of groups) out.add(new T.Mesh(mergeGeometries(geometries),surface));
  return out;
}
function svg(body,w=256,h=192) {
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`);
}
const bars=Array.from({length:35},(_,i)=>`<rect x="${23+i*5.7}" y="121" width="${[2,4,3,1,2][i%5]}" height="${29+i%4}" fill="#2a2b2a"/>`).join("");
const routeLabel=await sharp(svg(`<rect width="256" height="192" rx="7" fill="#eae7d9"/><path d="M17 55H239M17 108H239" stroke="#817e75" stroke-width="2"/><path d="M162 16v25m14-25v25m16-25v25m21-25v25" stroke="#484842" stroke-width="5"/><text x="17" y="36" fill="#363633" font-family="sans-serif" font-weight="bold" font-size="20">DEMO / 042</text><text x="17" y="76" fill="#46443f" font-family="monospace" font-size="14">HUB X · LOT 0021</text><text x="17" y="96" fill="#46443f" font-family="monospace" font-size="10">FICTIONAL ROUTING LABEL</text>${bars}<text x="29" y="173" fill="#57544a" font-family="monospace" font-size="10">00 000 001 004 062 000</text>`)).png().toBuffer();
const packaging=await sharp(svg(`<rect width="256" height="256" fill="#dcd6ca"/><rect x="14" y="16" width="228" height="37" rx="3" fill="#635275"/><text x="33" y="43" font-family="sans-serif" fill="#f8f2e8" font-size="23" font-weight="bold">DAILY GOODS</text><g fill="none" stroke="#4b5858" stroke-width="6"><ellipse cx="124" cy="124" rx="53" ry="32"/><ellipse cx="128" cy="130" rx="36" ry="20"/><path d="M172 131q32 45-12 67h-37"/></g><path d="M26 210h80m-80 14h67m-67 14h89" stroke="#8a7d70" stroke-width="4"/><path d="M155 224h72" stroke="#635275" stroke-width="11"/>`,256,256)).png().toBuffer();
async function weave() {
  const size=64, data=Buffer.alloc(size*size*3);
  for(let i=0;i<size*size;i++) {
    const x=i%size,y=i>>6;
    const grain=189 + (((x*31+y*17)^(y*7+x*13))&27) + 12*Math.cos(x*Math.PI/2)*Math.cos(y*Math.PI/2);
    data.fill(Math.round(grain),i*3,i*3+3);
  }
  return sharp(data,{raw:{width:size,height:size,channels:3}}).png().toBuffer();
}
const fabricMap=await weave();
const textures=new Map([[ink.name,routeLabel],[retailArt.name,packaging],[textile.name,fabricMap],[flax.name,fabricMap],[paper.name,fabricMap],[darkerPaper.name,fabricMap]]);
const paddedBuffer=(value,byte=0)=>Buffer.concat([value,Buffer.alloc((4-value.length%4)%4,byte)]);
const chunk=(type,data)=>{
  const header=Buffer.alloc(8);
  header.writeUInt32LE(data.length,0);
  header.write(type,4);
  return Buffer.concat([header,data]);
};

// GLTFExporter creates geometry/PBR JSON and binary. Embed original PNG maps in
// the resulting GLB so the browser needs only one request per assortment.
function embedTextures(output) {
  const raw=Buffer.from(output), jsonLength=raw.readUInt32LE(12);
  const model=JSON.parse(raw.subarray(20,20+jsonLength).toString());
  const buffer=[raw.subarray(28+jsonLength)];
  model.images=[];
  model.textures=[];
  model.samplers=[{magFilter:9729,minFilter:9987,wrapS:33071,wrapT:33071}];
  let offset=buffer[0].length;
  const paths=new Map();
  for(const m of model.materials) {
    const image=textures.get(m.name);
    if(!image) continue;
    let index=paths.get(image);
    if(index===undefined) {
      const view=model.bufferViews.length;
      model.bufferViews.push({buffer:0,byteOffset:offset,byteLength:image.length});
      index=model.images.length;
      model.images.push({bufferView:view,mimeType:"image/png"});
      model.textures.push({source:index,sampler:0});
      paths.set(image,index);
      const segment=paddedBuffer(image);
      offset+=segment.length;
      buffer.push(segment);
    }
    m.pbrMetallicRoughness.baseColorTexture={index};
  }
  model.buffers[0].byteLength=offset;
  const chunks=Buffer.concat([chunk("JSON",paddedBuffer(Buffer.from(JSON.stringify(model)),32)),chunk("BIN\0",Buffer.concat(buffer))]);
  const header=Buffer.alloc(12);
  header.write("glTF");
  header.writeUInt32LE(2,4);
  header.writeUInt32LE(chunks.length+12,8);
  return Buffer.concat([header,chunks]);
}

async function write(name,parts) {
  const scene=new T.Scene();
  scene.add(...parts.map(batch));
  const result=await new GLTFExporter().parseAsync(scene,{binary:true});
  const scratch=await fs.mkdtemp(join(tmpdir(),"km-unboxing-"));
  try {
    const input=join(scratch,name);
    await fs.writeFile(input,embedTextures(result));
    execFileSync("gltfpack",["-i",input,"-o",fileURLToPath(new URL(name,directory)),"-cc","-kn","-km","-si","0.77","-vn","10"],{stdio:"inherit"});
  } finally {
    await fs.rm(scratch,{recursive:true,force:true});
  }
}

await fs.mkdir(directory,{recursive:true});
await write("returns.glb",[headphones(),earbuds(),powerbank(),cable(),candle(),retailCarton(),pouch()]);
await write("postal.glb",[
  parcel("large-carton",.87,.54,.52,2),
  parcel("small-carton",.54,.38,.46,3),
  mailer("white-mailer",mailerWhite,.69,.49,4),
  mailer("gray-mailer",mailerGray,.69,.48,7),
  mailer("black-mailer",mailerBlack,.56,.45,9),
  padded(),
]);
