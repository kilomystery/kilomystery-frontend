"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { useReducedMotion } from "framer-motion";
import type { PublicCampaign } from "@/app/lib/rewards/public";
import { estimate, type Line } from "@/app/lib/rewards/rules";
import { day, edition, kg, number, states } from "@/app/lib/rewards/format";
import { trackRewards } from "@/app/lib/tracking";
import { DEMO_REWARDS_STOPS } from "@/app/lib/rewards/demo-presentation";
import { campaignPace, daysBetweenRome, defaultDurationDays, milestoneGrams } from "@/app/lib/rewards/timing";
import base from "./rewards.module.css";
import styles from "./campaign.module.css";
import { RewardsLink } from "./RewardsLink";
import { useCart } from "../cart/CartProvider";
import { prizeProgress } from "@/app/lib/rewards/mega";
import { MegaPrizeTrack, MegaSpotlight } from "./MegaPrizeTrack";

type PublicState = { campaign: PublicCampaign | null; error: boolean; loaded: boolean; sample: number; selectSample: (value: number) => void };
const RewardsContext = createContext<PublicState>({ campaign: null, error: false, loaded: false, sample: 0, selectSample: () => {} });
export const useRewards = () => useContext(RewardsContext);

export function RewardsProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const [value, setValue] = useState<Omit<PublicState, "sample" | "selectSample">>({ campaign: null, error: false, loaded: false })
  const [sample, selectSample] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let request: AbortController | undefined;
    async function refresh() {
      if (document.visibilityState !== "visible") return;
      request?.abort();
      const current = new AbortController();
      request = current;
      try {
        const response = await fetch("/api/rewards/campaign", { signal: current.signal });
        if (!response.ok) throw new Error();
        const { campaign } = await response.json();
        if (!current.signal.aborted) setValue({ campaign, error: false, loaded: true });
      } catch {
        if (!current.signal.aborted) setValue(last => ({ ...last, error: true }));
      }
    }
    void refresh();
    const timer = setInterval(refresh, 45_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      request?.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [enabled]);
  return <RewardsContext.Provider value={{ ...value, sample, selectSample }}>{children}</RewardsContext.Provider>;
}

function PhoneIcon() {
  return <span className={styles.phoneIcon} aria-hidden="true" />;
}

export function RewardsAnnouncement({ lang }: { lang: string }) {
  const { campaign, error, sample } = useRewards();
  if (campaign?.state !== "active") return null;
  const grams = campaign.simulation ? sample : campaign.grams;
  const percent = campaign.simulation ? Math.min(100, sample * 100 / campaign.goal) : campaign.percent;
  const prize = campaign.prizeLevels ? prizeProgress(campaign.prizeLevels, grams ?? 0).current.prize : campaign.prize;
  return <RewardsLink href={`/${lang}/rewards`} className={styles.announcement}
    onClick={() => !campaign.demo && trackRewards("CTA", campaign.edition)}>
    <PhoneIcon />
    <span className={styles.announcementCopy}><strong>{campaign.prizeLevels ? `Mega Rewards · ${prize}` : `${prize} in palio`}</strong>
      {!error && grams !== null && percent !== null && <span className={styles.announcementProgress}>
        {kg(grams)} / {kg(campaign.goal)} kg <span aria-hidden="true">·</span> {number(percent)}%
      </span>}
      {campaign.demo && <small>Demo</small>}</span>
    <span aria-hidden="true" className={styles.announcementArrow}>↗</span>
  </RewardsLink>;
}

export function RewardsHeroNote() {
  const { campaign } = useRewards();
  if (campaign?.state !== "active") return null;
  return <a href="#rewards" className={styles.heroNote} onClick={() => !campaign.demo && trackRewards("CTA", campaign.edition)}>
    <PhoneIcon />
    <span>Acquista una Mystery Box e partecipa a <strong>{campaign.title}</strong>{campaign.demo && <small> · Preview</small>}</span>
    <span aria-hidden="true">↘</span>
  </a>;
}

