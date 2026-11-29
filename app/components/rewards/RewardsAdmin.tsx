"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { AdminOverview } from "@/app/lib/rewards/admin";
import { isCommercialExtra } from "@/app/lib/rewards/edition-one";
import { filterCatalog, type RewardsCatalogVariant } from "@/app/lib/rewards/catalog";
import type { Campaign, Config } from "@/app/lib/rewards/rules";
import { aggregateTicketMode, aggregateTicketScale, aggregateTickets, draftTicketRuleVersion } from "@/app/lib/rewards/aggregate-tickets";
import { day, edition, euro, kg, number, states, ticketStates } from "@/app/lib/rewards/format";
import { campaignPace, closeInRome, daysBetweenRome, defaultDurationDays, fromRomeInput, romeInput } from "@/app/lib/rewards/timing";
import { defaultPrizeLevels, megaDuration, megaTitle, prizeProgress, type PrizeLevel } from "@/app/lib/rewards/mega";
import { RewardsGraphics } from "./RewardsGraphics";
import { RewardsTestEmail } from "./RewardsTestEmail";
import styles from "./rewards.module.css";

const endpoint = "/api/rewards/admin";
const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const asRomeDate = (form: FormData, name: string) => text(form, name) ? fromRomeInput(text(form, name)).toISOString() : null;
const eur = (value: number) => Math.round(value * 100);
const grams = (value: number) => Math.round(value * 1000);
const summaryError = (data: {error?: string; fields?: object}) => [data.error, ...Object.entries(data.fields ?? {}).map(([field, details]) => `${field} · ${details}`)].filter(Boolean).join(" ");
type Action = (command: object) => Promise<void>;

function Details({ title, children }: { title: string; children: ReactNode }) {
  return <details className={styles.details}><summary>{title}</summary>{children}</details>;
}

function Table({ labels, rows }: { labels: string[]; rows: ReactNode[][] }) {
  return rows.length ? <div className={styles.tableWrap}><table className={styles.table}>
    <thead><tr>{labels.map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
    <tbody>{rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>)}</tbody>
  </table></div> : <p>Nessun dato registrato.</p>;
}

