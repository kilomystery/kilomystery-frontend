"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { Lang } from "@/i18n/lang";
import { BOX_WEIGHTS, type Kg, type ReturnsFormat } from "@/app/config/shopifyProducts";
import { cartOffers, type Offer } from "../cart/ExtraKg";
import { useCart, type CartItem } from "../cart/CartProvider";
import { trackAddToCart } from "@/app/lib/tracking";
import { useProductView } from "@/app/lib/tracking/useProductView";
import { SHOWROOM_COPY } from "../home/copy";
import type { ShowroomVariant } from "../home/types";
import { returnsCopy, returnsFormats } from "../returns/copy";
import { BoxStage } from "./BoxStage";
import { sceneImages } from "./box-choreography";
import { commercialCopy, experienceCopy, explorerPreviewDimensions, lineNames, money, type Line } from "./copy";
import styles from "./experience.module.css";

export async function postalOffers(): Promise<ShowroomVariant[]> {
  const response=await fetch("/api/showroom/catalog",{cache:"no-store",signal:AbortSignal.timeout(12000)});
  if (!response.ok) throw new Error("Postal catalog unavailable");
  const {variants}=await response.json();
  if (!Array.isArray(variants)) throw new Error("Postal catalog unavailable");
  return variants;
}

type Selection = { offer?:Offer; kg?:Kg; format?:ReturnsFormat };
function cartLine(kind:Line, selection:Selection, quantity:number):CartItem | undefined {
  const {offer,kg,format}=selection;
  if (!offer) return;
  const common={shopifyId:offer.id,qty:quantity,image:offer.image?.url};
  if (kg) return {...common,id:`Premium-${kg}`,tier:"Premium",title:`${lineNames.postal} · ${kg} kg`,weightKg:kg,pricePerKg:offer.price/kg};
  return {...common,id:`unit-${offer.id}`,tier:kind==="explorer"?"Explorer":"Amazon Returns",
    title:format?`${lineNames.returns} · ${format}`:lineNames.explorer,weightKg:0,pricePerKg:0,price:offer.price};
}

