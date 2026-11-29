import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { explorerDimensions, outing, type ModelKind } from "./box-choreography";

export type { ModelKind } from "./box-choreography";

export type SceneControls = {
  open: boolean;
  scrollProgress: number | null;
  format: number;
  yaw: number;
  pitch: number;
  visible: boolean;
};

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const packagingDirectory="/amazon-returns/packaging";
const frontArtwork: Record<ModelKind,string> = {
  postal:"postal-front.webp",
  returns:"returns-front-neutral.webp",
  explorer:"explorer-front.webp",
};

async function loadArtwork(kind: ModelKind, signal: AbortSignal) {
  const names=[frontArtwork[kind],...(kind==="postal"?["postal-side.webp","postal-lid.webp"]:[])];
  const textureLoader=new T.TextureLoader();
  const results=await Promise.allSettled(names.map(name=>textureLoader.loadAsync(`${packagingDirectory}/${name}`)));
  const textures=results.flatMap(result=>result.status==="fulfilled"?[result.value]:[]);
  if (signal.aborted || textures.length!==names.length) {
    textures.forEach(texture=>texture.dispose());
    throw new Error("Packaging artwork is unavailable");
  }
  return textures;
}

async function loadContents(kind: ModelKind, signal: AbortSignal) {
  const sets = kind === "explorer" ? ["postal","returns"] : [kind === "postal" ? "postal" : "returns","postal"];
  const models = await Promise.all([...new Set(sets)].map(async (name) => {
    const response = await fetch(`/amazon-returns/models/${name}.glb`, { signal });
    if (!response.ok) throw new Error("Unboxing model unavailable");
    return (await loader.parseAsync(await response.arrayBuffer(), "/amazon-returns/models/")).scene;
  }));
  return models;
}

function unpackResources(root: T.Object3D, scene: T.Scene) {
  const resources = new Set<{ dispose: () => void }>();
  const images = new Set<ImageBitmap>();
  const collect = (node: T.Object3D) => {
    if (!(node instanceof T.Mesh)) return;
    resources.add(node.geometry);
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    for (const material of materials) {
      resources.add(material);
      for (const value of Object.values(material)) if (value instanceof T.Texture) {
        resources.add(value);
        if (typeof ImageBitmap !== "undefined" && value.image instanceof ImageBitmap) images.add(value.image);
      }
    }
  };
  root.traverse(collect);
  scene.traverse(collect);
  for (const resource of resources) resource.dispose();
  for (const image of images) image.close();
}

