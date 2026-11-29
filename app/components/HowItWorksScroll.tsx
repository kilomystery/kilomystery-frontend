"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Lang } from "@/i18n/lang";
import { BOX_WEIGHTS, RETURNS_VARIANTS } from "@/app/config/shopifyProducts";
import { sceneImages } from "./experiences/box-choreography";
import { lineNames, linePaths, orderedLines, experienceCopy } from "./experiences/copy";
import { MysteryPackage } from "./home/MysteryPackage";
import styles from "./how-it-works-scroll.module.css";

const messages = {
  it:{title:"Come funziona",step:"Passaggio",titles:["Scegli la tua esperienza","Scegli il formato","Ricevi la tua box","Vivi l’unboxing"],
    descriptions:["Pacchi postali non reclamati.","Mix casuale di resi Amazon non testati.","Pacchi postali e resi Amazon in un’unica box."],
    shipping:"Prepariamo e sigilliamo la tua box. Quando parte, puoi seguirla con il tracciamento.",
    packing:"Preparazione",dispatch:"Spedizione",opening:"Scopri come si apre ogni box.",open:"Scopri"},
  en:{title:"How it works",step:"Step",titles:["Choose your experience","Choose your format","Receive your box","Enjoy the unboxing"],
    descriptions:["Unclaimed postal parcels.","A random mix of untested Amazon returns.","Postal parcels and Amazon returns in one box."],
    shipping:"We pack and seal your box. Once it ships, you can follow its journey with tracking.",
    packing:"Packing",dispatch:"Dispatch",opening:"See how each box opens.",open:"Discover"},
  es:{title:"Cómo funciona",step:"Paso",titles:["Elige tu experiencia","Elige el formato","Recibe tu caja","Vive el unboxing"],
    descriptions:["Paquetes postales sin reclamar.","Mezcla aleatoria de devoluciones de Amazon sin probar.","Paquetes postales y devoluciones de Amazon en una caja."],
    shipping:"Preparamos y sellamos tu caja. Una vez enviada, puedes seguir el envío.",
    packing:"Preparación",dispatch:"Envío",opening:"Descubre cómo se abre cada caja.",open:"Descubre"},
  fr:{title:"Comment ça marche",step:"Étape",titles:["Choisis ton expérience","Choisis le format","Reçois ta box","Vis l’unboxing"],
    descriptions:["Colis postaux non réclamés.","Assortiment aléatoire de retours Amazon non testés.","Colis postaux et retours Amazon dans une seule box."],
    shipping:"Nous préparons et fermons ta box. Une fois expédiée, tu peux suivre sa livraison.",
    packing:"Préparation",dispatch:"Expédition",opening:"Découvre comment s’ouvre chaque box.",open:"Découvre"},
  de:{title:"So funktioniert’s",step:"Schritt",titles:["Wähle dein Erlebnis","Wähle das Format","Erhalte deine Box","Erlebe das Unboxing"],
    descriptions:["Nicht abgeholte Postpakete.","Zufällige Auswahl ungeprüfter Amazon-Retouren.","Postpakete und Amazon-Retouren in einer Box."],
    shipping:"Wir packen und versiegeln deine Box. Nach dem Versand kannst du die Sendung verfolgen.",
    packing:"Verpackung",dispatch:"Versand",opening:"Entdecke, wie sich jede Box öffnet.",open:"Entdecke"},
} satisfies Record<Lang,{title:string;step:string;titles:string[];descriptions:string[];shipping:string;packing:string;dispatch:string;opening:string;open:string}>;

