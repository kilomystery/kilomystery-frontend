"use client";
/* eslint-disable @next/next/no-img-element -- Images are optimized by the authenticated A4 image endpoint. */
import { PoporamaA4PrintLink } from "@/app/components/PoporamaA4PrintLink";
import { Suspense, useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { jobRequest } from "@/app/lib/poporama-job-client";
import { a4Card, a4Identity, a4Search, a4Sort, a4ImageUrl, a4Money, a4PriceDate, type A4Article, type A4Data, type A4Job } from "@/app/lib/poporama-a4";
import { PoporamaStocklearRefresh } from "@/app/components/PoporamaStocklearRefresh";
import { PoporamaStocklearLinks } from "@/app/components/PoporamaStocklearLinks";
import { CANONICAL_SITE_URL } from "@/src/seo/site";

const empty:A4Data={online:{},manual:{}};
const button="rounded-lg border border-zinc-600 px-3 py-2 text-sm font-bold disabled:opacity-40";
const primary=button+" bg-yellow-400 text-zinc-950";
const input="w-full rounded border border-zinc-600 bg-zinc-950 p-2 text-white";

function Cards() {
  const {lang,handle}=useParams<{lang:string;handle:string}>();
  const query=useSearchParams();
  const focus=query.get("pp");
  const mode=query.get("modo");
  const base=`/${lang}/poporama-test/lotti/${encodeURIComponent(handle)}`;
  const api=`/api/poporama/schede-a4/${encodeURIComponent(handle)}`;
  const [articles,setArticles]=useState<A4Article[]>([]);
  const [data,setData]=useState<A4Data>(empty);
  const [job,setJob]=useState<A4Job|null>(null);
  const [selected,setSelected]=useState<string[]>([]);
  const [choose,setChoose]=useState<string|null>(null);
  const [search,setSearch]=useState("");
  const [status,setStatus]=useState("");
  const [error,setError]=useState("");
  const [pdf,setPdf]=useState<{done:number;total:number}|null>(null);
  const [busy,setBusy]=useState(false);
  const [ready,setReady]=useState(false);
  const [stocklear,setStocklear]=useState(false);

  const refresh=useCallback(async(signal?:AbortSignal)=>{
    const state=await jobRequest(api,undefined,signal);
    setData(state.data); setJob(state.job);
  },[api]);

  useEffect(()=>{
    const cancel=new AbortController();
    Promise.all([jobRequest(`/api/poporama/lotti/${encodeURIComponent(handle)}/articoli`,undefined,cancel.signal),refresh(cancel.signal)])
      .then(([lot])=>{
        setArticles(a4Sort(lot.articoli ?? []));
        setStocklear(lot.stocklear===true);
        if(focus) setChoose(focus);
        if(mode==="selezionate") {
          try { setSelected(JSON.parse(sessionStorage.getItem(`poporama-a4-selection:${handle}`) || "[]")); } catch {}
        }
      }).catch(e=>{ if(!cancel.signal.aborted) setError(e.message); })
      .finally(()=>{ if(!cancel.signal.aborted) setReady(true); });
    return ()=>cancel.abort();
  },[focus,handle,mode,refresh]);

  const running=!!job&&!job.done;
  useEffect(()=>{
    if(!running) return;
    const abort=new AbortController();
    let timer:number;
    const run=async()=>{
      try {
        const response=await jobRequest(api,{action:"step"},abort.signal);
        setJob(response.job);
        if(!response.job || response.job.done) { await refresh(abort.signal); return; }
      } catch(e) {
        if(abort.signal.aborted) return;
        const err=e as Error & {status?:number};
        if(err.status!==503) {setError(err.message); return;}
      }
      if(!abort.signal.aborted) timer=window.setTimeout(run,1300);
    };
    timer=window.setTimeout(run,800);
    return ()=>{window.clearTimeout(timer);abort.abort();};
  },[api,refresh,running]);

  const printable=useMemo(()=>articles.filter(article=>!data.manual[article.codicePP]?.parent),[articles,data]);
  const active=articles.find(article=>article.codicePP===choose);
  const card=active?a4Card(active,data):null;
  const filtered=printable.filter(article=>[article.codicePP,article.stocklear?.sku,article.ean,article.nomeProdotto,article.nomeOriginale]
    .some(term=>term?.toLowerCase().includes(search.trim().toLowerCase())));
  const selectedArticles=printable.filter(a=>selected.includes(a.codicePP));

  async function recover(retry=false) {
    setBusy(true);setError("");setStatus("");
    try {
      const source=retry && job ? printable.filter(a=>job.failed.includes(a.codicePP) || data.online[a4Identity(a.stocklear?.sku||"",a.ean,a.codicePP)]?.status!=="verified")
        : selectedArticles.length?selectedArticles:printable;
      const representatives=new Map<string,string>();
      for(const row of source) representatives.set(a4Identity(row.stocklear?.sku||"",row.ean,row.codicePP),row.codicePP);
      if(!representatives.size) throw new Error("Nessuna scheda da recuperare.");
      const result=await jobRequest(api,{action:"start",codes:[...representatives.values()],retry});
      setJob(result.job);
    } catch(e) {setError((e as Error).message);} finally {setBusy(false);}
  }
  async function makePdf(rows:A4Article[], print=false) {
    if(!rows.length) return;
    const popup=print?window.open("about:blank","_blank"):null;
    if(popup) popup.opener=null;
    setError("");setPdf({done:0,total:rows.length});
    try {
      const {buildA4Pdf}=await import("@/app/lib/poporama-a4-pdf");
      const bytes=await buildA4Pdf(rows.map(row=>a4Card(row,data)),
        pp=>`${CANONICAL_SITE_URL}/${lang}/poporama-test/articoli/${encodeURIComponent(pp)}`,
        done=>setPdf({done,total:rows.length}));
      const url=URL.createObjectURL(new Blob([Uint8Array.from(bytes)],{type:"application/pdf"}));
      if(popup) popup.location.href=url;
      else {
        const link=document.createElement("a");
        link.href=url;link.download=`POPORAMA_A4_${handle}.pdf`;link.click();
      }
      window.setTimeout(()=>URL.revokeObjectURL(url),120000);
      setStatus(print?"PDF pronto per la stampa.":"PDF generato.");
    } catch(e) {popup?.close();setError((e as Error).message);} finally {setPdf(null);}
  }

  async function manual(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(!active) return;
    const form=new FormData(event.currentTarget);
    const value=(key:string)=>String(form.get(key)||"").trim();
    const optional=(key:string)=>value(key)||undefined;
    const numeric=(key:string)=>value(key)?Number(value(key).replace(",",".")):undefined;
    const images=value("images").split("\n").map(i=>i.trim()).filter(Boolean);
    setBusy(true);setError("");setStatus("");
    try {
      const result=await jobRequest(api,{action:"manual",code:active.codicePP,value:{
        images:images.length?images:undefined,description:optional("description"),features:optional("features"),dimensions:optional("dimensions"),
        retail:numeric("retail"),onlinePrice:numeric("onlinePrice"),onlineSource:optional("onlineSource"),cartons:numeric("cartons"),parent:optional("parent"),
      }});
      setData(previous=>({...previous,manual:{...previous.manual,[active.codicePP]:result.manual}}));
      setStatus("Scheda aggiornata.");
    } catch(e) {setError((e as Error).message);} finally {setBusy(false);}
  }

  return <main className="mx-auto max-w-7xl space-y-5 p-4 text-white md:p-8">
    <a className="text-sm font-bold text-yellow-400" href={base}>← Torna al lotto</a>
    <h1 className="text-3xl font-black text-yellow-400">Schede prodotto A4</h1>
    <p className="text-zinc-300">Schede ordinate per SKU. I cartoni collegati compaiono sulla scheda dell’unità principale.</p>
    {stocklear && <details id="aggiorna-stocklear" className="rounded-lg border border-zinc-700 p-3">
      <summary className="cursor-pointer font-bold text-yellow-400">Recupera foto e link da un manifest già importato</summary>
      <PoporamaStocklearRefresh handle={handle} onUpdated={()=>{
        void jobRequest(`/api/poporama/lotti/${encodeURIComponent(handle)}/articoli`)
          .then(result=>setArticles(a4Sort(result.articoli || []))).catch(problem=>setError(problem.message));
      }} />
    </details>}
    <div className="flex flex-wrap gap-2">
      <button className={primary} autoFocus={mode==="recupero"} disabled={!ready||busy||running||!printable.length} onClick={()=>void recover()}>Recupera informazioni online</button>
      {job?.done && (job.failed.length>0 || job.fallback>0) && <button className={button} disabled={busy} onClick={()=>void recover(true)}>Riprova articoli non verificati</button>}
      <button className={button} autoFocus={mode==="selezionate" && ready} disabled={!selectedArticles.length||!!pdf} onClick={()=>void makePdf(selectedArticles,true)}>Stampa schede selezionate</button>
      <button className={button} autoFocus={mode==="tutte" && ready} disabled={!printable.length||!!pdf} onClick={()=>void makePdf(printable)}>Genera PDF di tutte le schede del lotto</button>
    </div>
    {job && <div role="status" className="space-y-1">
      <progress className="block w-full accent-yellow-400" value={job.cursor} max={job.codes.length} />
      <p>{job.cursor}/{job.codes.length} prodotti · {job.checked} prezzi online verificati · {job.fallback} da manifest · {job.failed.length} da riprovare</p>
    </div>}
    {pdf && <p role="status">Generazione PDF {pdf.done}/{pdf.total}</p>}
    {status && <p role="status">{status}</p>}
    {error && <p role="alert" className="text-rose-300">{error}</p>}
    <div className="grid gap-5 lg:grid-cols-[minmax(18rem,1fr)_minmax(0,1.3fr)]">
      <section className="space-y-3">
        <label className="block">Cerca per SKU, EAN, PP o nome<input className={input} value={search} onChange={e=>setSearch(e.target.value)} /></label>
        <p>{selectedArticles.length} schede selezionate · {printable.length} unità stampabili</p>
        <div className="max-h-[36rem] overflow-auto rounded-lg border border-zinc-700">
          {filtered.map(article=><div key={article.codicePP} className="flex items-start gap-3 border-b border-zinc-800 p-3">
            <input type="checkbox" className="mt-1 accent-yellow-400" aria-label={`Seleziona ${article.codicePP}`} checked={selected.includes(article.codicePP)}
              onChange={e=>setSelected(prev=>e.target.checked?[...prev,article.codicePP]:prev.filter(code=>code!==article.codicePP))} />
            <button type="button" className="text-left" aria-pressed={choose===article.codicePP} onClick={()=>setChoose(article.codicePP)}>
              <strong className="text-yellow-400">{article.stocklear?.sku || "SKU assente"} · {article.codicePP}</strong><br />{article.nomeProdotto}
            </button>
            <PoporamaA4PrintLink articleId={article.id} lang={lang} className="ml-auto shrink-0 self-center text-xs font-bold text-yellow-400 underline" />
          </div>)}
        </div>
      </section>
      {card && <section className="min-w-0 space-y-4">
        <div className="rounded-lg bg-white p-4 text-zinc-950">
          <div className="rounded bg-yellow-400 p-3"><strong className="text-2xl">POPORAMA</strong><br />Marchi top, prezzi POP</div>
          <h2 className="my-3 text-xl font-black">{card.article.nomeProdotto}</h2>
          {card.images.length>0 && <div className="flex flex-wrap gap-2">
            {card.images.map((url,i)=><img key={url} src={a4ImageUrl(url)} alt={`Fotografia prodotto ${i+1}`} loading="lazy"
              className={i===0?"h-56 w-full object-contain":"h-20 w-24 object-contain"} onError={e=>{e.currentTarget.hidden=true;}} />)}
          </div>}
          {card.dimensions && <p>Dimensioni: {card.dimensions}</p>}
          {card.features && <p className="whitespace-pre-line">{card.features}</p>}
          {card.description && <p>{card.description}</p>}
          <p>Prezzo originale: {card.retail>0?a4Money(card.retail):"non disponibile"} ({card.manual?.retail!==undefined?"manuale":"listino manifest"})</p>
          <p>{card.onlinePrice===undefined?"Prezzo online non verificato":`Online ${card.manual?.onlinePrice!==undefined?"(manuale)":"verificato"}: ${a4Money(card.onlinePrice)} · ${a4PriceDate(card.verifiedAt)}`}</p>
          {card.onlineSource && <a className="break-all underline" href={card.onlineSource} target="_blank" rel="noreferrer">Fonte prezzo</a>}
          <p className="text-2xl font-black">{card.article.prezzoValido===false||card.article.prezzoPoporama==null?"Prezzo POP da definire":`POP ${a4Money(card.article.prezzoPoporama)}`}</p>
          <p>Grado {card.article.grado} · SKU {card.article.stocklear?.sku || "—"} · EAN {card.article.ean || "—"} · {card.article.codicePP}</p>
          {card.manual?.parent && <p>Cartone collegato alla scheda {card.manual.parent}</p>}
          {card.components.length>0 && <p>Cartoni collegati: {card.components.map(code=><button type="button" key={code} className="mr-2 underline" onClick={()=>setChoose(code)}>{code}</button>)}</p>}
          {card.article.stocklear ? <div className="rounded bg-zinc-950 p-2 text-white">
            <PoporamaStocklearLinks media={{ ...card.article.stocklear, immagineProdotto:"", immagineSecondaria:"" }}
              ean={card.article.ean} name={card.article.nomeProdotto} />
          </div> : <a className="text-sm underline" href={a4Search(card.article)} target="_blank" rel="noreferrer">Cerca pagina italiana vidaXL per EAN e SKU ↗</a>}
        </div>
        <form key={card.article.codicePP} className="grid gap-2 rounded-lg border border-zinc-700 p-4" onSubmit={manual}>
          <h2 className="text-lg font-bold">Correggi la scheda</h2>
          <label>Immagini HTTPS (un URL per riga)<textarea className={input} name="images" rows={3} defaultValue={card.manual?.images?.join("\n")} placeholder={card.images.join("\n")} /></label>
          <label>Descrizione italiana<textarea className={input} name="description" rows={3} defaultValue={card.manual?.description} placeholder={card.description} /></label>
          <label>Caratteristiche principali<textarea className={input} name="features" rows={3} defaultValue={card.manual?.features} placeholder={card.features} /></label>
          <label>Dimensioni<input className={input} name="dimensions" defaultValue={card.manual?.dimensions} placeholder={card.dimensions} /></label>
          <label>Prezzo originale (correzione)<input className={input} name="retail" inputMode="decimal" defaultValue={card.manual?.retail} /></label>
          <label>Prezzo online rilevato manualmente<input className={input} name="onlinePrice" inputMode="decimal" defaultValue={card.manual?.onlinePrice} /></label>
          <label>Fonte HTTPS del prezzo online<input className={input} type="url" name="onlineSource" defaultValue={card.manual?.onlineSource} /></label>
          <label>Numero cartoni dell’unità<input className={input} type="number" min="1" max="999" name="cartons" defaultValue={card.manual?.cartons} /></label>
          <label>PP principale (solo se questo PP rappresenta un cartone)<input className={input} name="parent" placeholder="PP-000000" defaultValue={card.manual?.parent} /></label>
          <button type="submit" className={primary} disabled={busy}>Salva correzioni</button>
        </form>
      </section>}
    </div>
  </main>;
}
export default function CardsPage(){ return <Suspense fallback={<p>Caricamento schede A4…</p>}><Cards/></Suspense>; }
