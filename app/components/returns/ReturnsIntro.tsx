import Link from "next/link";
import type { Lang } from "@/i18n/lang";
import { returnsCopy, returnsPath } from "./copy";
import { ReturnsVisual } from "./ReturnsVisual";
import styles from "./returns.module.css";

export function ReturnsIntro({ lang }: { lang: Lang }) {
  const copy = returnsCopy[lang];
  return <section className={styles.intro} aria-labelledby="returns-intro-title">
    <div className={styles.introInner}>
      <div className={styles.introCopy}>
        <h2 id="returns-intro-title">{copy.strip}</h2>
        <p>{copy.intro}</p>
        <Link className={styles.action} href={`/${lang}${returnsPath}`}>{copy.discover}<span aria-hidden="true">↗</span></Link>
      </div>
      <ReturnsVisual lang={lang} />
    </div>
  </section>;
}