export function CommercialProduct({
  lang,kind,initialFormat="M",compact=false,deferCatalog=false,preview,
}:{
  lang:Lang;kind:Line;initialFormat?:ReturnsFormat;compact?:boolean;deferCatalog?:boolean;preview?:boolean;
}) {
  const t=experienceCopy[lang], c=commercialCopy[lang], labels=SHOWROOM_COPY[lang], returns=returnsCopy[lang];
  const {addItem}=useCart();
  const [kg,setKg]=useState<Kg>(1);
  const [format,setFormat]=useState<ReturnsFormat>(initialFormat);
  const [quantity,setQuantity]=useState(1);
  const [gallery,setGallery]=useState<"3d"|"illustration"|"shop">("3d");
  const [catalog,setCatalog]=useState<{postal?:ShowroomVariant[];offers?:Awaited<ReturnType<typeof cartOffers>>}>();
  const [failed,setFailed]=useState(false);
  const [attempt,setAttempt]=useState(0);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const area=useRef<HTMLElement>(null);
  const display=useRef<HTMLDivElement>(null);
  const formId=kind==="postal"?"prodotti":"box-selection";
  const formatIndex=returnsFormats.findIndex(row=>row.id===format);
  const offerFor=(source:typeof catalog):Selection=>{
    if (kind==="postal") return {kg,offer:source?.postal?.find(row=>row.kg===kg)};
    if (kind==="returns") return {format,offer:source?.offers?.returns?.[format]};
    return {offer:source?.offers?.explorer};
  };

  const selection=offerFor(catalog), offer=selection.offer;
  useProductView(cartLine(kind,selection,1),!preview,display);

  useEffect(()=>{
    if (kind!=="postal") return;
    const readHash=()=>{
      const match=location.hash.match(/^#buy-(?:(?:standard|premium)-)?(1|2|3|5|10)$/);
      if (match) setKg(Number(match[1]) as Kg);
    };
    readHash();
    window.addEventListener("hashchange",readHash);
    return ()=>window.removeEventListener("hashchange",readHash);
  },[kind]);

  useEffect(()=>{
    let alive=true, started=false;
    const refresh=async()=>{
      try {
        const data=kind==="postal"?{postal:await postalOffers()}:{offers:await cartOffers()};
        if (alive) {setCatalog(data);setFailed(false);}
      } catch { if (alive) setFailed(true); }
    };
    const start=()=>{if(!started){started=true;void refresh();}};
    const visit=()=>{if(started)void refresh();};
    const observer=deferCatalog && area.current
      ? new IntersectionObserver(([entry])=>{if(entry.isIntersecting){observer?.disconnect();start();}},{rootMargin:"400px"})
      : null;
    if (observer && area.current) observer.observe(area.current);
    else start();
    window.addEventListener("focus",visit);
    return ()=>{alive=false;observer?.disconnect();window.removeEventListener("focus",visit);};
  },[kind,deferCatalog,attempt]);

  async function add() {
    if (busy||failed||!offer?.available) return;
    setBusy(true);
    setNotice("");
    try {
      const data=kind==="postal"?{postal:await postalOffers()}:{offers:await cartOffers()};
      setCatalog(data);
      setFailed(false);
      const latest=offerFor(data);
      if (!latest.offer?.available || latest.offer.id!==offer.id || latest.offer.price!==offer.price) {
        setNotice(labels.changed);
        return;
      }
      const item=cartLine(kind,latest,quantity);
      if (!item) return;
      addItem(item);
      if (!preview) trackAddToCart(item,quantity);
      setNotice(labels.added);
    } catch {
      setFailed(true);
      setNotice(labels.error);
    } finally {setBusy(false);}
  }

  const lead=kind==="postal"?t.postal:kind==="returns"?returns.lead:t.explorer;
  const title=kind==="explorer"?t.explorerTitle:lineNames[kind];
  const selectedOption=kind==="postal"?`${kg} kg`:kind==="returns"?format:t.explorerFormat;
  const Hero=compact?"h2":"h1";
  return <section ref={area} className={styles.product} data-line={kind} data-presentation={compact?"compact":"full"}>
    <header className={styles.productTitle}>
      <p className={styles.kicker}>{kind==="explorer"?"Explorer Edition · The Ultimate Experience":kind==="returns"?"Amazon Returns Box · by KiloMystery":t.taglines[0]}
        {kind!=="postal"&&<span className={styles.newBadge}>{c.new}</span>}</p>
      <Hero>{title}</Hero>
      <p>{lead}</p>
    </header>
    {kind==="postal"&&BOX_WEIGHTS.flatMap(weight=>["","standard-","premium-"].map(prefix=>
      <span key={`${prefix}${weight}`} id={`buy-${prefix}${weight}`} className={styles.shopAnchor} aria-hidden="true"/>))}
    <div className={styles.gallery} ref={display}>
      {!compact&&<div className={`${styles.galleryActions} ${styles.galleryActionsTop}`}>
        <button type="button" aria-pressed={gallery==="3d"} onClick={()=>setGallery("3d")}>{t.view3d}</button>
        <button type="button" aria-pressed={gallery==="illustration"} onClick={()=>setGallery("illustration")}>{t.photo}</button>
        <button type="button" aria-pressed={gallery==="shop"} disabled={!offer?.image} onClick={()=>setGallery("shop")}>{c.shopPhoto}</button>
      </div>}
      {gallery!=="3d"?<figure className={styles.stageFigure}>
        <div className={styles.stage}><Image className={styles.galleryImage}
          src={gallery==="shop"&&offer?.image?offer.image.url:sceneImages[kind]} alt={offer?.image?.altText??lineNames[kind]}
          unoptimized={gallery==="shop"&&!!offer?.image} width={1200} height={800}
          sizes="(max-width: 790px) 92vw, 60vw"/></div><figcaption>{t.illustrative}</figcaption>
      </figure>:<BoxStage lang={lang} kind={kind} format={formatIndex} onDemand={compact} selection={compact?undefined:`#${formId}`}/>}
    </div>
    <form id={formId} className={styles.purchase} onSubmit={event=>{event.preventDefault();void add();}}>
      {preview&&<p className={styles.kicker}>{c.preview}</p>}
      <div className={styles.price} data-testid={kind==="postal"?"showroom-price":"experience-price"}>
        {offer?money(lang,Math.round(offer.price*100)):"—"}
      </div>
      {kind==="postal"&&offer&&<p>{money(lang,Math.round(offer.price*100/kg))} / kg</p>}
      {kind==="postal"&&<fieldset className={styles.formatOptions} disabled={busy}>
        <legend>{t.weight}</legend>
        {BOX_WEIGHTS.map(value=><label key={value} data-selected={value===kg}>
          <input type="radio" name="postal-weight" value={value} checked={value===kg}
            onChange={()=>{setKg(value);setNotice("");}}/>
          <strong>{value} kg</strong>
          <span>{catalog?.postal?.find(row=>row.kg===value)?.available===false?labels.sold:null}</span>
        </label>)}
      </fieldset>}
      {kind==="returns"&&<fieldset className={styles.formatOptions} disabled={busy}><legend>{returns.formats}</legend>
        {returnsFormats.map((row,index)=><label key={row.id} data-selected={row.id===format}>
          <input type="radio" name="returns-format" value={row.id} checked={row.id===format}
            onChange={()=>{setFormat(row.id);setNotice("");}}/>
          <span className={styles.miniPackage} data-size={index} aria-hidden="true"/>
          <strong>{row.id}</strong>
          <span>{catalog?.offers?.returns?.[row.id] ? money(lang,Math.round(catalog.offers.returns[row.id]!.price*100)) : "—"}</span>
          {row.id==="M"&&<small>{returns.recommended}</small>}
        </label>)}
      </fieldset>}
      {kind==="explorer"&&<p className={styles.bonus}><strong>{t.explorerFormat}</strong><br/>{explorerPreviewDimensions(lang)}</p>}
      <label className={styles.qty}>{t.quantity}<select value={quantity} onChange={event=>setQuantity(Number(event.target.value))} disabled={busy}>
        {Array.from({length:10},(_,index)=><option value={index+1} key={index+1}>{index+1}</option>)}
      </select></label>
      <div className={styles.purchaseBottom}>
        <p className={styles.total}><span>{t.selected} · {selectedOption}</span>
          <strong>{offer?money(lang,Math.round(offer.price*100)*quantity):"—"}</strong></p>
        <button type="submit" disabled={busy||failed||!offer?.available} className={styles.action}>
          {busy?labels.checking:failed?labels.error:!catalog?labels.loading:offer?.available?labels.add:labels.sold}<span aria-hidden="true">↗</span>
        </button>
        <p role="status">{notice}</p>
        {failed&&<button className="btn btn-ghost" type="button" onClick={()=>setAttempt(value=>value+1)}>{labels.retry}</button>}
      </div>
      {kind!=="postal"&&<p className={styles.conditions}>{kind==="explorer"?`${t.proportions} ${t.untested}`:t.untested}</p>}
      <p className={styles.conditions}><a href={`/${lang}/policy/shipping`}>{labels.shipping}</a> · <a href={`/${lang}/policy/returns`}>{c.returns}</a></p>
    </form>
  </section>;
}
