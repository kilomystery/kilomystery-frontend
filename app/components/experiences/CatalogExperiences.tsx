"use client";

import { useEffect, useState } from "react";
import type { Lang } from "@/i18n/lang";
import { BOX_WEIGHTS, type ReturnsFormat } from "@/app/config/shopifyProducts";
import type { ShowroomVariant } from "../home/types";
import { returnsCopy, returnsFormats } from "../returns/copy";
import { commercialCopy, experienceCopy, explorerPreviewDimensions, lineCopy, lineNames, linePaths, money, orderedLines, type Line } from "./copy";
import { useCartOffers } from "../cart/ExtraKg";
import { BoxStage } from "./BoxStage";
import { Action, LineMedia } from "./ExperienceSections";
import styles from "./experience.module.css";

export function CatalogExperiences({lang,variants}:{lang:Lang;variants:ShowroomVariant[]}) {
  const t=experienceCopy[lang];
  const offers=useCartOffers();
  const [filter,setFilter]=useState<Line|"all">("all");
  const [weight,setWeight]=useState<number>(1);
  const [format,setFormat]=useState<ReturnsFormat>("M");
  useEffect(()=>{
    const update=()=>{
      const hash=location.hash;
      if(hash==="#explorer-box")setFilter("explorer");
      else if(hash==="#prodotti"||hash.startsWith("#buy-")) {
        setFilter("postal");
        const match=hash.match(/^#buy-(?:(?:standard|premium)-)?(1|2|3|5|10)$/);
        if (match) setWeight(Number(match[1]));
      }
    };
    update();
    window.addEventListener("hashchange",update);
    return ()=>window.removeEventListener("hashchange",update);
  },[]);
  const filters=["all",...orderedLines] as const;
  const chosen=variants.find(v=>v.kg===weight);

  return <section id="esperienze" className={styles.catalog} aria-label={t.catalog}>
    <span id="prodotti" className={styles.shopAnchor} aria-hidden="true"/>
    {BOX_WEIGHTS.flatMap(weight=>["","standard-","premium-"].map(prefix=><span key={prefix+weight} id={`buy-${prefix}${weight}`} className={styles.shopAnchor} aria-hidden="true"/>))}
    <fieldset className={styles.filters}>
      <legend>{t.catalog}</legend>
      {filters.map((key,i)=><button type="button" key={key} data-filter={key} aria-pressed={filter===key} onClick={()=>setFilter(key)}>{i===0?t.all:t.filters[i-1]}</button>)}
    </fieldset>
    <div className={styles.catalogCards}>
      {orderedLines.filter(line=>filter==="all"||filter===line).map(line=>{
        const detail=lineCopy(lang,line);
        const offer=line==="explorer"?offers?.explorer:line==="returns"?offers?.returns?.[format]:chosen;
        const path=`/${lang}${linePaths[line]}`;
        const href=line==="postal"?`${path}#buy-${weight}`:line==="returns"?`${path}?format=${format}`:path;
        return <article key={line} data-catalog-line={line} id={line==="explorer"?"explorer-box":undefined} className={styles.catalogCard} data-line={line}>
          {line==="postal"
            ? <div className={styles.catalogStage}><BoxStage lang={lang} kind="postal" onDemand/></div>
            : <div className={styles.cardMedia}><LineMedia line={line}/></div>}
          <div className={styles.cardCopy}>
            <p className={styles.kicker}>{detail.tag}{line!=="postal"&&<span className={styles.newBadge}>{commercialCopy[lang].new}</span>}</p>
            <h2>{lineNames[line]}</h2>
            <p>{detail.description}</p>
            <div className={styles.cardOptions}>
              {line==="postal" && <label>{t.weight}<select value={weight} onChange={e=>setWeight(Number(e.target.value))}>
                {BOX_WEIGHTS.map(kg=><option value={kg} key={kg}>{kg} kg</option>)}
              </select></label>}
              {line==="returns" && <label>{returnsCopy[lang].formats}<select value={format} onChange={e=>setFormat(e.target.value as ReturnsFormat)}>
                {returnsFormats.map(row=><option key={row.id} value={row.id}>{row.id}</option>)}
              </select></label>}
              {line==="explorer" && <span>{explorerPreviewDimensions(lang)}</span>}
              <strong aria-live="polite">{offer?money(lang,Math.round(offer.price*100)):"—"}</strong>
            </div>
            <Action href={href}>{detail.link}</Action>
          </div>
        </article>;
      })}
    </div>
    <p className={styles.catalogNote}>{t.illustrative}</p>
  </section>;
}
