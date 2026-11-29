"use client";

import Link from "next/link";
import Image from "next/image";
import type { Lang } from "@/i18n/lang";
import { returnsCopy, returnsFormats } from "../returns/copy";
import { MysteryPackage } from "../home/MysteryPackage";
import { useCartOffers } from "../cart/ExtraKg";
import { BoxStage } from "./BoxStage";
import { sceneImages } from "./box-choreography";
import { commercialCopy, experienceCopy, explorerPreviewDimensions, lineCopy, lineNames, linePaths, money, orderedLines, type Line } from "./copy";
import styles from "./experience.module.css";

export function Action({href,children}: {href:string;children:React.ReactNode}) {
  return <Link className={styles.action} href={href}>{children}<span aria-hidden="true">↗</span></Link>;
}

export function HomeExperiences({lang}:{lang:Lang}) {
  const t=experienceCopy[lang], c=commercialCopy[lang];
  const offers=useCartOffers();
  const prices=returnsFormats.flatMap(({id})=>{
    const offer=offers?.returns?.[id];
    return offer?.available?[Math.round(offer.price*100)]:[];
  });
  return <div className={styles.homeExperiences}>
    <section className={styles.homeLine} data-line="returns" aria-labelledby="home-returns-title">
      <div className={styles.artCopy}>
        <p className={styles.kicker}>{lineNames.returns} · {t.taglines[1]} <span className={styles.newBadge}>{c.new}</span></p>
        <h2 id="home-returns-title">{returnsCopy[lang].strip}</h2>
        <p>{lang==="it"?"Un mix casuale di resi Amazon non testati, confezionato da KiloMystery. Scegli il tuo formato, apri la box e scopri cosa contiene.":returnsCopy[lang].lead}</p>
        {prices.length>0&&<p className={styles.price}>{t.from} {money(lang,Math.min(...prices))}</p>}
        <Action href={`/${lang}${linePaths.returns}`}>{returnsCopy[lang].discover}</Action>
      </div>
      <BoxStage lang={lang} kind="returns" gallery scroll />
    </section>
    <section className={styles.homeLine} data-line="explorer" aria-labelledby="home-explorer-title">
      <div className={styles.artCopy}>
        <p className={styles.kicker}>{lineNames.explorer} · The Ultimate Experience <span className={styles.newBadge}>{c.new}</span></p>
        <h2 id="home-explorer-title">{t.explorerTitle}</h2>
        <p>{t.explorer}</p>
        <p className={styles.price}>{offers?.explorer&&money(lang,Math.round(offers.explorer.price*100))} <small>{explorerPreviewDimensions(lang)}</small></p>
        <Action href={`/${lang}${linePaths.explorer}`}>{t.explore}</Action>
      </div>
      <BoxStage lang={lang} kind="explorer" gallery scroll />
    </section>
  </div>;
}

export function LineMedia({line}:{line:Line}) {
  if(line==="postal") return <div className={styles.cardPostal}><MysteryPackage /></div>;
  return <Image src={sceneImages[line]} alt="" width={1200} height={800}
    sizes="(max-width: 680px) 92vw, (max-width: 1000px) 46vw, 400px" />;
}

export function CompareExperiences({lang,exclude}:{lang:Lang;exclude?:Line}) {
  const t=experienceCopy[lang];
  return <section className={styles.compare} aria-label={exclude?t.next:t.compare}>
    <h2>{exclude?t.next:t.compare}</h2>
    <div className={styles.compareGrid}>
      {orderedLines.filter(line=>line!==exclude).map(line=>{
        const copy=lineCopy(lang,line);
        return <article key={line} data-line={line}>
          <p className={styles.kicker}>{copy.tag}</p>
          <h3>{lineNames[line]}</h3>
          <p>{copy.description}</p>
          <Link className={styles.textLink} href={`/${lang}${linePaths[line]}`}>{copy.link} <span aria-hidden="true">↗</span></Link>
        </article>;
      })}
    </div>
  </section>;
}

export function ExperienceQuestions({lang,line}:{lang:Lang;line:Line}) {
  const t=experienceCopy[lang];
  const answers=[
    [t.faqFormat,line==="postal"?t.postalFormat:line==="returns"?t.returnsFormat:`${t.explorerFormat}. ${explorerPreviewDimensions(lang)}.`],
    [t.faqContents,line==="postal"?t.postal:line==="returns"?`${returnsCopy[lang].difference} ${t.untested}`:`${t.proportions} ${t.untested}`],

  ];
  return <section className={styles.questions} aria-label={t.details}><h2>{t.details}</h2>
    {answers.map(([question,answer])=><details key={question}><summary>{question}</summary><p>{answer}</p></details>)}
  </section>;
}
