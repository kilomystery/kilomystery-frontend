"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { Lang } from "@/i18n/lang";
import { experienceCopy } from "./copy";
import { sceneImages, type ModelKind } from "./box-choreography";
import type { SceneControls } from "./box-model";
import styles from "./experience.module.css";

type StageProps = {
  kind: ModelKind;
  lang: Lang;
  format?: number;
  scroll?: boolean;
  gallery?: boolean;
  selection?: string;
  onDemand?: boolean;
};

const instructions = {
  it:["Scorri per aprire e torna su per richiudere","Vai alla selezione"],
  en:["Scroll down to open, back up to close","Go to selection"],
  es:["Desplázate hacia abajo para abrir y hacia arriba para cerrar","Ir a la selección"],
  fr:["Défilez vers le bas pour ouvrir et remontez pour refermer","Aller à la sélection"],
  de:["Zum Öffnen nach unten und zum Schließen nach oben scrollen","Zur Auswahl"],
} as const;

export function BoxStage({kind,lang,format=1,scroll=false,gallery=false,selection,onDemand=false}: StageProps) {
  const copy=experienceCopy[lang];
  const journey=scroll||!!selection;
  const [photo,setPhoto]=useState(false);
  const [requested,setRequested]=useState(!onDemand);
  const [open,setOpen]=useState(false);
  const [status,setStatus]=useState<"pending"|"ready"|"static">("pending");
  const track=useRef<HTMLDivElement>(null);
  const figure=useRef<HTMLElement>(null);
  const area=useRef<HTMLDivElement>(null);
  const canvas=useRef<HTMLDivElement>(null);
  const wake=useRef<()=>void>(()=>{});
  const controls=useRef<SceneControls>({open:false,scrollProgress:null,format,yaw:0,pitch:0,visible:false});
  const inView=useRef(false);
  const showingPhoto=useRef(false);
  const overrideAt=useRef<number|null>(null);
  const touchStart=useRef<number|null>(null);
  const openRef=useRef(false);

  useEffect(()=>{
    controls.current.format=format;
    wake.current();
  },[format]);

  useEffect(()=>{
    if (!requested) return;
    const target=area.current, host=canvas.current;
    if (!target || !host) return;
    const motion=matchMedia("(prefers-reduced-motion: reduce)");
    let disposed=false, unavailable=false;
    let request: AbortController | undefined;
    let model: Awaited<ReturnType<typeof import("./box-model")["mountBox"]>> | undefined;
    const start=async ()=>{
      if (disposed || motion.matches || request || model || unavailable) return;
      const mobile=matchMedia("(pointer: coarse)").matches;
      const context=document.createElement("canvas").getContext("webgl2",{
        alpha:true,antialias:true,powerPreference:"low-power",failIfMajorPerformanceCaveat:mobile,
      });
      if (!context) { unavailable=true;setStatus("static");return; }
      const controller=new AbortController();
      request=controller;
      try {
        const {mountBox}=await import("./box-model");
        if (controller.signal.aborted) return;
        const next=await mountBox(host,context,kind,controls.current,controller.signal,()=>{
          unavailable=true;
          setStatus("static");
          requestAnimationFrame(()=>{model?.dispose();model=undefined;wake.current=()=>{};});
        });
        if (controller.signal.aborted) { next.dispose();return; }
        model=next;
        wake.current=next.wake;
        setStatus("ready");
      } catch {
        if (!controller.signal.aborted) { unavailable=true;setStatus("static"); }
      } finally {
        if (!model) context.getExtension("WEBGL_lose_context")?.loseContext();
        if (request===controller) request=undefined;
        if (controller.signal.aborted && !motion.matches && controls.current.visible) void start();
      }
    };
    const watcher=new IntersectionObserver(([entry])=>{
      inView.current=entry.isIntersecting;
      controls.current.visible=entry.isIntersecting&&!showingPhoto.current;
      if (entry.isIntersecting) {
        void start();
        wake.current();
      }
    },{threshold:.09});
    watcher.observe(target);
    const preference=()=>{
      if (motion.matches) {
        request?.abort();
        model?.dispose();
        model=undefined;
        wake.current=()=>{};
        setStatus("static");
      } else if (controls.current.visible && !unavailable) {
        setStatus("pending");
        void start();
      }
    };
    if (motion.matches) preference();
    motion.addEventListener("change",preference);
    return ()=>{
      disposed=true;
      request?.abort();
      watcher.disconnect();
      motion.removeEventListener("change",preference);
      model?.dispose();
      wake.current=()=>{};
    };
  },[kind,requested]);

  useEffect(()=>{
    const rail=track.current, pinned=figure.current;
    if (!journey || status!=="ready" || !rail || !pinned) return;
    let frame=0;
    const readScroll=()=>{
      frame=0;
      if (overrideAt.current!==null && Math.abs(window.scrollY-overrideAt.current)<20) return;
      overrideAt.current=null;
      const pinTop=parseFloat(getComputedStyle(pinned).top)||0;
      const travel=rail.offsetHeight-pinned.offsetHeight;
      if (travel<=0) return;
      const progress=Math.max(0,Math.min(1,(pinTop-rail.getBoundingClientRect().top)/travel));
      controls.current.scrollProgress=progress;
      rail.style.setProperty("--reveal",String(progress));
      const revealed=progress>=.57;
      if (revealed!==openRef.current) {
        openRef.current=revealed;
        setOpen(revealed);
      }
      wake.current();
    };
    const schedule=()=>{if (!frame) frame=requestAnimationFrame(readScroll);};
    window.addEventListener("scroll",schedule,{passive:true});
    const resize=new ResizeObserver(schedule);
    resize.observe(rail);
    resize.observe(pinned);
    readScroll();
    return ()=>{
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener("scroll",schedule);
      controls.current.scrollProgress=null;
    };
  },[journey,status]);

  function showPhoto(value:boolean) {
    showingPhoto.current=value;
    controls.current.visible=inView.current&&!value;
    setPhoto(value);
    wake.current();
  }

  function toggle() {
    setRequested(true);
    overrideAt.current=window.scrollY;
    controls.current.scrollProgress=null;
    controls.current.open=!openRef.current;
    openRef.current=controls.current.open;
    track.current?.style.setProperty("--reveal",openRef.current?"1":"0");
    setOpen(openRef.current);
    wake.current();
  }

  const contents=<figure ref={figure} className={styles.stageFigure} data-view={photo?"illustration":"3d"}>
    {gallery&&<div className={`${styles.galleryActions} ${styles.galleryActionsTop}`}>
      <button type="button" aria-pressed={!photo} onClick={()=>showPhoto(false)}>{copy.view3d}</button>
      <button type="button" aria-pressed={photo} onClick={()=>showPhoto(true)}>{copy.photo}</button>
    </div>}
    <div ref={area} className={styles.stage} data-kind={kind} data-open={open} data-engine={status==="ready"?"webgl":"fallback"}
      onPointerDown={event=>{if (event.pointerType==="touch") touchStart.current=event.clientX;}}
      onPointerUp={()=>{touchStart.current=null;}}
      onPointerCancel={()=>{touchStart.current=null;}}
      onPointerMove={event=>{
        const bounds=event.currentTarget.getBoundingClientRect();
        if (event.pointerType==="touch") {
          if (touchStart.current===null) return;
          controls.current.yaw=Math.max(-.21,Math.min(.21,(event.clientX-touchStart.current)/210));
        } else {
          controls.current.yaw=((event.clientX-bounds.left)/bounds.width-.5)*.36;
          controls.current.pitch=((event.clientY-bounds.top)/bounds.height-.5)*.07;
        }
        wake.current();
      }}
      onPointerLeave={()=>{controls.current.yaw=0;controls.current.pitch=0;wake.current();}}>
      {!gallery&&<Image className={styles.stagePhoto} src={sceneImages[kind]}
        width={1200} height={800} alt="" sizes="(max-width: 800px) 92vw, 680px"/>}
      {gallery&&!photo&&status!=="ready"&&<span className={styles.closedPackage} aria-hidden="true"/>}
      <div aria-hidden="true" className={styles.canvas} style={photo?{visibility:"hidden"}:undefined} ref={canvas}/>
      {photo&&<Image className={styles.galleryImage} data-illustration src={sceneImages[kind]}
        width={1200} height={800} alt="" sizes="(max-width: 800px) 92vw, 680px"/>}
      {!photo&&(!gallery||status!=="static")&&<button type="button" data-box-toggle className={styles.stageButton} aria-pressed={open} onClick={toggle}>
        <span aria-hidden="true">{open?"−":"+"}</span>{open?copy.close:copy.open}
      </button>}
      {journey&&!photo&&status==="ready"&&<div className={styles.revealLine} aria-hidden="true"/>}
    </div>
    <figcaption>
      {copy.illustrative}
      {journey&&<span className={styles.journeyActions}>
        {status==="ready"&&<span style={photo?{visibility:"hidden"}:undefined}>{instructions[lang][0]}</span>}
        {selection&&<a href={selection}>{instructions[lang][1]}</a>}
      </span>}
    </figcaption>
  </figure>;
  return journey?<div className={styles.journey} ref={track} data-journey={kind} data-mode={status}>{contents}</div>:contents;
}
