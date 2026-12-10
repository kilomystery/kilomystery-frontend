"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { drainJob, jobRequest } from "@/app/lib/poporama-job-client";
import { STOCKLEAR_INITIAL_PRICE_PERCENTAGE } from "@/app/lib/poporama-stocklear";
import { a4Money } from "@/app/lib/poporama-a4";
import { packingSearchTerms } from "@/app/lib/poporama-vidaxl-packing-types";
import type { PackingGroup } from "@/app/lib/poporama-vidaxl-packing";

type Entry = PackingGroup & { status: "matched" | "missing" | "review"; matched: string[]; changed: number;
  difference: number | null; addToken?: string };
type Preview = { rows: number; cartons: number; declared: number | null; existing: number; matched: number;
  physicalCodes: number; patches: number; batches: string[]; groups: Entry[] };
const button = "rounded-xl bg-yellow-400 px-4 py-2 font-bold text-black disabled:opacity-40";
const input = "w-full rounded-lg border border-zinc-600 bg-zinc-950 p-2 text-white";

export default function PackingVidaXLPage() {
  const { handle, lang } = useParams<{ handle: string; lang: string }>();
  const api = `/api/poporama/manifest/vidaxl/${encodeURIComponent(handle)}`;
  const base = `/${lang}/poporama-test/lotti/${encodeURIComponent(handle)}`;
  const [preview, setPreview] = useState<Preview>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [onlyReview, setOnlyReview] = useState(false);
  const [limit, setLimit] = useState(50);
  const [progress, setProgress] = useState<number>();
  const [candidate, setCandidate] = useState<Entry>();
  const [retail, setRetail] = useState("");
  const [complete, setComplete] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);

  async function analyze(file?: File) {
    if (!file) return;
    setPreview(undefined); setCandidate(undefined); setError(""); setStatus(""); setProgress(undefined); setLimit(50);
    setBusy(true);
    try {
      const body = new FormData();
      body.set("file", file);
      const response = await fetch(api, { method: "POST", body });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error || "Packing list non leggibile.");
      setPreview(result);
    } catch (problem) {
      setError((problem as Error).message);
    } finally { setBusy(false); }
  }

  async function apply() {
    if (!preview?.batches.length || busy) return;
    setBusy(true); setError(""); setStatus(""); setProgress(0);
    let updated = 0, skipped = 0, unchanged = 0;
    try {
      for (const [index, token] of preview.batches.entries()) {
        for (let retry = 0;; retry++) {
          try {
            const result = await jobRequest(api, { action: "apply", token });
            updated += result.updated; skipped += result.skipped; unchanged += result.unchanged;
            break;
          } catch (problem) {
            const retryable = problem as Error & { status?: number; retryMs?: number };
            if (retryable.status !== 503 || retry >= 4) throw problem;
            await new Promise(resolve => setTimeout(resolve, retryable.retryMs || 1500));
          }
        }
        setProgress(index + 1);
      }
      setPreview({ ...preview, batches: [] });
      setStatus(`${updated} articoli integrati. ${unchanged} già allineati. ${skipped} cambiati dopo l’anteprima: per verificarli carica nuovamente il file.`);
    } catch (problem) {
      setError(`${(problem as Error).message} ${updated} articoli aggiornati durante il tentativo. Puoi riprovare la stessa integrazione.`);
    } finally { setBusy(false); setProgress(undefined); }
  }

  async function addArticle() {
    if (!candidate?.addToken || !complete || busy) return;
    setBusy(true); setError(""); setStatus("Registrazione dell’aggiunta in corso…");
    const abort = new AbortController();
    controller.current = abort;
    try {
      const { job } = await jobRequest(api, { action: "add", token: candidate.addToken, complete, retail }, abort.signal);
      const result = await drainJob(job.handle, state => setStatus(state.phase === "running" ? "Creazione del nuovo articolo…" : "Preparazione del codice PP…"), abort.signal);
      if (result?.phase !== "completed") throw new Error(result?.error || "Aggiunta in sospeso. Puoi riprovare senza creare duplicati.");
      setStatus("Articolo creato con un nuovo codice PP e grado N.");
      setPreview(previous => previous && ({ ...previous, groups: previous.groups.filter(entry => entry.key !== candidate.key) }));
      setCandidate(undefined);
    } catch (problem) {
      if (!abort.signal.aborted) { setStatus(""); setError((problem as Error).message); }
    } finally { if (!abort.signal.aborted) setBusy(false); }
  }

  const filtered = preview?.groups.filter(entry =>
    (!onlyReview || entry.status !== "matched" || entry.difference !== 0) &&
    [entry.title, ...entry.matched, ...packingSearchTerms(entry.packing)].join(" ").toLowerCase().includes(search.trim().toLowerCase())) || [];

  return <main className="mx-auto max-w-6xl space-y-5 px-4 py-8 text-white sm:px-8">
    <a className="text-sm font-bold text-yellow-400" href={base}>← Torna al lotto</a>
    <h1 className="text-2xl font-black">Integra packing list vidaXL</h1>
    <label className="block rounded-xl border border-zinc-700 bg-zinc-900 p-4 font-bold">Packing list Excel
      <input className="mt-2 block w-full text-sm" disabled={busy} type="file" accept=".xlsx,.xls"
        onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; void analyze(file); }} />
    </label>
    {status && <p role="status">{status}</p>}
    {error && <p role="alert" className="text-rose-300">{error}</p>}
    {preview && <section className="space-y-4 rounded-xl border border-zinc-700 bg-zinc-900 p-4 sm:p-6">
      <h2 className="text-xl font-black text-yellow-400">Riepilogo del packing list</h2>
      <p>{preview.rows} righe · {preview.cartons} colli nel file{preview.declared !== null ? ` · Totale dichiarato ${preview.declared}` : ""}</p>
      {preview.declared !== null && preview.declared !== preview.cartons &&
        <p className="text-amber-300">Il totale dichiarato differisce dalla somma delle righe di {Math.abs(preview.declared - preview.cartons)} colli.</p>}
      <p>{preview.matched} di {preview.existing} articoli del lotto associati · {preview.groups.filter(entry => entry.status === "missing").length} riferimenti senza articolo · {preview.groups.filter(entry => entry.status === "review").length} da verificare</p>
      <p>{preview.physicalCodes} codici fisici integrabili su {preview.patches} articoli · {preview.groups.filter(entry => entry.difference !== null && entry.difference !== 0).length} differenze di quantità</p>
      <p className="text-sm text-zinc-300">Il confronto usa le quantità delle righe con Retail per il prodotto commerciale. «Da verificare» indica che il file consente di contare i colli ma non le unità complete.</p>
      {preview.batches.length > 0 && <button className={button} type="button" onClick={() => void apply()} disabled={busy}>Conferma integrazione dei codici</button>}
      {progress !== undefined && <progress aria-label="Progresso integrazione" className="block accent-yellow-400" value={progress} max={preview.batches.length || 1} />}
      <div className="grid items-center gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
        <input aria-label="Filtra corrispondenze" className={input} value={search} placeholder="Cerca nome, SKU, EAN o PP"
          onChange={event => { setSearch(event.target.value); setLimit(50); }} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={onlyReview}
          onChange={event => { setOnlyReview(event.target.checked); setLimit(50); }} /> Solo differenze e righe da verificare</label>
      </div>
      <div className="grid gap-2">
        {filtered.slice(0, limit).map(entry => <details key={entry.key} className="rounded-lg border border-zinc-700 bg-zinc-950 p-3">
          <summary className="cursor-pointer break-words font-bold">
            {entry.packing.salesSku || entry.packing.salesEan || `Riga ${entry.row}`} · {entry.title}
            <span className="block text-xs font-normal text-zinc-300">
              {entry.status === "matched" ? `${entry.matched.length} PP associati` : entry.status === "missing" ? "Nessun articolo associato" : "Codici da verificare"}
              {" · "}{entry.cartonQuantity} colli · Unità commerciali {entry.quantity ?? "da verificare"}
              {entry.difference ? ` · Differenza ${entry.difference > 0 ? "+" : ""}${entry.difference}` : ""}
            </span>
          </summary>
          <div className="mt-3 space-y-2 text-sm">
            <p>SKU commerciale {entry.packing.salesSku || "—"} · EAN commerciale {entry.packing.salesEan || "—"}</p>
            <ul>{entry.packing.cartons.map(carton => <li key={JSON.stringify([carton.sku, carton.ean, carton.type])}>
              {[carton.sku && `SKU cartone ${carton.sku}`, carton.ean && `EAN cartone ${carton.ean}`, carton.type, `Qtà ${carton.quantity}`].filter(Boolean).join(" · ")}
            </li>)}</ul>
            {entry.matched.length > 0 && <p className="flex flex-wrap gap-2">{entry.matched.map(code =>
              <a className="text-yellow-400 underline" key={code} href={`/${lang}/poporama-test/articoli/${code}`}>{code}</a>)}</p>}
            {entry.addToken && <button type="button" className="font-bold text-yellow-400 underline" disabled={busy}
              onClick={() => { setCandidate(entry); setRetail(""); setComplete(false); }}>Valuta aggiunta manuale</button>}
            {candidate?.key === entry.key && <fieldset className="space-y-3 rounded-lg border border-yellow-400/40 p-3" disabled={busy}>
              <legend className="px-1 font-bold">Aggiungi un solo prodotto completo</legend>
              {entry.retail !== null ? <p>Retail {a4Money(entry.retail)}</p>
                : <label className="block">Retail verificato del prodotto completo (€)
                  <input className={input} inputMode="decimal" value={retail} onChange={event => setRetail(event.target.value)} />
                </label>}
              <p>Prezzo Poporama iniziale pari al {STOCKLEAR_INITIAL_PRICE_PERCENTAGE}% del Retail.</p>
              <label className="flex items-start gap-2"><input className="mt-1" type="checkbox" checked={complete}
                onChange={event => setComplete(event.target.checked)} /> Ho verificato la presenza di tutti i colli e confermo che questo articolo completo manca dal lotto.</label>
              <button type="button" className={button} disabled={!complete || (entry.retail === null && !retail.trim())}
                onClick={() => void addArticle()}>Conferma creazione articolo</button>
              <button type="button" className="ml-3 underline" onClick={() => setCandidate(undefined)}>Annulla</button>
            </fieldset>}
          </div>
        </details>)}
        {filtered.length === 0 && <p>Nessun riferimento corrispondente al filtro.</p>}
        {limit < filtered.length && <button type="button" className="self-start font-bold text-yellow-400 underline" onClick={() => setLimit(limit + 50)}>Mostra altri risultati</button>}
      </div>
    </section>}
  </main>;
}