function CampaignForm({ campaign, nextEdition, act, report }: { campaign: Campaign; nextEdition: number; act: Action; report: (message: string) => void }) {
  const [fresh, setFresh] = useState(false);
  const [config, setConfig] = useState(campaign.config);
  const [catalog, setCatalog] = useState<RewardsCatalogVariant[]>([]);
  const [catalogSource, setCatalogSource] = useState<"snapshot" | "shopify" | "loading" | "error">("loading");
  const [catalogTerm, setCatalogTerm] = useState("");
  const [uploading, setUploading] = useState(false);
  const [opening, setOpening] = useState(romeInput(campaign.opens_at));
  const [duration, setDuration] = useState(campaign.config.durationDays || daysBetweenRome(campaign.opens_at, campaign.ends_at) || defaultDurationDays);
  const levels = config.prizeLevels;
  const durationDays = levels ? megaDuration : duration;
  let closing = "";
  if (opening && Number.isInteger(durationDays) && durationDays > 0 && durationDays <= 366) {
    try { closing = day(closeInRome(fromRomeInput(opening), durationDays)); }
    catch (error) { closing = error instanceof RangeError ? error.message : "Data non valida."; }
  }
  const c = config;
  const aggregate = c.ticketMode === aggregateTicketMode;
  const configured = { ...campaign.config.variants, ...c.variants };
  const catalogIds = new Set(catalog.map(variant => variant.id));
  const choices = filterCatalog([...catalog, ...Object.entries(configured)
    .filter(([id]) => !catalogIds.has(id))
    .map(([id, variant]) => ({ id, title: variant.label, sku: variant.sku ?? null, grams: variant.grams,
      price: { amount: "", currencyCode: "EUR" }, explorer: variant.ticketKey === "explorer" }))], catalogTerm);

  useEffect(() => {
    const controller = new AbortController();
    async function loadCatalog() {
      try {
        const response = await fetch(`${endpoint}?catalog=`, { signal: controller.signal });
        if (!response.ok) throw new Error("Catalogo non disponibile");
        const payload = await response.json();
        setCatalog(payload.variants);
        setCatalogSource(payload.source);
      } catch {
        if (!controller.signal.aborted) setCatalogSource("error");
      }
    }
    void loadCatalog();
    return () => controller.abort();
  }, []);

  function startFresh() {
    setFresh(true);
    setOpening("");
    setDuration(defaultDurationDays);
    setConfig({ ...campaign.config, prizeLevels: defaultPrizeLevels, durationDays: megaDuration,
      adBudgetCents: 0, images: [], compliance: undefined, rules: { version: "", url: "", sha256: "" },
      description: "", title: megaTitle, ticketMode: aggregateTicketMode, refundMode: "refunded_quantity", reviewHours: null });
  }
  function updateLevel(key: PrizeLevel["key"], changes: Partial<PrizeLevel>) {
    setConfig(old => ({ ...old, prizeLevels: old.prizeLevels?.map(level => level.key === key ? { ...level, ...changes } : level) }));
  }
  async function upload(file?: File, key?: PrizeLevel["key"]) {
    if (!file || uploading) return;
    setUploading(true);
    try {
      const body = new FormData();
      body.set("asset", file);
      const response = await fetch(endpoint, { method: "POST", body });
      const payload = await response.json();
      if (!response.ok) throw new Error(summaryError(payload));
      if (key) {
        if (payload.type === "application/pdf") throw new Error("Carica un’immagine JPEG, PNG o WebP.");
        updateLevel(key, { image: payload.url });
        return;
      }
      setConfig(old => payload.type === "application/pdf"
        ? { ...old, rules: { ...old.rules, url: payload.url, sha256: payload.sha256 } }
        : { ...old, images: [...new Set([...old.images, payload.url])].slice(0, 5) });
    } catch (error) { report(error instanceof Error ? error.message : "Caricamento non riuscito."); }
    finally { setUploading(false); }
  }
  function changeVariant(variant: RewardsCatalogVariant, included: boolean) {
    const ticketKey = variant.explorer ? "explorer" : String(variant.grams);
    const prior = configured[variant.id];
    if (included && !prior && (!variant.grams || !Object.hasOwn(c.ticketTable, ticketKey))) return;
    setConfig(old => {
      const variants = { ...old.variants };
      if (included) variants[variant.id] = prior ?? { label: variant.title, sku: variant.sku ?? undefined,
        grams: variant.grams!, ticketKey, ...(campaign.edition === 1 && isCommercialExtra(variant.id, variant.sku) ? { ticketExcluded: true } : {}), ...(variant.explorer ? { bonusGrams: old.explorer.bonusGrams } : {}) };
      else delete variants[variant.id];
      return { ...old, variants };
    });
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    try {
      const base = levels?.[0];
      const conf: Config = {
        ...c, title: text(f, "title"), description: text(f, "description"), prize: base?.prize ?? text(f, "prize"),
        prizeValueCents: base ? base.valueCents ?? 0 : eur(Number(f.get("value"))), prizeCostCents: base ? base.costCents ?? 0 : eur(Number(f.get("cost"))),
        goalGrams: levels?.at(-1)?.grams ?? grams(Number(f.get("goal"))), winners: base?.winners ?? Number(f.get("winners")), reviewHours: Number(f.get("review")) || null,
        durationDays, adBudgetCents: eur(Number(f.get("adBudget"))),
        showDemoPrize: f.has("showDemoPrize"),
        prizeGuarantee: levels ? "guaranteed" : (text(f, "prizeGuarantee") || undefined) as Config["prizeGuarantee"],
        channels: text(f, "channels").split(",").map(value => value.trim()).filter(Boolean),
        thresholds: levels ? levels.slice(1).map(level => level.grams) : text(f, "thresholds").split(",").filter(value => value.trim()).map(value => grams(Number(value))),
        refundMode: aggregate ? "refunded_quantity" : text(f, "refundMode") as Config["refundMode"],
        ticketMode: c.ticketMode,
        overflow: levels ? "include" : text(f, "overflow") as Config["overflow"] || null,
        rules: { ...c.rules, version: text(f, "version"), date: text(f, "ruleDate") || undefined },
        compliance: levels ? {
          filingReference: text(f, "filingReference") || undefined, filingDate: text(f, "filingDate") || undefined,
          guaranteeReference: text(f, "guaranteeReference") || undefined, reviewReference: text(f, "reviewReference") || undefined,
          hostingReference: text(f, "hostingReference") || undefined, fiscalReference: text(f, "fiscalReference") || undefined,
        } : c.compliance,
        variants: c.variants,
        ticketTable: aggregate ? c.ticketTable : Object.fromEntries(Object.keys(c.ticketTable).map(key => [key, Number(f.get(`ticket:${key}`))])),
      };
      void act({ action: "save", id: fresh ? undefined : campaign.id, edition: Number(f.get("edition")), config: conf,
        opensAt: opening ? fromRomeInput(opening).toISOString() : null, endsAt: null });
    } catch (error) { report(error instanceof RangeError ? error.message : "Impossibile salvare la bozza. Controlla i valori della campagna."); }
  }

  return <div className={styles.stack}>
    {!fresh && <button type="button" className={styles.link} onClick={startFresh}>Crea una nuova campagna</button>}
    {!fresh && campaign.state === "draft" && !levels && <button type="button" className={styles.link} onClick={() => setConfig(old => ({ ...old, title: megaTitle, prizeLevels: defaultPrizeLevels }))}>Configura i livelli Mega</button>}
    {(fresh || campaign.state === "draft") && <form className={styles.form} key={fresh ? "new" : `${campaign.id}:${Boolean(levels)}`} onSubmit={save}>
      <div className={styles.grid}>
        <label>Edizione<input type="number" name="edition" required min="1" defaultValue={fresh ? nextEdition : campaign.edition} /></label>
        <label>Titolo<input name="title" defaultValue={c.title} required /></label>
        {!levels && <label>Premio<input name="prize" defaultValue={c.prize} required /></label>}
      </div>
      <label>Descrizione<textarea name="description" defaultValue={c.description} /></label>
      <div className={styles.grid}>
        {!levels && <label>Obiettivo kg<input name="goal" type="number" step=".001" min="1" required defaultValue={c.goalGrams / 1000} /></label>}
        {!levels && <label>Valore commerciale EUR<input name="value" type="number" step=".01" min="0" defaultValue={c.prizeValueCents / 100} /></label>}
        {!levels && <label>Costo aziendale EUR<input name="cost" type="number" step=".01" min="0" defaultValue={c.prizeCostCents / 100} /></label>}
        <label>Budget pubblicitario EUR<input name="adBudget" type="number" step=".01" min="0" defaultValue={(c.adBudgetCents ?? 0) / 100} /></label>
        {!levels && <label>Vincitori<input name="winners" type="number" min="1" max="50" defaultValue={c.winners} required /></label>}
        <label>Apertura (ora di Roma)<input name="opens" type="datetime-local" value={opening} onChange={event => setOpening(event.target.value)} /></label>
        {!levels && <label>Durata in giorni<input name="duration" type="number" min="1" max="366" required value={duration || ""} onChange={event => setDuration(Number(event.target.value))} /></label>}
        {levels && <label>Durata<output>30 giorni fissi</output></label>}
        <label>Chiusura (ora di Roma)<output>{closing || "Seleziona l’apertura"}</output></label>
        {!levels && <label>Premio con obiettivo non raggiunto<select name="prizeGuarantee" defaultValue={c.prizeGuarantee ?? ""}>
          <option value="">Da confermare prima dell’autorizzazione</option>
          <option value="guaranteed">Premio garantito, come da regolamento</option>
          <option value="according_to_rules">Secondo le altre condizioni del regolamento</option>
        </select></label>}
        <label>Ore di verifica<input name="review" type="number" min="1" defaultValue={c.reviewHours ?? ""} /></label>
        <label>Canali Shopify separati da virgola<input name="channels" defaultValue={c.channels.join(", ")} required /></label>
        {!levels && <label>Soglie email in kg<input name="thresholds" defaultValue={c.thresholds.map(value => value / 1000).join(", ")} /></label>}
        <label>Attribuzione ticket<select name="ticketMode" disabled={campaign.edition === 1 && Boolean(levels) && !fresh} value={c.ticketMode ?? ""} onChange={event => setConfig(old => ({ ...old, ticketMode: (event.target.value || null) as Config["ticketMode"] }))}>
          <option value="">Seleziona</option><option value={aggregateTicketMode}>Peso totale per ordine, +4 ticket/kg oltre 10 kg</option>
          <option value="per_box">Per confezione · storico</option><option value="combined_weight">Fascia esatta con fallback · storico</option>
        </select></label>
        {!levels && <label>Ultimo ordine oltre obiettivo<select name="overflow" defaultValue={c.overflow ?? ""}>
          <option value="">Seleziona</option><option value="include">Tutti i kg e i ticket</option><option value="cap_weight">Limita i kg, mantieni i ticket</option><option value="prorate_tickets">Limita i kg, riproporziona i ticket per difetto</option>
        </select></label>}
        <label>Trattamento rimborsi<select name="refundMode" key={String(aggregate)} defaultValue={aggregate ? "refunded_quantity" : c.refundMode} disabled={aggregate}>
          <option value="refunded_quantity">Ricalcola per quantità residue</option><option value="any_refund_revokes">Revoca ordine a ogni rimborso</option>
        </select></label>
        <label>Versione regolamento<input name="version" defaultValue={c.rules.version} /></label>
        <label>Data del regolamento<input type="date" name="ruleDate" defaultValue={c.rules.date} /></label>
      </div>
      {levels && <fieldset className={styles.variantChooser}>
        <legend>Adempimenti per l’autorizzazione</legend>
        <div className={styles.grid}>
          <label>Protocollo comunicazione PREMA CO/1<input name="filingReference" maxLength={180} defaultValue={c.compliance?.filingReference} /></label>
          <label>Data della comunicazione<input name="filingDate" type="date" defaultValue={c.compliance?.filingDate} /></label>
          <label>Riferimento cauzione<input name="guaranteeReference" maxLength={180} defaultValue={c.compliance?.guaranteeReference} /></label>
          <label>Riferimento verifica legale e tecnica<input name="reviewReference" maxLength={180} defaultValue={c.compliance?.reviewReference} /></label>
          <label>Riferimento della verifica localizzazione<input name="hostingReference" maxLength={180} defaultValue={c.compliance?.hostingReference} /></label>
          <label>Riferimento verifica documenti fiscali italiani<input name="fiscalReference" maxLength={180} defaultValue={c.compliance?.fiscalReference} /></label>
        </div>
      </fieldset>}
      {levels && <fieldset className={styles.variantChooser}>
        <legend>Montepremi progressivo</legend>
        <p>A chiusura si assegna un unico premio a un vincitore, dopo rimborsi e riconciliazione. Indica importi complessivi per ciascun livello.</p>
        {levels.map((level, index) => <fieldset key={level.key} className={styles.variantChooser}>
          <legend>{index === 0 ? "Premio base" : `Livello ${index + 1}`}</legend>
          <div className={styles.grid}>
            <label>Soglia kg<input type="number" required min="1" step=".001" readOnly
              value={level.grams / 1000} onChange={event => updateLevel(level.key, { grams: grams(Number(event.target.value)) })} /></label>
            <label>Premio e modello esatto<input required value={level.prize}
              onChange={event => updateLevel(level.key, { prize: event.target.value })} /></label>
            <label>Valore commerciale EUR<input type="number" step=".01" min="0" value={level.valueCents === null ? "" : level.valueCents / 100}
              onChange={event => updateLevel(level.key, { valueCents: event.target.value === "" ? null : eur(Number(event.target.value)) })} /></label>
            <label>Costo aziendale EUR<input type="number" step=".01" min="0" value={level.costCents === null ? "" : level.costCents / 100}
              onChange={event => updateLevel(level.key, { costCents: event.target.value === "" ? null : eur(Number(event.target.value)) })} /></label>
            <label>Vincitori<input type="number" min="1" max="1" readOnly value={level.winners}
              onChange={event => updateLevel(level.key, { winners: Number(event.target.value) })} /></label>
            <label>Immagine del livello<input type="file" accept="image/png,image/jpeg,image/webp" disabled={uploading}
              onChange={event => void upload(event.target.files?.[0], level.key)} /></label>
          </div>
          {level.image && <a className={styles.link} href={level.image}>Apri immagine di {level.prize}</a>}
        </fieldset>)}
      </fieldset>}
      <div className={styles.grid}>
        {!levels && <label>Immagine premio<input type="file" accept="image/png,image/jpeg,image/webp" disabled={uploading} onChange={e => void upload(e.target.files?.[0])} /></label>}
        <label>PDF ufficiale approvato<input type="file" accept="application/pdf" disabled={uploading} onChange={e => void upload(e.target.files?.[0])} /></label>
      </div>
      <label className={styles.check}><input name="showDemoPrize" type="checkbox" defaultChecked={!fresh && c.showDemoPrize} />
        Mostra le immagini caricate della #001 nella demo protetta.</label>
      {!levels && !!c.images.length && <ul>{c.images.map((image, i) => <li key={image}>
        <a className={styles.link} href={image}>Immagine {i + 1}</a>{" · "}
        <button type="button" className={styles.link} onClick={() => setConfig(old => ({ ...old, images: old.images.filter(item => item !== image) }))}>Rimuovi</button>
      </li>)}</ul>}
      {c.rules.url && <p><a className={styles.link} href={c.rules.url}>Scarica PDF</a> · {c.rules.date && <time dateTime={c.rules.date}>{c.rules.date.split("-").reverse().join("/")}</time>} · SHA-256 <code>{c.rules.sha256}</code></p>}
      <fieldset className={styles.variantChooser}>
        <legend>Varianti Shopify aderenti</legend>
        <p>L’extra da 21,90 € genera zero ticket nell’edizione #001.</p>
        <label>Cerca per nome, SKU o ID<input value={catalogTerm} onChange={event => setCatalogTerm(event.target.value)} /></label>
        {catalogSource === "loading" && <p role="status">Caricamento catalogo…</p>}
        {catalogSource === "error" && <p role="status">Catalogo Shopify non disponibile. Sono visibili le varianti già configurate.</p>}
        {catalogSource === "snapshot" && <p>Catalogo di riferimento verificato su Shopify il 28 novembre 2026. Prezzi indicativi per il collaudo.</p>}
        <Table labels={["Aderente", "Variante", "SKU", "Peso utile", "Prezzo", "Ticket per box"]} rows={choices.map(variant => {
          const setting = configured[variant.id];
          const weight = setting?.grams ?? variant.grams;
          const tier = setting?.ticketKey ?? (variant.explorer ? "explorer" : String(weight));
          const tickets = aggregate && weight ? aggregateTickets(weight) : c.ticketTable[tier];
          return [
            <input key={variant.id} type="checkbox" aria-label={`Aderente: ${variant.title}`} checked={Object.hasOwn(c.variants, variant.id)}
              disabled={!setting && (!weight || !Object.hasOwn(c.ticketTable, tier))} onChange={event => changeVariant(variant, event.target.checked)} />,
            <span key={variant.id}>{variant.title}<small className={styles.variantId}>{variant.id}</small></span>,
            variant.sku || "—", weight ? `${kg(weight)} kg` : "—", variant.price.amount
              ? new Intl.NumberFormat("it-IT", { style: "currency", currency: variant.price.currencyCode }).format(Number(variant.price.amount))
              : "—", tickets ?? "Fascia assente",
          ];
        })} />
      </fieldset>
      <fieldset className={styles.variantChooser}>
        <legend>Fasce ticket</legend>
        {aggregate ? <>
          <p>Scala proposta {draftTicketRuleVersion}. Oltre 10 kg si aggiungono 4 ticket per kg. Associa il PDF definitivo alla formula con la versione del regolamento.</p>
          <Table labels={["Kg aderenti", "Ticket per ordine"]} rows={aggregateTicketScale.slice(1).map((tickets, index) => [index + 1, tickets])} />
        </> : <div className={styles.grid}>{Object.entries(c.ticketTable).map(([key, value]) => <label key={key}>
          {key === "explorer" ? "Explorer" : `${kg(Number(key))} kg`}
          <input name={`ticket:${key}`} type="number" min="1" max="1000" defaultValue={value} required />
        </label>)}</div>}
      </fieldset>
      <div><button className={styles.cta} disabled={uploading}>Salva bozza</button></div>
    </form>}
  </div>;
}

