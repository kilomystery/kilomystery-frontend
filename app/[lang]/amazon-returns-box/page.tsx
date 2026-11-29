import type { Metadata } from "next";
import { localizedAlternates } from "@/src/seo/site";
import Footer from "@/app/components/Footer";
import Header from "@/app/components/Header";
import { returnsCopy, returnsName, returnsPreview } from "@/app/components/returns/copy";
import { CommercialProduct } from "@/app/components/experiences/CommercialProduct";
import { CompareExperiences, ExperienceQuestions } from "@/app/components/experiences/ExperienceSections";
import styles from "@/app/components/experiences/experience.module.css";
import { normalizeLang } from "@/i18n/lang";

type Props = { params: Promise<{ lang: string }>; searchParams:Promise<{format?:string}> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = normalizeLang((await params).lang);
  const title=`${returnsName} – by KiloMystery`;
  const description=returnsCopy[lang].lead;
  const alternates=localizedAlternates(lang,"/amazon-returns-box");
  return {title,description,alternates,openGraph:{title,description,url:alternates.canonical},
    robots:returnsPreview()?{index:false,follow:false}:undefined};
}

export default async function AmazonReturnsPage({ params, searchParams }: Props) {
  const lang = normalizeLang((await params).lang);
  const {format} = await searchParams;
  return <>
    <Header lang={lang}/>
    <main className={styles.productPage}>
      <CommercialProduct key={format ?? "M"} kind="returns" lang={lang} preview={returnsPreview()} initialFormat={format==="S"||format==="XL"?format:"M"}/>
      <ExperienceQuestions lang={lang} line="returns"/>
      <CompareExperiences lang={lang} exclude="returns"/>
    </main>
    <Footer lang={lang}/>
  </>;
}
