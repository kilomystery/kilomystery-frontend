import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Footer from "@/app/components/Footer";
import Header from "@/app/components/Header";
import { returnsPreview } from "@/app/components/returns/copy";
import { DemoProduct } from "@/app/components/experiences/DemoProduct";
import { CompareExperiences, ExperienceQuestions } from "@/app/components/experiences/ExperienceSections";
import styles from "@/app/components/experiences/experience.module.css";
import { normalizeLang } from "@/i18n/lang";

export const metadata: Metadata = { title:"Explorer Box – The Ultimate Experience",
  robots:{index:false,follow:false}, alternates:{canonical:null,languages:{}} };

export default async function ExplorerPage({params}:{params:Promise<{lang:string}>}) {
  if (!returnsPreview()) notFound();
  const lang=normalizeLang((await params).lang);
  return <><Header lang={lang}/><main className={styles.productPage}>
    <DemoProduct lang={lang} kind="explorer"/>
    <ExperienceQuestions lang={lang} line="explorer"/>
    <CompareExperiences lang={lang} exclude="explorer"/>
  </main><Footer lang={lang}/></>;
}
