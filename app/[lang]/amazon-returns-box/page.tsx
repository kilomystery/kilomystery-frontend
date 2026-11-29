import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Footer from "@/app/components/Footer";
import Header from "@/app/components/Header";
import { returnsCopy, returnsName, returnsPreview } from "@/app/components/returns/copy";
import { ReturnsSelector } from "@/app/components/returns/ReturnsSelector";
import { ReturnsVisual } from "@/app/components/returns/ReturnsVisual";
import styles from "@/app/components/returns/returns.module.css";
import { normalizeLang } from "@/i18n/lang";

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  if (!returnsPreview()) notFound();
  const lang = normalizeLang((await params).lang);
  return { title: `${returnsName} – by KiloMystery`, description: returnsCopy[lang].lead,
    robots: { index: false, follow: false }, alternates: { canonical: null, languages: {} } };
}

export default async function AmazonReturnsPage({ params }: Props) {
  if (!returnsPreview()) notFound();
  const lang = normalizeLang((await params).lang);
  const copy = returnsCopy[lang];

  return <>
    <Header lang={lang} />
    <main className={styles.landing}>
      <div className={styles.landingHero}>
        <div className={styles.heroHeading}>
          <p className={styles.preview}>{copy.preview}</p>
          <h1>{returnsName}<span>by KiloMystery</span></h1>
          <p className={styles.lead}>{copy.lead}</p>
        </div>
        <div className={styles.heroVisual}><ReturnsVisual lang={lang} priority /></div>
        <ReturnsSelector lang={lang} />
      </div>
      <section className={styles.details} aria-labelledby="returns-categories">
        <h2 id="returns-categories">{copy.categoriesTitle}</h2>
        <ul className={styles.categories}>{copy.categories.map(category => <li key={category}>{category}</li>)}</ul>
        <div className={styles.explain}>
          <section><h3>{copy.differenceTitle}</h3><p>{copy.difference}</p></section>
          <section><h3>{copy.conditionTitle}</h3><p>{copy.condition}</p></section>
        </div>
      </section>
    </main>
    <Footer lang={lang} />
  </>;
}
