"use client";

import Image from "next/image";
import { kg } from "@/app/lib/rewards/format";
import { prizeProgress, type PublicPrizeLevel } from "@/app/lib/rewards/mega";
import styles from "./campaign.module.css";

export function MegaSpotlight({ prize, priority }: { prize: PublicPrizeLevel; priority: boolean }) {
  return <figure className={styles.megaSpotlight}>
    <Image src={prize.image} alt={prize.prize} width={1000} height={750} sizes="(max-width: 739px) 100vw, 50vw"
      unoptimized priority={priority} />
    <figcaption><span>Mega obiettivo · {kg(prize.grams)} kg</span><strong>{prize.prize}</strong>
      <small>{prize.winners} vincitore · Visual illustrativo</small></figcaption>
  </figure>;
}

export function MegaPrizeTrack({ levels, grams }: { levels: PublicPrizeLevel[]; grams: number | null }) {
  const { current, next } = prizeProgress(levels, grams ?? 0);
  return <section id="livelli-premio" className={styles.megaTrack} aria-labelledby="mega-track-title">
    <h3 id="mega-track-title">La scala dei premi</h3>
    <p>Vale solo il livello finale. I premi dei livelli precedenti non si sommano.</p>
    <ol>{levels.map(level => <li key={level.key} aria-current={level.key === current.key ? "step" : undefined}
      data-next={level.key === next?.key} data-reached={grams !== null && grams >= level.grams}>
      <figure>
        <Image src={level.image} alt="" width={320} height={195} unoptimized loading="lazy" />
        {level.key.startsWith("iphone") && level.winners > 1 && <span className={styles.megaMultiplicity}>×{level.winners}</span>}
      </figure>
      <small>{level.grams ? `${kg(level.grams)} kg` : "Premio base"}</small>
      <strong>{level.prize}</strong>
      <span>{level.winners} {level.winners === 1 ? "vincitore" : "vincitori"}</span>
    </li>)}</ol>
  </section>;
}