function TicketSimulator({ version }: { version: string }) {
  const [weight, setWeight] = useState("11");
  return <div className={styles.form}>
    <p>{version ? `Versione ${version}.` : "Proposta da associare al regolamento."} Inserisci il peso aderente di un singolo ordine. Per la #001, escludi l’extra da 21,90 € e il kg omaggio di Explorer.</p>
    <label>Kg aderenti dell’ordine<input type="number" min="0" step=".001" value={weight} onChange={event => setWeight(event.target.value)} /></label>
    <output aria-live="polite" aria-label="Ticket stimati nel simulatore">{aggregateTickets(grams(Number(weight)))} ticket</output>
  </div>;
}

function Simulator({ campaign }: { campaign: Campaign }) {
  const levels = campaign.config.prizeLevels;
  const [v, set] = useState([15,5,campaign.config.prizeCostCents / 100,(campaign.config.adBudgetCents ?? 0) / 100,0,0,0,22,0]);
  const [baseKg, setBaseKg] = useState(0);
  const labels = ["Prezzo EUR/kg","Costo merce EUR/kg","Costo premio EUR","Budget Ads EUR","Commissioni EUR","Spedizioni EUR","Altri costi EUR","IVA ipotizzata %","Ordini acquisiti via Ads"];
  const [price, cost, prize, ads, fees, shipping, other, vat, orders] = v;
  const weight = campaign.config.goalGrams / 1000;
  const gross = weight * price;
  const taxable = gross / (1 + vat / 100);
  const margin = taxable - cost * weight - prize - ads - fees - shipping - other;
  return <div className={styles.form}>
    <p>Simulazione a obiettivo raggiunto. Inserisci i costi complessivi, al netto dell’IVA quando applicabile. Il rapporto ricavi/Ads usa il fatturato complessivo stimato.</p>
    <div className={styles.grid}>{labels.map((label, index) => levels && index === 2 ? null : <label key={label}>{label}<input type="number" min="0" step={index === 8 ? "1" : ".01"}
      value={v[index]} onChange={e => set(previous => previous.map((value, i) => i === index ? Math.max(0, Number(e.target.value)) : value))} /></label>)}</div>
    {levels ? <>
      <label>Kg ipotizzati per il premio base<input type="number" min="0" max={(levels[1].grams - 1) / 1000} step=".001"
        value={baseKg} onChange={event => setBaseKg(Math.min((levels[1].grams - 1) / 1000, Math.max(0, Number(event.target.value))))} /></label>
      <Table labels={["Premio", "Kg", "Vincitori", "Fatturato lordo", "Valore premio", "Costo premio", "Incidenza premio", "Margine stimato", "ROAS indicativo"]}
        rows={levels.map((level, index) => {
          const weight = index === 0 ? baseKg : level.grams / 1000;
          const gross = weight * price;
          const net = gross / (1 + vat / 100);
          const prize = level.costCents === null ? null : level.costCents / 100;
          return [level.prize, kg(weight * 1000), level.winners, euro(eur(gross)),
            level.valueCents === null ? "Da definire" : euro(level.valueCents),
            level.costCents === null ? "Da definire" : euro(level.costCents),
            prize !== null && net > 0 ? `${number(100 * prize / net)}%` : "—",
            prize === null ? "Da definire" : euro(eur(net - cost * weight - prize - ads - fees - shipping - other)),
            ads > 0 ? `${number(gross / ads)}×` : "—"];
        })} />
    </> : <dl className={styles.metrics}>
      {[
        ["Fatturato previsto", euro(eur(gross))], ["Imponibile", euro(eur(taxable))],
        ["Costo premio", euro(eur(prize))], ["Budget pubblicitario", euro(eur(ads))], ["Margine stimato", euro(eur(margin))],
        ["Incidenza premio", taxable > 0 ? `${number(100 * prize / taxable)}%` : "—"],
        ["ROAS indicativo", ads > 0 ? `${number(gross / ads)}×` : "—"],
        ["Costo acquisizione", ads > 0 && orders > 0 ? euro(eur(ads / orders)) : "—"],
      ].map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>}
  </div>;
}

export function RewardsAdmin() {
  const [data, setData] = useState<AdminOverview>();
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);

  async function load(id?: string) {
    try {
      const response = await fetch(id ? `${endpoint}?id=${id}` : endpoint);
      const body = await response.json();
      if (!response.ok) throw new Error(summaryError(body));
      setData(body);
    } catch (error) { setStatus(error instanceof Error ? error.message : "Dashboard non disponibile."); }
  }
  useEffect(() => { void load(); }, []);

  const observedId = data?.selected?.id;
  const observedState = data?.selected?.state;
  useEffect(() => {
    if (!observedId || !observedState || !["scheduled", "active", "goal_reached", "verification"].includes(observedState)) return;
    const controller = new AbortController();
    async function refreshMetrics() {
      if (document.hidden) return;
      try {
        const response = await fetch(`${endpoint}?id=${observedId}`, { signal: controller.signal });
        if (!response.ok) return;
        const updated: AdminOverview = await response.json();
        if (!updated.selected) return;
        const { selected, campaigns, stats, daily, sync } = updated;
        setData(current => {
          if (!current?.selected || current.selected.id !== selected.id) return current;
          return { ...current, selected, campaigns, stats, daily, sync };
        });
      } catch { /* Keep the last valid dashboard snapshot until the next refresh. */ }
    }
    const timer = window.setInterval(() => void refreshMetrics(), 45_000);
    document.addEventListener("visibilitychange", refreshMetrics);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshMetrics);
    };
  }, [observedId, observedState]);

  async function act(command: object) {
    if (busy) return;
    setBusy(true);
    setStatus("");
    try {
      const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type":"application/json" }, body: JSON.stringify(command) });
      const body = await response.json();
      if (!response.ok) throw new Error(summaryError(body));
      if ("action" in command && command.action === "search") setData(body);
      else {
        await load(body.id);
        setRevision(value => value + 1);
        setStatus("Operazione registrata.");
      }
    } catch (error) { setStatus(error instanceof Error ? error.message : "Operazione temporaneamente non disponibile."); }
    finally { setBusy(false); }
  }
  const campaign = data?.selected;
  if (!campaign || !data?.stats) return <p role="status">{status || "Caricamento del registro Rewards…"}</p>;
  const id = campaign.id;
  const net = data.stats.net;
  const orders = data.stats.orders;
  const remaining = Math.max(0, campaign.config.goalGrams - campaign.grams);
  const now = Date.now();
  const days = campaign.opens_at ? Math.max(1, ((campaign.admission_closed_at ? +new Date(campaign.admission_closed_at) : now) - +new Date(campaign.opens_at)) / 86400000) : 1;
  const avg = campaign.grams / days;
  const forecast = campaign.state === "active" && campaign.opens_at && campaign.ends_at
    ? campaignPace(campaign.grams, campaign.config.goalGrams, +new Date(campaign.opens_at), +new Date(campaign.ends_at), now) : null;
  const projectedRevenue = forecast && campaign.grams > 0 ? Number(data.stats.gross) *
    (campaign.grams + Math.min(remaining, avg * forecast.daysLeft)) / campaign.grams : null;
  const adBudget = campaign.config.adBudgetCents ?? 0;
  const tier = campaign.config.prizeLevels ? prizeProgress(campaign.config.prizeLevels, campaign.grams) : null;
  const prizeCostCents = tier ? tier.current.costCents : campaign.config.prizeCostCents;
  const metrics = [
    ["Kg venduti", kg(campaign.grams)], ["Kg mancanti", kg(remaining)],
    ["Completamento", `${number(Math.min(100, campaign.grams * 100 / campaign.config.goalGrams))}%`],
    ...(tier ? [["Premio secondo il peso attuale", tier.current.prize],
      ["Prossimo premio", tier.next?.prize ?? "Livello massimo"],
      ["Kg al prossimo livello", tier.next ? kg(tier.next.grams - campaign.grams) : "—"]] : []),
    ["Giorni rimanenti", forecast ? Math.ceil(forecast.daysLeft) : "—"],
    ["Kg giornalieri necessari", forecast?.gramsPerDay != null ? kg(forecast.gramsPerDay) : "—"],
    ["Kg oggi", kg(data.stats.today)], ["Kg ultimi 7 giorni", kg(data.stats.week)],
    ["Media kg/giorno", kg(avg)], ["Obiettivo · data stimata", forecast?.forecast != null ? day(new Date(forecast.forecast)) : "—"],
    ["Fatturato previsto", projectedRevenue !== null ? euro(projectedRevenue) : "—"],
    ["Budget pubblicitario", euro(adBudget)],
    ["Incidenza premio su fatturato previsto", projectedRevenue && projectedRevenue > 0 && prizeCostCents !== null ? `${number(100 * prizeCostCents / projectedRevenue)}%` : "—"],
    ["Ordini", orders], ["Partecipanti univoci", data.stats.participants], ["Ordini senza identità verificabile",data.stats.unidentifiedOrders],
    ["Ticket validi", data.stats.valid], ["Ticket provvisori", data.stats.provisional], ["Ticket revocati", data.stats.revoked],
    ["Incassato lordo Shopify", euro(data.stats.gross)], ["Netto rimborsi Shopify", euro(net)],
    ["Valore medio netto per ordine idoneo", orders ? euro(net / orders) : "—"],
    ["Kg medi per ordine", orders ? kg(campaign.grams / orders) : "—"], ["Costo premio impostato", prizeCostCents === null ? "Da definire" : euro(prizeCostCents)],
  ];
  const maxChart = Math.max(1, ...data.daily.map(row => Math.max(Math.abs(row.grams), row.cumulative)));
  function send(event: FormEvent<HTMLFormElement>, build: (form: FormData) => object) {
    event.preventDefault();
    try { void act(build(new FormData(event.currentTarget))); }
    catch (error) { setStatus(error instanceof RangeError ? error.message : "Controlla i dati inseriti."); }
  }
  const nextEdition = Math.max(...data.campaigns.map(row => row.edition)) + 1;
  return <div className={styles.stack} aria-busy={busy}>
    <p className={styles.toast} role="status">{status || "Registro, campagne e sincronizzazione Shopify"}</p>
    <div className={styles.form}><label>Campagna<select value={id} onChange={event => void load(event.target.value)}>
      {data.campaigns.map(row => <option key={row.id} value={row.id}>{edition(row.edition)} · {row.config.prize} · {states[row.state]}</option>)}
    </select></label><div><button className={styles.link} onClick={() => void load(id)}>Aggiorna dashboard</button></div></div>
    <dl className={styles.metrics}>{metrics.map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <div className={styles.card}>
      <h3>Sincronizzazione Shopify</h3>
      <p>Ultima scansione completata {data.sync.last_success_at ? day(data.sync.last_success_at) : "—"} · Ultimo tentativo {data.sync.last_attempt_at ? day(data.sync.last_attempt_at) : "—"}</p>
      <p>{data.sync.pending} eventi in coda · {data.sync.errors} errori eventi · {data.sync.email_errors} errori email{data.sync.last_error ? " · Riconciliazione in errore" : ""}</p>
      {data.sync.sandbox_email_captures > 0 && <p>{data.sync.sandbox_email_captures} email catturate nel sandbox senza invio</p>}
    </div>
    <RewardsTestEmail />
    <Details title="Vendite e avanzamento giornaliero">
      <p>Viola · movimento netto del giorno. Lime · totale progressivo.</p>
      <div className={styles.chart}>{data.daily.slice(-45).map(row => <div key={row.day} title={`${row.day} · ${kg(row.grams)} kg · ${kg(row.cumulative)} kg totali`}>
        <div className={styles.bars} aria-hidden="true"><span style={{ height:`${Math.abs(row.grams) * 100 / maxChart}%`, opacity:row.grams < 0 ? .45 : 1 }} /><span style={{ height:`${Math.max(0,row.cumulative) * 100 / maxChart}%` }} /></div>
        <time dateTime={row.day}>{row.day.slice(5)}</time>
      </div>)}</div>
      <Table labels={["Giorno","Kg netti","Kg cumulativi"]} rows={data.daily.slice(-45).map(row => [row.day,kg(row.grams),kg(row.cumulative)])} />
    </Details>
    <Details title="Configurazione e pubblicazione">
      <CampaignForm key={`${id}:${revision}`} campaign={campaign} nextEdition={nextEdition} act={act} report={setStatus} />
      <div className={styles.actions}>
        <button className={styles.link} disabled={busy} onClick={() => void act({ action:"duplicate", id, edition:nextEdition })}>Duplica come {edition(nextEdition)}</button>
        {campaign.state === "awarded" && <button className={styles.link} disabled={busy} onClick={() => void act({ action:"archive",id })}>Archivia edizione</button>}
      </div>
      {campaign.state === "draft" && <form className={styles.form} onSubmit={event => send(event, f => ({ action:"authorize", id, confirmed:f.has("confirmed"), reference:text(f,"reference") }))}>
        <label>Riferimento agli adempimenti e al regolamento approvato<input name="reference" required minLength={10} /></label>
        <label className={styles.check}><input type="checkbox" name="confirmed" required /> Confermo l’approvazione del regolamento e gli adempimenti necessari alla pubblicazione.</label>
        <div><button className={styles.cta} disabled={busy}>Autorizza e programma</button></div>
      </form>}
    </Details>
    <Details title="Partecipazioni e riconciliazione">
      <form className={styles.form} onSubmit={event => send(event, f => ({ action:"search", id, search:text(f,"search") }))}>
        <label>Numero ordine, email o codice ticket<input name="search" maxLength={180} autoComplete="off" /></label>
        <div><button disabled={busy} className={styles.cta}>Cerca</button></div>
      </form>
      <Table labels={["Ordine","Kg","Codice","Versione","Partecipante","Stato","Reso"]} rows={data.orders.map(row => [
        row.order_name,kg(row.grams),row.code,row.rule_version ?? "—",row.participantId?.slice(0,12) ?? "Da verificare",
        ticketStates[row.status] ?? "—",row.return_pending ? "In verifica" : "—"])} />
      <form className={styles.form} onSubmit={event => send(event, f => ({ action:"reconcile", id, orderId:`gid://shopify/Order/${text(f,"order")}`, reason:text(f,"reason") }))}>
        <label>ID numerico ordine Shopify<input name="order" inputMode="numeric" pattern="[1-9][0-9]{0,19}" required /></label>
        <label>Motivo della riconciliazione<input name="reason" minLength={10} required /></label>
        <div><button disabled={busy} className={styles.cta}>Accoda riconciliazione</button></div>
      </form>
      <Table labels={["Evento Shopify","Ordine","Ricevuto","Elaborato","Tentativi","Esito"]} rows={data.events.map(row => [row.topic,row.shopify_id,day(row.received_at),row.processed_at ? day(row.processed_at) : "—",row.attempts,row.last_error ?? "—"])} />
      <div className={styles.actions}><a className={styles.link} href={`${endpoint}?id=${id}&export=registry`}>Esporta registro completo JSON</a>
        <a className={styles.link} href={`${endpoint}?id=${id}&export=csv`}>Esporta partecipazioni CSV</a>
        <a className={styles.link} href={`${endpoint}?id=${id}&export=orders`}>Esporta ordini aderenti CSV</a>
        <a className={styles.link} href={`${endpoint}?id=${id}&export=reconciliation`}>Scarica report riconciliazione Shopify–Neon</a>
      </div>
    </Details>
    <Details title="Registro ufficiale e assegnazione">
      {campaign.state === "verification" && <form className={styles.form} onSubmit={event => send(event, f => ({ action:"freeze", id, reference:text(f,"reference") }))}>
        <label>Riferimento alla verifica del registro<input name="reference" required minLength={10} /></label>
        <div><button className={styles.cta} disabled={busy}>Congela registro</button></div>
      </form>}
      {data.snapshot ? <div className={styles.stack}>
        <p>Congelato il {day(data.snapshot.created_at)}</p><code>SHA-256 {data.snapshot.sha256}</code>
        <div className={styles.actions}><a className={styles.link} href={`${endpoint}?id=${id}&export=snapshot`}>Esporta snapshot JSON</a><a className={styles.link} href={`${endpoint}?id=${id}&export=valid`}>Esporta ticket validi CSV</a></div>
        <p>Consegna snapshot, impronta, regolamento e verbale di verifica al soggetto incaricato dell’assegnazione. Registra gli esiti a procedura conclusa.</p>
        {campaign.state !== "archived" && <form className={styles.form} onSubmit={event => send(event, f => ({
          action:"result", id, code:text(f,"code").toUpperCase(), role:text(f,"role"), reference:text(f,"reference"),
          acceptedAt:asRomeDate(f,"accepted"), deliveredAt:asRomeDate(f,"delivered"), publicName:f.has("public") ? text(f,"publicName") || null : null,
        }))}>
          <div className={styles.grid}>
            <label>Codice ticket<input name="code" required /></label>
            <label>Esito<select name="role"><option value="winner">Vincitore</option><option value="reserve">Riserva</option><option value="withdrawn">Rinuncia del vincitore</option></select></label>
            <label>Riferimento verbale<input name="reference" required minLength={10} /></label>
            <label>Accettazione (ora di Roma)<input name="accepted" type="datetime-local" /></label>
            <label>Consegna (ora di Roma)<input name="delivered" type="datetime-local" /></label>
            <label>Nome da pubblicare, se autorizzato<input name="publicName" maxLength={120} /></label>
          </div>
          <label className={styles.check}><input name="public" type="checkbox" /> Autorizzazione alla pubblicazione del nome verificata.</label>
          <div><button className={styles.cta} disabled={busy}>Registra esito</button></div>
        </form>}
      </div> : <p>Lo snapshot sarà disponibile a verifica completata.</p>}
      <Table labels={["Codice","Ruolo","Verbale","Accettato","Consegnato"]} rows={data.results.map(row => [row.code,row.role === "winner" ? "Vincitore" : row.role === "withdrawn" ? "Rinuncia" : "Riserva",row.official_ref,row.accepted_at ? day(row.accepted_at) : "—",row.delivered_at ? day(row.delivered_at) : "—"])} />
    </Details>
    <Details title="Audit log"><Table labels={["Data","Azione","Origine","Dettaglio"]} rows={data.audit.map(row => [day(row.at),row.action,row.actor,<code key="detail">{JSON.stringify(row.detail)}</code>])} /></Details>
    {campaign.config.ticketMode === aggregateTicketMode && <Details title="Simulatore ticket"><TicketSimulator version={campaign.config.rules.version} /></Details>}
    <Details title="Simulatore economico"><Simulator key={id} campaign={campaign} /></Details>
    <Details title="Generatore grafiche social e Ads"><RewardsGraphics campaign={campaign} /></Details>
  </div>;
}