export default function HowItWorksScroll({lang="it"}:{lang?:Lang}) {
  const t=messages[lang];
  const section=useRef<HTMLElement>(null);
  const steps=useRef<HTMLElement[]>([]);
  const video=useRef<HTMLVideoElement>(null);
  const [active,setActive]=useState(0);
  const [motion,setMotion]=useState(false);
  const [visible,setVisible]=useState(false);
  useEffect(()=>{
    const root=section.current;
    if (!root) return;
    const preference=matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion=()=>setMotion(!preference.matches);
    let frame=0;
    const update=()=>{
      frame=0;
      const rect=root.getBoundingClientRect(), cursor=window.innerHeight*.56;
      root.style.setProperty("--how-progress",String(Math.max(0,Math.min(1,(cursor-rect.top)/Math.max(1,rect.height)))));
      setActive(steps.current.reduce((current,node,index)=>node?.getBoundingClientRect().top<=cursor?index:current,0));
    };
    const schedule=()=>{if (!frame) frame=requestAnimationFrame(update);};
    const observer=new IntersectionObserver(([entry])=>{setVisible(entry.isIntersecting);schedule();});
    observer.observe(root);
    updateMotion();
    preference.addEventListener("change",updateMotion);
    window.addEventListener("scroll",schedule,{passive:true});
    window.addEventListener("resize",schedule);
    update();
    return ()=>{
      observer.disconnect();
      preference.removeEventListener("change",updateMotion);
      window.removeEventListener("scroll",schedule);
      window.removeEventListener("resize",schedule);
      cancelAnimationFrame(frame);
    };
  },[]);
  useEffect(()=>{
    const player=video.current;
    if (!player) return;
    if (visible&&active===3&&motion) {
      player.currentTime=0;
      void player.play().catch(()=>{});
    } else player.pause();
  },[active,motion,visible]);

  function phase(index:number,content:React.ReactNode) {
    return <article ref={node=>{if(node)steps.current[index]=node;}} data-how-step={index+1} data-active={active===index} className={styles.step}>
      <header><p>{t.step} {index+1}</p><h3>{t.titles[index]}</h3></header>
      {content}
    </article>;
  }

  return <section id="come-funziona" ref={section} className={styles.section} aria-labelledby="how-overview">
    <h2 id="how-overview">{t.title}</h2>
    <div className={styles.progress} aria-hidden="true"><span/></div>
    <div className={styles.timeline}>
      {phase(0,<div className={styles.miniCards}>
        {orderedLines.map((line,index)=><Link key={line} href={`/${lang}${linePaths[line]}`} className={styles.miniCard}>
          <Image src={sceneImages[line]} alt="" width={360} height={240} sizes="(max-width: 560px) 25vw, 300px"/>
          <div><strong>{lineNames[line]}</strong><p>{t.descriptions[index]}</p></div>
        </Link>)}
      </div>)}
      {phase(1,<dl className={styles.formats}>
        <div><dt>{lineNames.postal}</dt><dd>{BOX_WEIGHTS.map(kg=><span key={kg}>{kg} kg</span>)}</dd></div>
        <div><dt>{lineNames.returns}</dt><dd>{Object.keys(RETURNS_VARIANTS).map(format=><span key={format}>{format}</span>)}</dd></div>
        <div><dt>{lineNames.explorer}</dt><dd><span>{experienceCopy[lang].explorerFormat}</span></dd></div>
      </dl>)}
      {phase(2,<div>
        <div className={styles.shippingScene} aria-hidden="true">
          <div className={styles.shipLine}/><div className={styles.parcel}><MysteryPackage/></div><div className={styles.shipLabel}/>
        </div>
        <div className={styles.shippingLabels}><span>{t.packing}</span><span>{t.dispatch}</span></div>
        <p className={styles.description}>{t.shipping}</p>
      </div>)}
      {phase(3,<div className={styles.unboxing}>
        <div className={styles.motionScene}>
          {motion&&visible&&active===3?<video ref={video} muted playsInline preload="none" poster={sceneImages.explorer}
            src="/amazon-returns/explorer-opening-2.3.mp4" aria-hidden="true"/>:
            <Image src={sceneImages.explorer} alt="" width={600} height={400} sizes="(max-width: 700px) 95vw, 500px"/>}
        </div>
        <div className={styles.openLinks}><p>{t.opening}</p>
          {orderedLines.map(line=><Link key={line} href={`/${lang}${linePaths[line]}`}>{t.open} {lineNames[line]} <span aria-hidden="true">↗</span></Link>)}
        </div>
      </div>)}
    </div>
  </section>;
}
