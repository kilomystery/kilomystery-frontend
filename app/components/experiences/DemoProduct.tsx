"use client";

import Image from "next/image";
import { useState } from "react";
import type { Lang } from "@/i18n/lang";
import { returnsCopy, returnsFormats } from "../returns/copy";
import { VerifiedValue } from "./VerifiedValue";
import { BoxStage } from "./BoxStage";
import { sceneImages } from "./box-choreography";
import { experienceCopy, explorerPreviewDimensions, explorerPrice, lineNames, money } from "./copy";
import styles from "./experience.module.css";

type Format = (typeof returnsFormats)[number]["id"];

export function DemoProduct({lang,kind,initialFormat="M"}:{lang:Lang;kind:"returns"|"explorer";initialFormat?:Format}) {
  const t=experienceCopy[lang], copy=returnsCopy[lang];
  const [selected,setSelected]=useState<Format>(initialFormat);
  const [quantity,setQuantity]=useState(1);
  const [confirmed,setConfirmed]=useState(false);
  const [photo,setPhoto]=useState(false);
  const format=Math.max(0,returnsFormats.findIndex(row=>row.id===selected));
  const price=kind==="explorer"?explorerPrice:returnsFormats[format].cents;
  const title=kind==="explorer"?t.explorerTitle:lineNames.returns;
  return <section className={styles.product} data-line={kind}>
    <header className={styles.productTitle}>
      <p className={styles.kicker}>{kind==="explorer"?"Explorer Box · The Ultimate Experience":"Amazon Returns Box · by KiloMystery"}</p>
      <h1>{title}</h1>
      <p>{kind==="explorer"?t.explorer:copy.lead}</p>
    </header>
    <div className={styles.gallery}>
      <div className={`${styles.galleryActions} ${styles.galleryActionsTop}`}>
        <button type="button" aria-pressed={!photo} onClick={()=>setPhoto(false)}>{t.view3d}</button>
        <button type="button" aria-pressed={photo} onClick={()=>setPhoto(true)}>{t.photo}</button>
      </div>
      {photo?<figure className={styles.stageFigure}><div className={styles.stage}><Image className={styles.galleryImage}
        src={sceneImages[kind]} alt="" width={1200} height={800} sizes="(max-width: 790px) 92vw, 60vw"/></div><figcaption>{t.illustrative}</figcaption></figure>
        : <BoxStage lang={lang} kind={kind} format={format} selection="#box-selection"/>}
    </div>
    <form id="box-selection" className={styles.purchase} onSubmit={e=>{e.preventDefault();setConfirmed(true);}}>
      <p className={styles.kicker}>{t.previewLabel}</p>
      <div className={styles.price} data-testid="experience-price">{money(lang,price)}</div>
      {kind==="returns"?<fieldset className={styles.formatOptions}><legend>{copy.formats}</legend>
        {returnsFormats.map((row,index)=><label key={row.id} data-selected={row.id===selected}>
          <input type="radio" name="returns-format" value={row.id} checked={row.id===selected}
            onChange={()=>{setSelected(row.id);setConfirmed(false);}}/>
          <span className={styles.miniPackage} data-size={index} aria-hidden="true"/>
          <strong>{row.id}</strong><span>{money(lang,row.cents)}</span>
          {row.id==="M"&&<small>{copy.recommended}</small>}
        </label>)}
      </fieldset>:<p className={styles.bonus}><strong>{t.explorerFormat}</strong><br/>{explorerPreviewDimensions(lang)}</p>}
      <label className={styles.qty}>{t.quantity}<select value={quantity} onChange={e=>{setQuantity(Number(e.target.value));setConfirmed(false);}}>
        {Array.from({length:10},(_,i)=><option value={i+1} key={i+1}>{i+1}</option>)}
      </select></label>
      <div className={styles.purchaseBottom}>
        <p className={styles.total}><span>{t.selected}{kind==="returns"?` · ${selected}`:""}</span><strong>{money(lang,price*quantity)}</strong></p>
        <button type="submit" className={styles.action}>{t.demoAction}<span aria-hidden="true">↗</span></button>
        <p role="status">{confirmed?t.demoChoice:copy.noOrders}</p>
      </div>
      {kind==="returns" && <VerifiedValue lang={lang}/> }
      <p className={styles.conditions}>{kind==="explorer"?`${t.proportions} ${t.untested}`:t.untested}</p>
    </form>
  </section>;
}