export async function mountBox(
  host: HTMLElement,
  context: WebGL2RenderingContext,
  kind: ModelKind,
  controls: SceneControls,
  signal: AbortSignal,
  onLost: () => void,
) {
  const source = new T.Group();
  const scene = new T.Scene();
  const [objects,artwork]=await Promise.allSettled([loadContents(kind,signal),loadArtwork(kind,signal)]);
  if (objects.status==="fulfilled") source.add(...objects.value);
  if (objects.status==="rejected" || artwork.status==="rejected") {
    unpackResources(source,scene);
    if (artwork.status==="fulfilled") artwork.value.forEach(texture=>texture.dispose());
    throw new Error("Unboxing assets are unavailable");
  }
  if (signal.aborted || context.isContextLost()) {
    unpackResources(source,scene);
    artwork.value.forEach(texture=>texture.dispose());
    throw new Error("Unboxing context no longer available");
  }
  const contents=outing[kind].map(placement=>{
    const asset=source.getObjectByName(placement.asset);
    if (!asset) {
      unpackResources(source,scene);
      artwork.value.forEach(texture=>texture.dispose());
      throw new Error(`Missing unboxing mesh ${placement.asset}`);
    }
    return {asset,placement};
  });
  const mobile = matchMedia("(pointer: coarse)").matches;
  const renderer = new T.WebGLRenderer({ canvas: context.canvas as HTMLCanvasElement, context, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.2 : 1.65));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.domElement.setAttribute("aria-hidden","true");
  host.append(renderer.domElement);

  const pmrem = new T.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room,.04,.1,60,{size:mobile?64:128});
  room.dispose();
  pmrem.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = .72;

  const camera = new T.PerspectiveCamera(31,1,.08,40);
  const model = new T.Group();
  scene.add(model);
  scene.add(new T.HemisphereLight(0xe6d9ff,0x625065,.6));
  const key = new T.DirectionalLight(0xffe8cf,2.05);
  key.position.set(-3,8.4,4.6);
  key.castShadow = true;
  key.shadow.mapSize.set(mobile ? 512 : 1024,mobile ? 512 : 1024);
  Object.assign(key.shadow.camera,{left:-4.5,right:4.5,top:4.5,bottom:-4.5,near:.1,far:16});
  key.shadow.normalBias = .019;
  key.shadow.bias = -.00016;
  key.shadow.radius = mobile ? 5.6 : 10;
  scene.add(key);
  const rim = new T.DirectionalLight(0xa85aff,1.46);
  rim.position.set(-3,2,-4);
  const accent = new T.DirectionalLight(0xc7f163,.82);
  accent.position.set(4,1.5,-2);
  scene.add(rim,accent);
  const floor = new T.Mesh(new T.PlaneGeometry(20,20),new T.ShadowMaterial({opacity:.24}));
  floor.rotation.x = -Math.PI/2;
  floor.position.y = -.026;
  floor.receiveShadow = true;
  scene.add(floor);
  const shadowCanvas=document.createElement("canvas");
  shadowCanvas.width=shadowCanvas.height=64;
  const shadowContext=shadowCanvas.getContext("2d")!;
  const shadowGradient=shadowContext.createRadialGradient(32,32,8,32,32,31);
  shadowGradient.addColorStop(0,"rgba(5,2,8,.86)");
  shadowGradient.addColorStop(.57,"rgba(5,2,8,.47)");
  shadowGradient.addColorStop(1,"rgba(5,2,8,0)");
  shadowContext.fillStyle=shadowGradient;
  shadowContext.fillRect(0,0,64,64);
  const contactTexture=new T.CanvasTexture(shadowCanvas);
  contactTexture.colorSpace=T.SRGBColorSpace;
  const contact=new T.Mesh(new T.PlaneGeometry(5.2,3.9),new T.MeshBasicMaterial({
    map:contactTexture,transparent:true,depthWrite:false,opacity:.69,toneMapped:false,
  }));
  contact.rotation.x=-Math.PI/2;
  contact.position.set(.14,-.022,.07);
  scene.add(contact);

  const paper = document.createElement("canvas");
  const textureSize=256;
  paper.width=paper.height=textureSize;
  const ctx = paper.getContext("2d")!;
  const pixels = ctx.createImageData(textureSize,textureSize);
  let seed = 817;
  for (let i=0;i<pixels.data.length;i+=4) {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0;
    const x=i/4%textureSize,y=Math.floor(i/(textureSize*4));
    const fiber=3*Math.sin(.32*x+.49*y)+2*Math.sin(x*1.18-y*.72);
    const shade=212+(seed>>>28)+fiber;
    pixels.data.set([shade,shade,shade,255],i);
  }
  ctx.putImageData(pixels,0,0);
  const grain = new T.CanvasTexture(paper);
  grain.colorSpace = T.SRGBColorSpace;
  grain.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(),4);
  const material = (color: number,roughness: number,textured=false) =>
    new T.MeshStandardMaterial({color,roughness,map:textured?grain:null,bumpMap:textured?grain:null,bumpScale:.008});
  const kraft = material(0xa97650,.87,true);
  const cutEdge = material(0x784c33,.87,true);
  const mixed = kind==="explorer";
  const outer = kind==="returns" ? kraft : material(mixed?0x201b26:0x35302c,.85,true);
  function print(texture: T.Texture) {
    texture.colorSpace=T.SRGBColorSpace;
    texture.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),8);
    return new T.MeshStandardMaterial({map:texture,roughness:.84,bumpMap:grain,bumpScale:.008});
  }
  const [front,sideInk,lidInk]=artwork.value.map(print);
  // BoxGeometry material groups are +X, -X, +Y, -Y, +Z, -Z.
  const frontSkin=[outer,outer,outer,outer,front,outer];
  const rightSkin=sideInk?[sideInk,outer,outer,outer,outer,outer]:outer;
  const leftSkin=sideInk?[outer,sideInk,outer,outer,outer,outer]:outer;
  const lidSkin=lidInk?[outer,outer,lidInk,outer,outer,outer]:outer;
  const seal = material(mixed ? 0xafd331 : kind==="postal" ? 0x39312a : 0x27242a,mixed?.62:.42,true);
  const violet = material(0x58308a,.64);
  const unit = new T.BoxGeometry(1,1,1);
  function carton(parent: T.Group,surface: T.Material | T.Material[],dims: [number,number,number],x=0,y=0,z=0) {
    const mesh = new T.Mesh(unit,surface);
    mesh.scale.set(...dims);
    mesh.position.set(x,y,z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  const [lengthCm,depthCm,heightCm]=explorerDimensions;
  const width=3.08;
  const depth=mixed ? width*depthCm/lengthCm : 2.10;
  const height=mixed ? width*heightCm/lengthCm : 1.41;
  const wall=.052;
  carton(model,cutEdge,[width,.105,depth],0,.045);
  for (const side of [-1,1]) {
    carton(model,side>0?frontSkin:outer,[width,height,wall],0,height/2,side*depth/2);
    carton(model,kraft,[width-.02,height-.043,.014],0,height/2,side*(depth/2-.034));
    carton(model,side>0?rightSkin:leftSkin,[wall,height,depth],side*width/2,height/2);
    carton(model,kraft,[.014,height-.043,depth-.04],side*(width/2-.034),height/2,0);
    if (mixed) {
      const stripeY=height*(1-452.5/512);
      if (side<0) carton(model,violet,[width,.134,.012],0,stripeY,side*(depth/2+.029));
      carton(model,violet,[.012,.134,depth],side*(width/2+.029),stripeY,0);
    }
  }

  const tapeX = kind==="returns" ? .04 : width*.29;
  const flaps: { group: T.Group; axis: "x"|"z"; sign: number; start: number; finish: number; angle: number }[] = [];
  const peels: { group: T.Group; sign: number }[] = [];
  for (const side of [-1,1]) {
    const broad = new T.Group(), short = new T.Group();
    broad.position.set(0,height,side*depth/2);
    short.position.set(side*width/2,height-.045,0);
    carton(broad,cutEdge,[width,.053,depth/2],0,0,-side*depth/4);
    carton(broad,side>0?lidSkin:outer,[width,.013,depth/2-.007],0,.029,-side*depth/4);
    carton(broad,kraft,[width,.013,depth/2-.006],0,-.029,-side*depth/4);
    carton(short,kraft,[width*.309,.045,depth-.035],-side*width*.154);
    const peel = new T.Group();
    const fixedTape=mixed ? depth/2*.66 : .69;
    const looseTape=mixed ? depth/2*.32 : .337;
    peel.position.set(tapeX,.043,-side*fixedTape);
    carton(broad,seal,[.12,.009,fixedTape],tapeX,.044,-side*fixedTape/2);
    carton(peel,seal,[.12,.009,looseTape],0,0,-side*looseTape/2);
    broad.add(peel);
    carton(model,seal,[.12,.32,.013],tapeX,height-.155,side*(depth/2+.032));
    model.add(broad,short);
    peels.push({group:peel,sign:side});
    flaps.push({group:broad,axis:"x",sign:side,start:side>0?.14:.19,finish:.49,angle:2.46},
      {group:short,axis:"z",sign:-side,start:side>0?.27:.32,finish:.56,angle:2.54});
  }

  const pieces=contents.map(({placement,asset})=>{
    const wrapper = new T.Group();
    wrapper.visible = false;
    const item = asset.clone(true);
    item.scale.multiplyScalar(placement.size);
    item.traverse(mesh => {
      if (mesh instanceof T.Mesh) mesh.castShadow = mesh.receiveShadow = true;
    });
    wrapper.add(item);
    model.add(wrapper);
    return {wrapper,...placement};
  });

  const ease = T.MathUtils.smoothstep;
  let frame = 0, prior = 0, alive = true;
  let progress = controls.scrollProgress ?? Number(controls.open);
  let scale = 1, yScale = 1, zScale = 1, yaw = 0, pitch = 0;
  function resize() {
    if (!host.clientWidth || !host.clientHeight) return;
    renderer.setSize(host.clientWidth,host.clientHeight,false);
    camera.aspect = host.clientWidth/host.clientHeight;
    camera.updateProjectionMatrix();
    wake();
  }

  function paint(time: number) {
    frame = 0;
    if (!alive || !controls.visible || document.hidden) { prior=0; return; }
    const delta = prior ? Math.min((time-prior)/1000,.05) : 1/60;
    prior = time;
    const target = controls.scrollProgress ?? Number(controls.open);
    progress = T.MathUtils.damp(progress,target,controls.scrollProgress===null?5:13,delta);
    if (Math.abs(progress-target)<.001) progress=target;
    const size = mixed ? 1.09 : kind==="postal" ? 1 : [.86,1,1.13][controls.format] ?? 1;
    const tall = mixed ? size : kind==="postal" ? 1 : [.75,1,1.14][controls.format] ?? 1;
    const deep = mixed ? size : kind==="postal" ? 1 : [.81,1,1.14][controls.format] ?? 1;
    scale=T.MathUtils.damp(scale,size,8,delta);
    yScale=T.MathUtils.damp(yScale,tall,8,delta);
    zScale=T.MathUtils.damp(zScale,deep,8,delta);
    yaw=T.MathUtils.damp(yaw,controls.yaw,7,delta);
    pitch=T.MathUtils.damp(pitch,controls.pitch,7,delta);
    model.scale.set(scale,yScale,zScale);
    contact.scale.set(scale,zScale,1);
    model.rotation.set(pitch,-.14+yaw,0);
    peels.forEach(({group,sign})=>{group.rotation.x=sign*1.8*ease(progress,.014,.235);});
    flaps.forEach(({group,axis,sign,start,finish,angle})=>{
      group.rotation[axis]=sign*angle*ease(progress,start,finish);
    });
    pieces.forEach(({wrapper,position,start,rotation,offset})=>{
      // Follow a vertical lane within the carton until the entire object is
      // above the flaps, then spread sideways into the final composition.
      const topOfLane=.726+offset*.44;
      const emerge=ease(progress,.425+offset,topOfLane);
      const spread=ease(progress,topOfLane,1);
      wrapper.visible=emerge>.01;
      const [x,y,z]=position;
      const safeHeight=2.65;
      wrapper.position.set(T.MathUtils.lerp(start[0],x,spread),
        T.MathUtils.lerp(.40,safeHeight,emerge)+(y-safeHeight)*spread,
        T.MathUtils.lerp(start[1]*(depth/2.10),z,spread));
      wrapper.rotation.set(rotation[0]*spread,rotation[1]*spread,rotation[2]*spread);
    });

    const approaching=1-.102*ease(progress,0,.44);
    const framing=ease(progress,.53,1);
    const aspectFit=Math.max(1,1.28/camera.aspect);
    const distance=(9.45*approaching+1.9*framing+(scale-1)*2.6)*aspectFit;
    const aim=1.04+1.12*framing;
    const angle=.47-.19*framing;
    camera.position.set(Math.sin(angle)*distance,aim+distance*(.285-.073*framing),Math.cos(angle)*distance);
    camera.lookAt(0,aim,0);
    renderer.render(scene,camera);
    host.dataset.renderedProgress=progress.toFixed(3);
    if (progress!==target || Math.abs(scale-size)>.001 || Math.abs(yScale-tall)>.001 ||
      Math.abs(zScale-deep)>.001 || Math.abs(yaw-controls.yaw)>.001 || Math.abs(pitch-controls.pitch)>.001) wake();
    else prior=0;
  }

  function wake() {
    if (alive && controls.visible && !document.hidden && !frame) frame=requestAnimationFrame(paint);
  }
  const observer=new ResizeObserver(resize);
  observer.observe(host);
  const lost=(event: Event)=>{event.preventDefault();onLost();};
  renderer.domElement.addEventListener("webglcontextlost",lost);
  document.addEventListener("visibilitychange",wake);
  resize();
  return {
    wake,
    dispose() {
      alive=false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener("visibilitychange",wake);
      renderer.domElement.removeEventListener("webglcontextlost",lost);
      unpackResources(source,scene);
      grain.dispose();
      environment.dispose();
      key.shadow.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
      delete host.dataset.renderedProgress;
    },
  };
}
