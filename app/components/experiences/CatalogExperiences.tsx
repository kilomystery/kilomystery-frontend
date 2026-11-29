"use client";

import { useEffect, useState } from "react";
import type { Lang } from "@/i18n/lang";
import { BOX_WEIGHTS } from "@/app/config/shopifyProducts";
import type { ShowroomVariant } from "../home/types";
import { returnsCopy, returnsFormats } from "../returns/copy";
import { experienceCopy, explorerPreviewDimensions, explorerPrice, lineCopy, lineNames, linePaths, money, orderedLines, type Line } from "./copy";
import { Action, LineMedia } from "./ExperienceSections";
import styles from "./experience.module.css";

export function CatalogExperiences({lang,variants,postal}:{lang:Lang;variants:ShowroomVariant[];postal:React.ReactNode}) {
  const t=experienceCopy[lang];
  const [filter,setFilter]=useState<Line|"all">("all");
  const [weight,setWeight]=useState<number>(1);
  const [format,setFormat]=useState("M");
  useEffect(()=>{
    const update=()=>{
      const hash=location.hash;
      if(hash==="#explorer-box")setFilter("explorer");
      else if(hash==="#prodotti"||hash.startsWith("#buy-"))setFilter(previous=>previous==="all"?"all":"postal");
    };
    update();
    window.addEventListener("hashchange",update);
    return ()=>window.removeEventListener("hashchange",update);
  },[]);
  const filters=["all",...orderedLines] as const;
  const chosen=variants.find(v=>v.kg===weight);
  const chosenFormat=returnsFormats.find(v=>v.id===format) ?? returnsFormats[1];
  return <section id="esperienze" className={styles.catalog} aria-label={t.catalog}>
    <fieldset className={styles.filters}>
      <legend>{t.catalog}</legend>
      {filters.map((key,i)=><button type="button" key={key} data-filter={key} aria-pressed={filter===key} onClick={()=>setFilter(key)}>{i===0?t.all:t.filters[i-1]}</button>)}
    </fieldset>
    <div className={styles.catalogCards}>
      {orderedLines.filter(line=>filter==="all"||filter===line).map(line=>{
        const detail=lineCopy(lang,line);
        const path=`/${lang}${linePaths[line]}`;
        const href=line==="postal"?`${path}#buy-${weight}`:line==="returns"?`${path}?format=${format}`:path;
        return <article key={line} data-catalog-line={line} id={line==="explorer"?"explorer-box":undefined} className={styles.catalogCard} data-line={line}>
          <div className={styles.cardMedia}><LineMedia line={line}/></div>
          <div className={styles.cardCopy}>
            <p className={styles.kicker}>{detail.tag}</p>
            <h2>{lineNames[line]}</h2>
            <p>{detail.description}</p>
            <div className={styles.cardOptions}>
              {line==="postal" && <label>{t.weight}<select value={weight} onChange={e=>setWeight(Number(e.target.value))}>
                {BOX_WEIGHTS.map(kg=><option value={kg} key={kg}>{kg} kg</option>)}
              </select></label>}
              {line==="returns" && <label>{returnsCopy[lang].formats}<select value={format} onChange={e=>setFormat(e.target.value)}>
                {returnsFormats.map(row=><option key={row.id} value={row.id}>{row.id} · {money(lang,row.cents)}</option>)}
              </select></label>}
              {line==="explorer" && <span>{explorerPreviewDimensions(lang)}</span>}
              <strong aria-live="polite">{line==="explorer"?money(lang,explorerPrice):line==="returns"?money(lang,chosenFormat.cents):chosen?money(lang,Math.round(chosen.price*100)):"—"}</strong>
            </div>
            <Action href={href}>{detail.link}</Action>
          </div>
        </article>;
      })}
    </div>
    <div hidden={filter!=="postal"&&filter!=="all"}>{postal}</div>
  </section>;
}
