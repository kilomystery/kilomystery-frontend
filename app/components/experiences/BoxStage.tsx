"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { Lang } from "@/i18n/lang";
import { experienceCopy } from "./copy";
import type { ModelKind, SceneControls } from "./box-model";
import styles from "./experience.module.css";

type StageProps = { kind: ModelKind; lang: Lang; format?: number; auto?: boolean };

export function BoxStage({kind,lang,format=1,auto=false}:StageProps) {
  const copy = experienceCopy[lang];
  const [open,setOpen] = useState(false);
  const [ready,setReady] = useState(false);
  const area = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const wake = useRef<() => void>(()=>{});
  const controls = useRef<SceneControls>({open:false,format,yaw:0,pitch:0,visible:false});
  const touched = useRef(false);
  const touchStart = useRef<number|null>(null);

  useEffect(()=>{
    controls.current.format = format;
    controls.current.open = open;
    wake.current();
  },[open,format]);

  useEffect(()=>{
    const target = area.current, host = canvas.current;
    if(!target || !host) return;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    let disposed = false, pending = false, unavailable = false;
    let model: ReturnType<typeof import("./box-model")["mountBox"]> | undefined;
    const start = async () => {
      if(disposed || media.matches || pending || model || unavailable) return;
      const canvasElement = document.createElement("canvas");
      const mobile = matchMedia("(pointer: coarse)").matches;
      const context = canvasElement.getContext("webgl2", { alpha:true, antialias:!mobile, powerPreference:"low-power", failIfMajorPerformanceCaveat:mobile });
      if(!context) { unavailable=true; return; }
      pending = true;
      try {
        const {mountBox} = await import("./box-model");
        if(disposed || media.matches) { context.getExtension("WEBGL_lose_context")?.loseContext(); return; }
        model = mountBox(host,context,kind,controls.current,()=>{
          unavailable = true;
          setReady(false);
          requestAnimationFrame(()=>{model?.dispose();model=undefined;});
        });
        wake.current = model.wake;
        setReady(true);
      } catch { context.getExtension("WEBGL_lose_context")?.loseContext(); unavailable=true; setReady(false); }
      finally { pending=false; }
    };
    const watcher = new IntersectionObserver(([entry])=>{
      controls.current.visible = entry.isIntersecting;
      if(entry.isIntersecting) {
        void start();
        if(auto && window.scrollY > 240 && !touched.current && !media.matches) {
          touched.current = true;
          setOpen(true);
        }
        wake.current();
      }
    },{threshold:.13});
    watcher.observe(target);
    const preference = () => {
      if(media.matches) {
        model?.dispose(); model=undefined; setReady(false);
      } else if(controls.current.visible) void start();
    };
    media.addEventListener("change",preference);
    return ()=>{
      disposed=true;
      watcher.disconnect();
      media.removeEventListener("change",preference);
      model?.dispose();
      wake.current=()=>{};
    };
  },[auto,kind]);

  return <figure className={styles.stageFigure}>
    <div ref={area} className={styles.stage} data-kind={kind} data-open={open} data-engine={ready?"webgl":"fallback"}
      onPointerDown={event=>{if(event.pointerType==="touch")touchStart.current=event.clientX;}}
      onPointerUp={()=>{touchStart.current=null;}}
      onPointerCancel={()=>{touchStart.current=null;}}
      onPointerMove={event=>{
        const bounds=event.currentTarget.getBoundingClientRect();
        if(event.pointerType==="touch"){
          if(touchStart.current===null)return;
          controls.current.yaw=Math.max(-.28,Math.min(.28,(event.clientX-touchStart.current)/220));
        } else {
          controls.current.yaw=((event.clientX-bounds.left)/bounds.width-.5)*.5;
          controls.current.pitch=((event.clientY-bounds.top)/bounds.height-.5)*.1;
        }
        wake.current();
      }}
      onPointerLeave={()=>{controls.current.yaw=0; controls.current.pitch=0; wake.current();}}>
      <Image className={styles.stagePhoto} src={`/amazon-returns/${kind==="returns"?"kraft":"explorer"}.webp`}
        width={1200} height={800} alt="" sizes="(max-width: 800px) 92vw, 620px" />
      <div className={styles.canvas} ref={canvas}/>
      <button type="button" className={styles.stageButton} aria-pressed={open} onClick={()=>{
        touched.current=true; setOpen(value=>!value);
      }}><span aria-hidden="true">{open?"−":"+"}</span>{open?copy.close:copy.open}</button>
    </div>
    <figcaption>{copy.illustrative}</figcaption>
  </figure>;
}
