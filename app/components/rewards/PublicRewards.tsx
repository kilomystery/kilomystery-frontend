"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import type { PublicCampaign } from "@/app/lib/rewards/public";
import { estimate, type Line } from "@/app/lib/rewards/rules";
import { day, edition, kg, number, states } from "@/app/lib/rewards/format";
import { trackRewards } from "@/app/lib/tracking";
import styles from "./rewards.module.css";

type PublicState = { campaign: PublicCampaign | null; error: boolean; loaded: boolean };
const RewardsContext = createContext<PublicState>({ campaign: null, error: false, loaded: false });
export const useRewards = () => useContext(RewardsContext);

export function RewardsProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const [value, setValue] = useState<PublicState>({ campaign: null, error: false, loaded: false });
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
  return <RewardsContext.Provider value={value}>{children}</RewardsContext.Provider>;
}

export function RewardsAnnouncement({ lang }: { lang: string }) {
  const { campaign } = useRewards();
  if (campaign?.state !== "active") return null;
  return <Link href={`/${lang}/rewards`} className={styles.announcement}
    onClick={() => !campaign.demo && trackRewards("CTA", campaign.edition)}>
    {campaign.demo ? "Anteprima dimostrativa · " : ""}{campaign.title} {edition(campaign.edition)} · Scopri il premio in palio
  </Link>;
}

function AnimatedKg({ grams }: { grams: number }) {
  const reduced = useReducedMotion();
  const [value, setValue] = useState(grams);
  const current = useRef(grams);
  useEffect(() => {
    const previous = current.current;
    if (reduced || previous === grams) {
      current.current = grams;
      return;
    }
    let frame = 0;
    const start = performance.now();
    function tick(timestamp: number) {
      const progress = Math.min(1, (timestamp - start) / 650);
      current.current = Math.round(previous + (grams - previous) * progress);
      setValue(current.current);
      if (progress < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [grams, reduced]);
  return <><span className="sr-only">{kg(grams)}</span><span aria-hidden="true">{kg(reduced ? grams : value)}</span></>;
}

export function RewardsPanel({ lang, landing = false, initial, failed = false }: {
  lang: string; landing?: boolean; initial?: PublicCampaign | null; failed?: boolean;
}) {
  const { campaign: current, error, loaded } = useRewards();
  const campaign = loaded ? current : initial;
  const unavailable = error || (failed && !current);
  const reduced = useReducedMotion();
  if (!campaign) return unavailable ? <p className={styles.section} role="status">Aggiornamento Rewards temporaneamente non disponibile.</p> : null;
  if (!landing && campaign.state !== "active") return null;
  const Heading = landing ? "h1" : "h2";
  const href = landing ? `/${lang}#prodotti` : "#prodotti";
  const tracked = (action: "CTA" | "Rules") => {
    if (!campaign.demo) trackRewards(action, campaign.edition);
  };
  return <motion.section className={styles.section} aria-labelledby={landing ? "rewards-title" : "home-rewards-title"}
    initial={landing || reduced ? false : { opacity: .75, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .2 }}>
    {campaign.demo && <p className={styles.demo}>Anteprima dimostrativa. Dati di esempio.</p>}
    <div className={`${styles.panel} ${campaign.images.length ? styles.withImage : ""}`}>
      <div>
        <p className={styles.kicker}>{campaign.title} {edition(campaign.edition)} · {states[campaign.state]}</p>
        <Heading id={landing ? "rewards-title" : "home-rewards-title"}>{kg(campaign.goal)} kg. {campaign.prize}. {campaign.winners === 1 ? "Un vincitore." : `${campaign.winners} vincitori.`}</Heading>
        {campaign.description && <p className={styles.copy}>{campaign.description}</p>}
        {unavailable ? <p role="status">Aggiornamento del contatore temporaneamente non disponibile.</p> : campaign.grams != null && campaign.percent != null && campaign.remaining != null && (
          <div className={styles.counter}>
            <strong><AnimatedKg grams={campaign.grams} /> / {kg(campaign.goal)} kg</strong>
            <div className={styles.progress} role="progressbar" aria-label="Obiettivo Rewards" aria-valuemin={0} aria-valuemax={100} aria-valuenow={campaign.percent}>
              <span style={{ width: `${campaign.percent}%` }} />
            </div>
            <span>{number(campaign.percent)}% completato · {kg(campaign.remaining)} kg mancanti</span>
          </div>
        )}
        <div className={styles.meta}>
          {campaign.state === "scheduled" && campaign.starts && <span>Apertura <time dateTime={campaign.starts}>{day(campaign.starts)}</time></span>}
          {campaign.ends && <span>Chiusura massima <time dateTime={campaign.ends}>{day(campaign.ends)}</time></span>}
          {!unavailable && campaign.updated && campaign.grams != null && <span>Aggiornato <time dateTime={campaign.updated}>{day(campaign.updated)}</time></span>}
        </div>
        <div className={styles.actions}>
          <Link className={styles.cta} href={href} onClick={() => tracked("CTA")}>Acquista le Mystery Box <span aria-hidden="true">&nbsp;↗</span></Link>
          {!landing && <Link className={styles.link} href={`/${lang}/rewards`} onClick={() => tracked("CTA")}>Scopri Rewards</Link>}
          {campaign.rules.url && <a className={styles.link} href={campaign.rules.url} onClick={() => tracked("Rules")}>Regolamento</a>}
        </div>
      </div>
      {campaign.images[0] && <div className={styles.visual}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={campaign.images[0]} alt={campaign.prize} loading={landing ? "eager" : "lazy"} decoding="async" />
      </div>}
    </div>
  </motion.section>;
}

export function RewardsEstimate({ lines, lang }: { lines: Line[]; lang: string }) {
  const { campaign, error } = useRewards();
  if (error || campaign?.state !== "active" || !campaign.ticketMode) return null;
  const result = estimate(campaign, lines);
  if (!result.grams) return null;
  return <p className={styles.estimate}>
    {campaign.demo ? "Demo · " : ""}<Link className={styles.link} href={`/${lang}/rewards`} onClick={() => !campaign.demo && trackRewards("EligibleVariant", campaign.edition)}>Rewards</Link>
    {" · "}{result.tickets} partecipazioni stimate · {kg(result.grams)} kg conteggiabili
  </p>;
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
  return <details className={styles.details} onToggle={event => {
    if (event.currentTarget.open && !campaign.demo) trackRewards("TicketTable", campaign.edition);
  }}><summary>Tabella kg e partecipazioni</summary>{children}</details>;
}

export function RewardsFinalCTA({ campaign, lang }: { campaign: PublicCampaign; lang: string }) {
  return <Link href={`/${lang}#prodotti`} className={styles.cta} onClick={() => !campaign.demo && trackRewards("CTA", campaign.edition)}>Scegli la tua Mystery Box</Link>;
}
