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
  auto?: boolean;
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

export function BoxStage({kind,lang,format=1,auto=false,selection,onDemand=false}: StageProps) {
  const copy=experienceCopy[lang];
  const [requested,setRequested]=useState(!onDemand);
  const [open,setOpen]=useState(false);
  const [status,setStatus]=useState<"pending"|"ready"|"static">("pending");
  const track=useRef<HTMLDivElement>(null);
  const figure=useRef<HTMLElement>(null);
  const area=useRef<HTMLDivElement>(null);
  const canvas=useRef<HTMLDivElement>(null);
  const wake=useRef<()=>void>(()=>{});
  const controls=useRef<SceneControls>({open:false,scrollProgress:null,format,yaw:0,pitch:0,visible:false});
  const touched=useRef(false);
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
      controls.current.visible=entry.isIntersecting;
      if (entry.isIntersecting) {
        void start();
        if (auto && !touched.current && !motion.matches && window.scrollY>240) {
          touched.current=true;
          controls.current.open=true;
          openRef.current=true;
          setOpen(true);
        }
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
  },[auto,kind,requested]);

  useEffect(()=>{
    const rail=track.current, pinned=figure.current;
    if (!selection || status!=="ready" || !rail || !pinned) return;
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
  },[selection,status]);

  function toggle() {
    setRequested(true);
    touched.current=true;
    overrideAt.current=window.scrollY;
    controls.current.scrollProgress=null;
    controls.current.open=!openRef.current;
    openRef.current=controls.current.open;
    track.current?.style.setProperty("--reveal",openRef.current?"1":"0");
    setOpen(openRef.current);
    wake.current();
  }

  const contents=<figure ref={figure} className={styles.stageFigure}>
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
      <Image className={styles.stagePhoto} src={sceneImages[kind]}
        width={1200} height={800} alt="" sizes="(max-width: 800px) 92vw, 680px"/>
      <div aria-hidden="true" className={styles.canvas} ref={canvas}/>
      <button type="button" className={styles.stageButton} aria-pressed={open} onClick={toggle}>
        <span aria-hidden="true">{open?"−":"+"}</span>{open?copy.close:copy.open}
      </button>
      {selection && status==="ready" && <div className={styles.revealLine} aria-hidden="true"/>}
    </div>
    <figcaption>
      {copy.illustrative}
      {selection && <span className={styles.journeyActions}>
        {status==="ready" && <span>{instructions[lang][0]}</span>}
        <a href={selection}>{instructions[lang][1]}</a>
      </span>}
    </figcaption>
  </figure>;
  return selection?<div className={styles.journey} ref={track} data-journey={kind} data-mode={status}>{contents}</div>:contents;
}
