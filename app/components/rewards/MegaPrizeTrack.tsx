"use client";

import Image from "next/image";
import { kg } from "@/app/lib/rewards/format";
import { prizeProgress, type PublicPrizeLevel } from "@/app/lib/rewards/mega";
import styles from "./campaign.module.css";

// Apple’s iPhone 18 Pro product viewer, burgundy finish.
const iphonePhoto = "/rewards/iphone-18-pro-apple.jpg";

function prizeVisual(level: PublicPrizeLevel, showOfficialIphone: boolean) {
  return showOfficialIphone && level.key === "iphone" && level.prize === "iPhone 18 Pro" &&
    !level.image.startsWith("/api/rewards/assets/")
    ? iphonePhoto : level.image;
}

export function MegaSpotlight({ prize, priority, showOfficialIphone }: { prize: PublicPrizeLevel; priority: boolean; showOfficialIphone: boolean }) {
  const image = prizeVisual(prize, showOfficialIphone);
  const officialPhoto = image === iphonePhoto;
  return <figure className={styles.megaSpotlight}>
    <div className={styles.megaImage} data-iphone-photo={officialPhoto}>
      <Image src={image} alt={prize.prize} width={1440} height={760} sizes="(max-width: 739px) 100vw, 50vw"
        unoptimized priority={priority} />
    </div>
    <figcaption><span>Premio massimo · {kg(prize.grams)} kg</span><strong>{prize.prize}</strong>
      <small>{prize.winners} {prize.winners === 1 ? "vincitore" : "vincitori"} · {officialPhoto ? "Immagine Apple · Finitura indicativa" : "Visual illustrativo"}</small></figcaption>
  </figure>;
}

export function MegaPrizeTrack({ levels, grams, showOfficialIphone }: { levels: PublicPrizeLevel[]; grams: number | null; showOfficialIphone: boolean }) {
  const { current, next } = prizeProgress(levels, grams ?? 0);
  return <section id="livelli-premio" className={styles.megaTrack} aria-labelledby="mega-track-title">
    <h3 id="mega-track-title">La scala dei premi</h3>
    <p>I premi sono alternativi e non cumulativi. Si assegna solo il premio del livello finale.</p>
    <ol>{levels.map((level, index) => {
      const image = prizeVisual(level, showOfficialIphone);
      const officialPhoto = image === iphonePhoto;
      return <li key={level.key} aria-current={level.key === current.key ? "step" : undefined}
        data-next={level.key === next?.key} data-reached={grams !== null && grams >= level.grams}>
        <figure data-iphone-photo={officialPhoto}>
          <Image src={image} alt="" width={320} height={195} unoptimized loading="lazy" />
          {level.key.startsWith("iphone") && level.winners > 1 && <span className={styles.megaMultiplicity}>×{level.winners}</span>}
        </figure>
        <small>{index === levels.length - 1 ? `Premio massimo · ${kg(level.grams)} kg` : level.grams ? `${kg(level.grams)} kg` : "Premio base"}</small>
        <strong>{level.prize}</strong>
        <span>{level.winners} {level.winners === 1 ? "vincitore" : "vincitori"}{!officialPhoto && " · Visual illustrativo"}</span>
        </li>;
    })}</ol>
  </section>;
}
