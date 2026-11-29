import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Footer from "@/app/components/Footer";
import Header from "@/app/components/Header";
import { returnsCopy, returnsName, returnsPreview } from "@/app/components/returns/copy";
import { DemoProduct } from "@/app/components/experiences/DemoProduct";
import { CompareExperiences, ExperienceQuestions } from "@/app/components/experiences/ExperienceSections";
import styles from "@/app/components/experiences/experience.module.css";
import { normalizeLang } from "@/i18n/lang";

type Props = { params: Promise<{ lang: string }>; searchParams:Promise<{format?:string}> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  if (!returnsPreview()) notFound();
  const lang = normalizeLang((await params).lang);
  return { title: `${returnsName} – by KiloMystery`, description: returnsCopy[lang].lead,
    robots: { index: false, follow: false }, alternates: { canonical: null, languages: {} } };
}

export default async function AmazonReturnsPage({ params, searchParams }: Props) {
  if (!returnsPreview()) notFound();
  const lang = normalizeLang((await params).lang);
  const {format} = await searchParams;
  return <>
    <Header lang={lang}/>
    <main className={styles.productPage}>
      <DemoProduct key={format ?? "M"} kind="returns" lang={lang} initialFormat={format==="S"||format==="XL"?format:"M"}/>
      <ExperienceQuestions lang={lang} line="returns"/>
      <CompareExperiences lang={lang} exclude="returns"/>
    </main>
    <Footer lang={lang}/>
  </>;
}
