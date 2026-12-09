"use client";
import { useState } from "react";
import { jobRequest } from "@/app/lib/poporama-job-client";

type Analysis={batches:string[]; sourceUnits:number; existing:number; matched:number; unmatched:number; ambiguous:number; unchanged:number};

export function PoporamaStocklearRefresh({handle,onUpdated}:{handle:string;onUpdated?:()=>void}) {
  const api=`/api/poporama/manifest/stocklear/${encodeURIComponent(handle)}`;
  const [analysis,setAnalysis]=useState<Analysis|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [output,setOutput]=useState("");
  const [progress,setProgress]=useState(0);

  async function analyze(file?:File) {
    if(!file) return;
    setAnalysis(null);setBusy(true);setError("");setOutput("");setProgress(0);
    try {
      const body=new FormData();body.set("file",file);
      const response=await fetch(api,{method:"POST",body});
      const data=await response.json();
      if(!response.ok||!data.ok) throw new Error(data.error||"Manifest Stocklear non leggibile.");
      setAnalysis(data);
    } catch(e) {setError((e as Error).message);} finally {setBusy(false);}
  }
  async function apply() {
    if(!analysis || busy) return;
    setBusy(true);setError("");setOutput("");setProgress(0);
    let updated=0,skipped=0,unchanged=0;
    try {
      for(const [index,token] of analysis.batches.entries()) {
        for(let attempt=0;;attempt++) {
          try {
            const result=await jobRequest(api,{token});
            updated+=result.updated;skipped+=result.skipped;unchanged+=result.unchanged;
            break;
          } catch(e) {
            const problem=e as Error & {status?:number;retryMs?:number};
            if(problem.status!==503 || attempt>=5) throw problem;
            await new Promise(resolve=>setTimeout(resolve,problem.retryMs || 1500));
          }
        }
        setProgress(index+1);
      }
      setOutput(`${updated} articoli aggiornati, ${unchanged} già allineati, ${skipped} saltati perché cambiati dopo l’anteprima.`);
      setAnalysis(null);
      onUpdated?.();
    } catch(e) {
      setError(`${(e as Error).message} Nell’ultimo tentativo sono stati aggiornati ${updated} articoli. Puoi riprovare senza duplicare aggiornamenti già eseguiti.`);
    } finally {setBusy(false);}
  }
  return <section className="space-y-3 rounded-xl border border-yellow-500/40 bg-zinc-900 p-4">
    <h2 className="text-xl font-black text-yellow-400">Aggiorna foto e link Stocklear</h2>
    <p className="text-sm text-zinc-300">Ricarica il manifest originale per abbinare foto, SKU e link agli articoli già presenti. L’anteprima non scrive dati.</p>
    <label className="block text-sm font-bold">Manifest originale Stocklear
      <input className="mt-2 block w-full" type="file" accept=".csv,.xls,.xlsx" aria-label="Manifest originale per aggiornare foto e link Stocklear"
        disabled={busy} onChange={event=>{const file=event.target.files?.[0];event.target.value="";void analyze(file);}} />
    </label>
    {analysis && <>
      <p role="status">{analysis.sourceUnits} unità nel file · {analysis.existing} articoli nel lotto · {analysis.matched} aggiornabili · {analysis.unchanged} già allineati · {analysis.ambiguous} ambigui · {analysis.unmatched} senza corrispondenza.</p>
      <button type="button" disabled={busy||!analysis.batches.length} className="rounded bg-yellow-400 px-4 py-2 font-bold text-black disabled:opacity-40"
        onClick={()=>void apply()}>Applica aggiornamento foto e link</button>
      {busy && <progress className="ml-3 w-40 accent-yellow-400" value={progress} max={analysis.batches.length} />}
    </>}
    {output && <p role="status">{output}</p>}
    {error && <p role="alert" className="text-rose-300">{error}</p>}
  </section>;
}
