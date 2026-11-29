import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Footer from "@/app/components/Footer";
import Header from "@/app/components/Header";
import MysteryShowroom from "@/app/components/home/MysteryShowroom";
import { returnsPreview } from "@/app/components/returns/copy";
import { CompareExperiences, ExperienceQuestions } from "@/app/components/experiences/ExperienceSections";
import { BoxStage } from "@/app/components/experiences/BoxStage";
import { experienceCopy } from "@/app/components/experiences/copy";
import styles from "@/app/components/experiences/experience.module.css";
import { normalizeLang } from "@/i18n/lang";

export const metadata:Metadata={title:"KiloMystery Box",robots:{index:false,follow:false},alternates:{canonical:null,languages:{}}};

export default async function PostalPage({params}:{params:Promise<{lang:string}>}) {
  if(!returnsPreview()) notFound();
  const lang=normalizeLang((await params).lang);
  const t=experienceCopy[lang];
  return <><Header lang={lang}/><main className={styles.productPage}>
    <header className={styles.postalTitle}><p className={styles.kicker}>{t.taglines[0]}</p><h1>KiloMystery Box</h1><p>{t.postal}</p></header>
    <div className={styles.postalJourney}><BoxStage lang={lang} kind="postal" selection="#prodotti"/></div>
    <MysteryShowroom lang={lang}/>
    <ExperienceQuestions lang={lang} line="postal"/>
    <CompareExperiences lang={lang} exclude="postal"/>
  </main><Footer lang={lang}/></>;
}
