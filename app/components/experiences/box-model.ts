import * as T from "three";

export type ModelKind = "returns" | "explorer";
export type SceneControls = { open: boolean; format: number; yaw: number; pitch: number; visible: boolean };
const clamp = T.MathUtils.clamp;
const ease = (value: number) => T.MathUtils.smoothstep(value, 0, 1);

export function mountBox(host: HTMLElement, context: WebGL2RenderingContext, kind: ModelKind, controls: SceneControls, onLost: () => void) {
  const mobile = matchMedia("(pointer: coarse)").matches;
  const scene = new T.Scene();
  const renderer = new T.WebGLRenderer({ canvas: context.canvas as HTMLCanvasElement, context, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.15 : 1.6));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.domElement.setAttribute("aria-hidden", "true");
  host.append(renderer.domElement);

  const camera = new T.PerspectiveCamera(32, 1, .1, 60);
  const model = new T.Group();
  scene.add(model);
  scene.add(new T.HemisphereLight(0xf1e5ff, 0x554056, 2.3));
  const light = new T.DirectionalLight(0xffe9d2, 2.65);
  light.position.set(-3, 7, 4);
  light.castShadow = true;
  light.shadow.mapSize.set(mobile ? 512 : 1024, mobile ? 512 : 1024);
  Object.assign(light.shadow.camera, { left:-5, right:5, top:5, bottom:-5, near:.1, far:18 });
  light.shadow.normalBias = .022;
  scene.add(light);
  const rim = new T.PointLight(0xad68ff, 30);
  rim.position.set(3, 2, -3);
  scene.add(rim);
  const floor = new T.Mesh(new T.PlaneGeometry(24, 24), new T.ShadowMaterial({ opacity: .45 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -.015;
  floor.receiveShadow = true;
  scene.add(floor);

  // Reproducible paper grain, shared by every carton face.
  const paper = document.createElement("canvas");
  paper.width = paper.height = 128;
  const ctx = paper.getContext("2d")!;
  const pixels = ctx.createImageData(128,128);
  let seed = 817;
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const shade = 216 + (seed >>> 27) - (i % 32 === 0 ? 12 : 0);
    pixels.data.set([shade, shade, shade, 255], i);
  }
  ctx.putImageData(pixels,0,0);
  const grain = new T.CanvasTexture(paper);
  grain.colorSpace = T.SRGBColorSpace;
  const material = (color: number, textured = true) => new T.MeshStandardMaterial({ color, roughness: .91, map: textured ? grain : null });
  const kraft = material(0xb77c48);
  const outer = kind === "explorer" ? material(0x25202b) : kraft;
  const tape = material(0x222020, false), lime = material(0xccea42, false);
  const violet = material(0x7651a4, false), seam = material(0x69492e);
  const interior = material(0x946537);
  const unit = new T.BoxGeometry(1, 1, 1);
  function carton(parent: T.Group, mat: T.Material, dimensions: [number,number,number], x=0,y=0,z=0) {
    const mesh = new T.Mesh(unit, mat);
    mesh.scale.set(...dimensions);
    mesh.position.set(x,y,z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  const w=3.05,d=2.12,h=1.45,t=.05;
  carton(model,interior,[w,.11,d],0,.065);
  for (const side of [-1,1]) {
    carton(model,outer,[w,h,t],0,h/2,side*d/2);
    carton(model,kraft,[w-.02,h-.04,.016],0,h/2,side*(d/2-.032));
    carton(model,outer,[t,h,d],side*w/2,h/2);
    carton(model,kraft,[.016,h-.04,d-.04],side*(w/2-.032),h/2);
    if (kind === "explorer") {
      carton(model,violet,[w,.19,.022],0,.38,side*(d/2+.035));
      carton(model,lime,[.075,h,.024],-.59,h/2,side*(d/2+.036));
    }
  }

  const leaves: { node:T.Group; axis:"x"|"z"; sign:number; delay:number }[] = [];
  for (const side of [-1,1]) {
    const broad = new T.Group(), short = new T.Group();
    broad.position.set(0,h,side*d/2);
    short.position.set(side*w/2,h-.035,0);
    carton(broad,outer,[w,.045,d/2],0,0,-side*d/4);
    carton(broad,kraft,[w-.025,.012,d/2-.025],0,-.027,-side*d/4);
    carton(broad,kind === "explorer" ? lime : tape,[.14,.013,d/2+.012],kind === "explorer" ? -.59 : .02,.031,-side*d/4);
    carton(short,kraft,[w*.32,.04,d-.03],-side*w*.16);
    model.add(broad,short);
    leaves.push({node:broad,axis:"x",sign:side,delay:side === 1 ? 0 : .085},
      {node:short,axis:"z",sign:-side,delay:side === 1 ? .16 : .21});
  }
  if(kind === "returns") carton(model,tape,[.14,.31,.014],.02,h-.145,d/2+.034);

  const retail = [material(0xded1c2),material(0x514750),material(0xa69abd),material(0x8d9c86)];
  const positions = [
    [-1.4,2.77,.27],[-.93,3.5,-.57],[-.44,2.61,-.78],
    [.49,3.37,-.47],[1.04,2.69,.27],[1.34,3.1,-.55],
  ];
  const pieces = positions.map(([x,y,z],index)=>{
    const object = new T.Group();
    const postal = kind === "explorer" && index < 3;
    const dims: [number,number,number] = index % 3 === 0 ? [.62,.55,.47] : index % 3 === 1 ? [.72,.31,.46] : [.5,.64,.39];
    const mat = retail[index % retail.length];
    if(!postal && (index===3 || index===4)) {
      const body = new T.Mesh(new T.CapsuleGeometry(.18,.33,5,10), mat);
      body.rotation.z=Math.PI/2;
      body.scale.z=.64;
      body.castShadow=body.receiveShadow=true;
      object.add(body);
      carton(object,tape,[.37,.037,.014],0,0,.117);
    } else {
      carton(object, postal ? kraft : mat,dims);
    }
    if(postal) {
      carton(object,seam,[.10,.014,dims[2]+.01],0,dims[1]/2+.009);
      carton(object,retail[0],[.25,.13,.009],-.10,.06,dims[2]/2+.008);
    } else if(index!==3 && index!==4) {
      carton(object,index % 2 ? violet : tape,[dims[0]*.8,.045,.012],0,-dims[1]*.27,dims[2]/2+.01);
      carton(object,retail[0],[dims[0]*.60,.012,.16],0,dims[1]/2+.008,.04);
    }
    model.add(object);
    return { object, x,y,z,index };
  });

  let frame = 0, elapsed = 0, prior = 0, alive = true;
  let progress = controls.open ? 1 : 0;
  let scale = 1, height = 1, depth = 1, yaw = 0, pitch = 0;
  function resize() {
    if(!host.clientWidth || !host.clientHeight) return;
    renderer.setSize(host.clientWidth,host.clientHeight,false);
    camera.aspect = host.clientWidth / host.clientHeight;
    camera.updateProjectionMatrix();
    wake();
  }
  function paint(time: number) {
    frame = 0;
    if(!alive || !controls.visible || document.hidden) { prior = 0; return; }
    const delta = prior ? Math.min((time-prior)/1000,.04) : 1/60;
    prior = time;
    elapsed += delta;
    const target = controls.open ? 1 : 0;
    progress = T.MathUtils.damp(progress,target,3.25,delta);
    const size = kind === "explorer" ? 1.14 : [.83,1,1.15][controls.format] ?? 1;
    const targetHeight = kind === "explorer" ? 1.18 : [.72,1,1.24][controls.format] ?? 1;
    const targetDepth = kind === "explorer" ? 1.19 : [.82,1,1.18][controls.format] ?? 1;
    scale = T.MathUtils.damp(scale,size,6,delta);
    height = T.MathUtils.damp(height,targetHeight,6,delta);
    depth = T.MathUtils.damp(depth,targetDepth,6,delta);
    yaw = T.MathUtils.damp(yaw,controls.yaw,6,delta);
    pitch = T.MathUtils.damp(pitch,controls.pitch,6,delta);
    model.scale.set(scale,height,depth);
    model.rotation.set(pitch,-.19+yaw,0);
    leaves.forEach(({node,axis,sign,delay})=>{
      node.rotation[axis] = sign * 2.32 * ease((progress-delay)/.65);
    });
    pieces.forEach(({object,x,y,z,index})=>{
      const lift = ease((progress-.29-index*.018)/.63);
      const spread = ease((lift-.44)/.56);
      object.visible = lift > .015;
      object.position.set(x * (.54 + .46 * spread), .5 + (y-.5)*lift + Math.sin(elapsed*1.4+index)*.037*spread, z * (.54 + .46*spread));
      object.rotation.set(.13*spread*Math.sin(index+1),spread*(index-2.5)*.23,.19*spread*Math.cos(index));
    });
    const distance = (camera.aspect < 1.06 ? 1.13 : 1) * (1 - .065*progress) + (scale-1)*.36;
    camera.position.set(5.1*distance,4.4*distance,8.7*distance);
    camera.lookAt(0,1.12 + progress*.69,0);
    renderer.render(scene,camera);
    if(controls.open || Math.abs(progress-target)>.001 || Math.abs(scale-size)>.001 || Math.abs(height-targetHeight)>.001 || Math.abs(depth-targetDepth)>.001 ||
      Math.abs(yaw-controls.yaw)>.001 || Math.abs(pitch-controls.pitch)>.001) wake();
    else prior = 0;
  }
  function wake() {
    if(alive && controls.visible && !document.hidden && !frame) frame = requestAnimationFrame(paint);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  const lost = (event: Event) => { event.preventDefault(); onLost(); };
  renderer.domElement.addEventListener("webglcontextlost",lost);
  document.addEventListener("visibilitychange",wake);
  resize();
  return { wake, dispose() {
    alive = false;
    cancelAnimationFrame(frame);
    observer.disconnect();
    document.removeEventListener("visibilitychange",wake);
    renderer.domElement.removeEventListener("webglcontextlost",lost);
    const resources = new Set<T.Material | T.BufferGeometry>();
    scene.traverse(node=>{ if(node instanceof T.Mesh) { resources.add(node.geometry); resources.add(node.material); } });
    resources.forEach(resource=>resource.dispose());
    grain.dispose();
    light.shadow.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  } };
}
