"use client";

import { Suspense, useEffect, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { MESAGNE_PATH, mesagne, mesagneCampaign, mesagneDirections, mesagneDay, mesagneRemaining, mesagneShortDay, mesagneTime } from "@/app/config/mesagne";
import { trackMesagneDirections } from "@/app/lib/tracking";
import styles from "./mesagne.module.css";

type EventLinkProps = { className?: string; children: ReactNode };
function AttributedEventLink({ className, children }: EventLinkProps) {
  const search = useSearchParams();
  const query = mesagneCampaign(search).toString();
  return <a className={className} href={query ? `${MESAGNE_PATH}?${query}` : MESAGNE_PATH}>{children}</a>;
}

export function MesagneLink(props: EventLinkProps) {
  return (
    <Suspense fallback={<a className={props.className} href={MESAGNE_PATH}>{props.children}</a>}>
      <AttributedEventLink {...props} />
    </Suspense>
  );
}

export function MesagneBanner() {
  if (!mesagne.enabled) return null;
  return (
    <div className={styles.banner} lang="it">
      <MesagneLink className={styles.bannerLink}>
        <span aria-hidden="true">📍</span>
        <span>MESAGNE – DAL {mesagneShortDay.toUpperCase()} <span className={styles.bannerDivider}>|</span> KILOMYSTERY X BLACK MYSTERY</span>
        <span aria-hidden="true">↗</span>
      </MesagneLink>
    </div>
  );
}

export function MesagneCountdown() {
  const [remaining, setRemaining] = useState<ReturnType<typeof mesagneRemaining> | null>(null);
  useEffect(() => {
    const update = () => {
      const current = mesagneRemaining(Date.now());
      setRemaining(current);
      if (current.active) window.clearInterval(timer);
    };
    const timer = window.setInterval(update, 1000);
    update();
    return () => window.clearInterval(timer);
  }, []);

  if (remaining?.active) return <p className={styles.live} role="status">EVENTO IN CORSO</p>;
  return (
    <div className={styles.countdown} aria-label="Tempo all’apertura">
      {(["days", "hours", "minutes", "seconds"] as const).map((unit, index) => (
        <div key={unit}>
          <strong>{remaining ? String(remaining[unit]).padStart(2, "0") : "–"}</strong>
          <span>{["Giorni", "Ore", "Minuti", "Secondi"][index]}</span>
        </div>
      ))}
      <span className="sr-only">Apertura {mesagneDay} alle {mesagneTime}, ora italiana.</span>
    </div>
  );
}

export function MesagneDirections({ source, trackingEnabled, className = styles.outline, children }: EventLinkProps & {
  source: Parameters<typeof trackMesagneDirections>[0];
  trackingEnabled: boolean;
}) {
  return (
    <a className={className} href={mesagneDirections} target="_blank" rel="noopener noreferrer"
      onClick={() => { if (trackingEnabled) trackMesagneDirections(source); }}>
      {children} <span aria-hidden="true">↗</span>
    </a>
  );
}