export function AnimatedNumber({ value, format = number }: { value: number; format?: (value: number) => string }) {
  const reduced = useReducedMotion();
  const [display, setDisplay] = useState(value);
  const current = useRef(value);
  useEffect(() => {
    const previous = current.current;
    if (reduced || previous === value) {
      current.current = value;
      setDisplay(value);
      return;
    }
    let frame = 0;
    const start = performance.now();
    function tick(timestamp: number) {
      const progress = Math.min(1, Math.max(0, (timestamp - start) / 620));
      current.current = Math.round(previous + (value - previous) * (1 - (1 - progress) ** 3));
      setDisplay(current.current);
      if (progress < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, reduced]);
  return <><span className="sr-only">{format(value)}</span><span aria-hidden="true">{format(reduced ? value : display)}</span></>;
}

export function PrizeScene({ campaign, miniature = false, priority = false }: { campaign: PublicCampaign; miniature?: boolean; priority?: boolean }) {
  const scene = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const images = campaign.images.slice(0, miniature ? 1 : 2);
  function reset() {
    scene.current?.style.setProperty("--pitch", "0deg");
    scene.current?.style.setProperty("--yaw", "0deg");
  }

  return <div className={`${styles.scene} ${miniature ? styles.miniature : ""}`} ref={scene}
    data-motion-paused={paused}
    onPointerLeave={reset}
    onPointerMove={event => {
      if (miniature || reduced || paused || event.pointerType !== "mouse" || !scene.current) return;
      const { left, top, width, height } = scene.current.getBoundingClientRect();
      scene.current.style.setProperty("--yaw", `${(event.clientX - left - width / 2) * 8 / width}deg`);
      scene.current.style.setProperty("--pitch", `${(height / 2 - event.clientY + top) * 8 / height}deg`);
    }}>
    <div className={styles.stageGlow} aria-hidden="true" />
    <div className={styles.stageOrbit} aria-hidden="true" />
    <div className={styles.stageFloor} aria-hidden="true" />
    <div className={styles.stageTilt}>
      <div className={`${styles.stageFloat} ${images.length > 1 ? styles.pair : ""}`}>
        {images.length ? images.map((image, index) => <Image key={image} src={image} alt={image.includes("prize-concept") ? "Visual illustrativo di uno smartphone" : index === 0 ? campaign.prize : `${campaign.prize}, vista aggiuntiva`}
          width={620} height={740} sizes={miniature ? "160px" : "(max-width: 740px) 48vw, 480px"} unoptimized priority={priority && index === 0} />)
          : <div className={styles.phonePlaceholder} aria-hidden="true">
            <div className={styles.phoneBack} />
            <div className={styles.phoneFront}><div className={styles.phoneGlass}><span>KM</span></div></div>
          </div>}
      </div>
    </div>
    {!miniature && <div className={styles.stageLabel}>
      <span>EDIZIONE {edition(campaign.edition)}</span>
      {(!images.length || images[0].includes("prize-concept")) && <span className={styles.placeholderTag}>Visual illustrativo</span>}
      <button type="button" className={styles.pauseMotion} aria-label={paused ? "Riprendi movimento del premio" : "Metti in pausa il movimento del premio"}
        onClick={() => { reset(); setPaused(!paused); }}>{paused ? "▶" : "Ⅱ"}</button>
    </div>}
  </div>;
}

function CampaignClock({ campaign }: { campaign: PublicCampaign }) {
  const [now, setNow] = useState<number | null>(null);
  const demoStart = useRef<number | null>(null);
  useEffect(() => {
    demoStart.current ??= Date.now();
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);
  const simulated = campaign.demo && campaign.simulation === true;
  const demoEnd = simulated && demoStart.current !== null
    ? demoStart.current + (campaign.durationDays ?? defaultDurationDays) * 86_400_000 : null;
  const ends = simulated ? demoEnd : campaign.ends ? Date.parse(campaign.ends) : null;
  const scheduled = campaign.state === "scheduled" && !!campaign.starts;
  const deadline = scheduled ? Date.parse(campaign.starts!) : ends;
  if (now === null || deadline === null || (campaign.state !== "active" && !scheduled)) return null;
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
  const timing = !campaign.prizeLevels && ends && !scheduled && campaign.starts && campaign.grams !== null
    ? campaignPace(campaign.grams, campaign.goal, Date.parse(campaign.starts), ends, now) : null;
  const groups = [["Giorni", Math.floor(seconds / 86400)], ["Ore", Math.floor(seconds / 3600) % 24],
    ["Minuti", Math.floor(seconds / 60) % 60], ["Secondi", seconds % 60]] as const;
  return <div className={styles.clock}>
    <p>{scheduled ? "Apertura tra" : simulated ? "Countdown dimostrativo" : "Tempo rimanente"}</p>
    <div className={styles.clockDigits} role="timer">{groups.map(([label, value]) => <span key={label}>
      <strong>{String(value).padStart(2, "0")}</strong><small>{label}</small>
    </span>)}</div>
    {timing?.gramsPerDay != null && <small>Per arrivare all’obiettivo: {kg(timing.gramsPerDay)} kg/giorno</small>}
    {timing?.forecast != null && <small>Traguardo stimato: {day(new Date(timing.forecast))}</small>}
  </div>;
}

function CampaignProgress({ campaign, unavailable }: { campaign: PublicCampaign; unavailable: boolean }) {
  const simulated = campaign.demo && campaign.simulation === true;
  const milestones = campaign.prizeLevels?.slice(1).map(level => level.grams) ?? [...milestoneGrams.filter(mark => mark < campaign.goal), campaign.goal];
  const scale = campaign.prizeLevels;
  const prize = scale && prizeProgress(scale, campaign.grams ?? 0);
  const weight = campaign.grams;
  const before = useRef({ edition: campaign.edition, weight });
  const [celebration, setCelebration] = useState<number | null>(null);
  useEffect(() => {
    if (before.current.edition === campaign.edition && before.current.weight !== null && weight !== null && weight > before.current.weight) {
      const crossed = (scale?.slice(1).map(level => level.grams) ?? [...milestoneGrams.filter(mark => mark < campaign.goal), campaign.goal])
        .filter(mark => mark > before.current.weight! && mark <= weight).at(-1);
      if (crossed) setCelebration(crossed);
    }
    if (before.current.edition !== campaign.edition || (weight !== null && celebration !== null && weight < celebration)) setCelebration(null);
    before.current = { edition: campaign.edition, weight };
  }, [weight, campaign.edition, campaign.goal, celebration, scale]);
  return <div className={styles.progressCard}>
    <div className={styles.progressStatus}><span aria-hidden="true" />{states[campaign.state]}{simulated && " · Simulazione"}</div>
    {unavailable ? <p role="status">Aggiornamento del contatore temporaneamente non disponibile.</p> :
      campaign.grams !== null && campaign.percent !== null && campaign.remaining !== null && <>
        <div className={styles.progressNumbers}>
          <div><strong><AnimatedNumber value={campaign.grams} format={kg} /></strong><span> / {kg(campaign.goal)} kg</span></div>
          <span>{number(campaign.percent)}% <span className={styles.completed}>completato</span></span>
        </div>
        <div className={styles.track} role="progressbar" aria-label="Obiettivo Rewards" aria-valuemin={0} aria-valuemax={100}
          aria-valuenow={campaign.percent} aria-valuetext={`${kg(campaign.grams)} kg su ${kg(campaign.goal)} kg`}>
          <span className={styles.trackFill} style={{ width: `${campaign.percent}%` }} />
          {milestones.slice(0, -1).map(mark => <span className={styles.trackMark} aria-hidden="true" key={mark} style={{ left: `${100 * mark / campaign.goal}%` }} />)}
        </div>
        <ul className={styles.milestones} aria-label="Soglie dell’obiettivo">
          {milestones.map(mark => <li key={mark} data-reached={campaign.grams! >= mark} data-celebration={celebration === mark}>{kg(mark)} kg</li>)}
        </ul>
        {celebration !== null && <p className="sr-only" role="status">Soglia di {kg(celebration)} kg raggiunta</p>}
        {prize ? <div className={styles.megaStatus}>
          <div><small>{["closed","awarded","archived"].includes(campaign.state) ? "Montepremi finale" : "Premio raggiunto · soggetto a verifica"}</small>
            <strong data-testid="current-prize">{prize.current.prize}</strong>
            <span>{prize.current.winners} {prize.current.winners === 1 ? "vincitore" : "vincitori"}</span></div>
          <div><small>{prize.next ? "Prossimo premio" : "Livello massimo raggiunto"}</small>
            <strong data-testid="next-prize">{prize.next?.prize ?? "Livello massimo raggiunto"}</strong>
            {prize.next && <span>Mancano {kg(prize.next.grams - campaign.grams)} kg</span>}</div>
        </div> : <p className={styles.remaining}>{campaign.remaining > 0 ? `Mancano ${kg(campaign.remaining)} kg all’obiettivo.` : "Obiettivo raggiunto."}</p>}
      </>}
    <div className={styles.progressMeta}>
      {campaign.state === "scheduled" && campaign.starts && <span>Apertura <time dateTime={campaign.starts}>{day(campaign.starts)}</time></span>}
      {campaign.ends && <span>Chiusura massima <time dateTime={campaign.ends}>{day(campaign.ends)}</time></span>}
      {!unavailable && campaign.updated && campaign.grams !== null && <span>Aggiornato <time dateTime={campaign.updated}>{day(campaign.updated)}</time></span>}
      {simulated && <span>La campagna ufficiale è in bozza.</span>}
    </div>
    {!unavailable && (simulated || (!campaign.simulation && campaign.state !== "draft")) && <CampaignClock campaign={campaign} />}
  </div>;
}

export function RewardsPanel({ lang, landing = false, initial, failed = false }: {
  lang: string; landing?: boolean; initial?: PublicCampaign | null; failed?: boolean;
}) {
  const { campaign: live, error, loaded, sample, selectSample } = useRewards();
  const source = loaded ? live : initial;
  const unavailable = error || (failed && !live);
  if (!source) return unavailable ? <p className={base.section} role="status">Aggiornamento Rewards temporaneamente non disponibile.</p> : null;
  if (!landing && source.state !== "active") return null;
  const simulated = source.demo && source.simulation === true;
  const samplePrize = source.prizeLevels && prizeProgress(source.prizeLevels, sample).current;
  const campaign: PublicCampaign = simulated ? {
    ...source, grams: sample, remaining: Math.max(0, source.goal - sample), percent: Math.min(100, sample * 100 / source.goal),
    state: !source.prizeLevels && sample >= source.goal ? "goal_reached" : source.state,
    ...(samplePrize ? { prize: samplePrize.prize, winners: samplePrize.winners, images: [samplePrize.image] } : {}),
  } : source;
  const Heading = landing ? "h1" : "h2";
  const headingId = landing ? "rewards-title" : "home-rewards-title";
  const rules = campaign.rules.url;
  const maxPrize = campaign.prizeLevels?.at(-1);
  const iphoneHeadline = landing && maxPrize?.prize === "iPhone 18 Pro";
  const showOfficialIphone = iphoneHeadline && simulated && campaign.edition === 1;
  const rulesHref = maxPrize ? `/${lang}/rewards/regolamento` : landing ? "#regolamento-rewards" : `/${lang}/rewards#regolamento-rewards`;
  const duration = campaign.durationDays || daysBetweenRome(campaign.starts, campaign.ends) || defaultDurationDays;
  const hasSelector = source.state === "active" && !!source.ticketMode && Object.keys(source.variants).length > 0;
  const purchaseTarget = hasSelector ? "#mystery-box" : `/${lang}#prodotti`;
  const purchaseHref = landing ? purchaseTarget : "#prodotti";
  const track = (action: "CTA" | "Rules") => {
    if (!campaign.demo) trackRewards(action, campaign.edition);
  };
  const description = maxPrize
    ? "30 giorni, senza proroghe né chiusura anticipata. Tutti i ticket validi concorrono allo stesso montepremi finale. Si assegna un solo premio al vincitore, secondo il livello finale."
    : campaign.description || `Le Mystery Box idonee acquistate online ti danno ticket digitali. La partecipazione si chiude a ${kg(campaign.goal)} kg venduti o alla scadenza prevista dal regolamento.`;

  const actions = <div className={styles.promoActions}>
          <RewardsLink id={landing ? "rewards-primary-purchase" : undefined} className={styles.button} href={purchaseHref} onClick={() => track("CTA")}>Scegli la tua Mystery Box <span aria-hidden="true">↗</span></RewardsLink>
          <RewardsLink className={styles.textLink} href={landing ? "#come-partecipare" : `/${lang}/rewards#come-partecipare`} onClick={() => track("CTA")}>Scopri come partecipare <span aria-hidden="true">↘</span></RewardsLink>
          {rules ? <a className={styles.rulesLink} href={rules} onClick={() => track("Rules")}>Regolamento</a> :
            campaign.simulation ? <RewardsLink className={styles.rulesLink} href={rulesHref}>Bozza del regolamento</RewardsLink> : null}
        </div>;
  return <section id={landing ? undefined : "rewards"} className={`${styles.promo} ${landing ? styles.landingHero : styles.homePromo}`} aria-labelledby={headingId}>
    <div className={styles.promoInner}>
      <div className={styles.promoHeading}>
        <p className={styles.eyebrow}>{campaign.title} <span>—</span> Edizione {edition(campaign.edition)}</p>
        {campaign.demo && <p className={styles.demoLabel}>{simulated ? "Demo · Campagna in bozza" : "Preview riservata · Collaudo"}</p>}
        <Heading id={headingId} className={iphoneHeadline ? styles.commercialTitle : undefined}>{iphoneHeadline ? <>Acquista pacchi non reclamati. <em>Puoi vincere un iPhone 18 Pro.</em></> : maxPrize ? <>30 giorni. 3 livelli. <em>Un solo montepremi.</em></> : source.state === "active"
          ? landing
            ? <><span>{duration} giorni.</span>{" "}<span>{kg(campaign.goal)} kg.</span>{" "}<em>{campaign.winners === 1 ? "Un vincitore." : `${campaign.winners} vincitori.`}</em></>
            : <><span>{kg(campaign.goal)} kg.</span>{" "}<span>{duration} giorni.</span>{" "}<em>{/\biPhone\b/i.test(campaign.prize) ? "Un iPhone in palio." : "Un premio in palio."}</em></>
          : "KiloMystery Rewards"}</Heading>
        {iphoneHeadline ? <p className={styles.commercialSubtitle}>30 giorni. Un vincitore. Un premio che cresce con i kg acquistati dalla community.</p> :
          <p className={styles.prizeTitle}>{maxPrize ? "Premio base" : source.state === "active" ? "In palio" : "Premio dell’edizione"} <strong>{campaign.prizeLevels?.[0].prize ?? campaign.prize}</strong></p>}
      </div>
      {maxPrize ? <MegaSpotlight prize={maxPrize} priority={landing} showOfficialIphone={showOfficialIphone} /> : <PrizeScene campaign={campaign} priority={landing} />}
      <div className={styles.promoDetails} data-mega={Boolean(maxPrize)}>
        {maxPrize && actions}
        {iphoneHeadline && <p className={styles.prizeTerms}><strong>Premio massimo a {kg(maxPrize.grams)} kg.</strong> I premi sono alternativi. Si assegna solo il premio del livello finale, dopo la verifica.</p>}
        <p className={styles.lead}>{description}</p>
        <CampaignProgress campaign={campaign} unavailable={unavailable} />
        {!maxPrize && actions}
      </div>
    </div>
    {simulated && <fieldset className={styles.simulator}>
      <legend>Simula l’avanzamento</legend>
      {DEMO_REWARDS_STOPS.map(value => <button key={value} type="button" aria-pressed={sample === value}
        onClick={() => selectSample(value)}>{kg(value)} kg</button>)}
    </fieldset>}
    {campaign.prizeLevels && <MegaPrizeTrack levels={campaign.prizeLevels} grams={unavailable ? null : campaign.grams} showOfficialIphone={showOfficialIphone} />}
  </section>;
}

export function RewardsEstimate({ lines, lang, cart = false, purchasedGrams }: { lines: Line[]; lang: string; cart?: boolean; purchasedGrams?: number }) {
  const { campaign, error } = useRewards();
  if (error || campaign?.state !== "active" || !campaign.ticketMode) return null;
  const result = estimate(campaign, lines);
  if (!result.grams && !cart) return null;
  const follow = (action: "Rules" | "EligibleVariant") => {
    if (!campaign.demo) trackRewards(action, campaign.edition);
  };
  return <aside className={styles.rewardSummary} aria-label="Partecipazioni stimate">
    <div className={styles.rewardThumb}>
      {campaign.images[0] ? <Image src={campaign.images[0]} alt="" width={58} height={72} loading="lazy" unoptimized /> : <PhoneIcon />}
    </div>
    <div>
      <p className={styles.eyebrow}>{campaign.title}{campaign.demo && " · Demo"}</p>
      <p className={styles.rewardSummaryCount} aria-live="polite"><strong><AnimatedNumber value={result.tickets} /></strong> partecipazioni stimate <span>· {kg(result.grams)} kg conteggiabili</span></p>
      {cart && purchasedGrams !== undefined && <p>Peso acquistato · {kg(purchasedGrams)} kg</p>}
      {cart && <p>I ticket vengono confermati dopo il pagamento e la verifica dell’ordine.</p>}
      <p>{campaign.prizeLevels ? "Tutti i ticket validi concorrono al livello finale." : `${campaign.prize} in palio`} <span aria-hidden="true">·</span>{" "}
        {campaign.rules.url ? <a href={campaign.rules.url} onClick={() => follow("Rules")}>Regolamento</a> :
          <RewardsLink href={`/${lang}/rewards#regolamento-rewards`} onClick={() => follow("EligibleVariant")}>Condizioni</RewardsLink>}</p>
    </div>
  </aside>;
}

export function RewardsLandingTracking({ campaign }: { campaign: PublicCampaign }) {
  useEffect(() => {
    if (campaign.demo) return;
    let tracked = false;
    function report() {
      if (tracked || window.__kmConsentChoice !== "accept") return;
      tracked = true;
      trackRewards("View", campaign.edition);
    }
    report();
    window.addEventListener("km:consent", report);
    return () => window.removeEventListener("km:consent", report);
  }, [campaign.demo, campaign.edition]);
  return null;
}

export function RewardsTrackedDetails({ campaign, children }: { campaign: PublicCampaign; children: ReactNode }) {
  return <details className={base.details} onToggle={event => {
    if (event.currentTarget.open && !campaign.demo) trackRewards("TicketTable", campaign.edition);
  }}><summary>Tabella kg e partecipazioni</summary>{children}</details>;
}

export function RewardsFinalCTA({ campaign, lang }: { campaign: PublicCampaign; lang: string }) {
  return <RewardsLink href={`/${lang}#prodotti`} className={styles.button} onClick={() => !campaign.demo && trackRewards("CTA", campaign.edition)}>Scegli la tua Mystery Box</RewardsLink>;
}

export function RewardsMobilePurchase({ initial }: { initial: PublicCampaign }) {
  const { cartOpen } = useCart();
  const { campaign: live, loaded, error } = useRewards();
  const campaign = loaded ? live : initial;
  const eligible = !error && campaign?.state === "active" && !!campaign.ticketMode && Object.keys(campaign.variants).length > 0;
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!eligible) return;
    const hero = document.getElementById("rewards-primary-purchase");
    const products = document.getElementById("selettore-ticket");
    const boxes = document.getElementById("mystery-box");
    if (!hero || !products || !boxes || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(() => {
      const within = (element: HTMLElement) => {
        const rect = element.getBoundingClientRect();
        return rect.top < window.innerHeight && rect.bottom > 0;
      };
      setVisible(hero.getBoundingClientRect().bottom < 0 && !within(products) && !within(boxes));
    });
    for (const element of [hero, products, boxes]) observer.observe(element);
    return () => observer.disconnect();
  }, [eligible]);
  if (!eligible || !visible || !campaign || cartOpen) return null;
  return <a className={styles.mobilePurchase} href="#selettore-ticket" onClick={() => !campaign.demo && trackRewards("CTA", campaign.edition)}>
    Scegli la tua Mystery Box <span aria-hidden="true">↗</span>
  </a>;
}
