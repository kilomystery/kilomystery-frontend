import type { Metadata } from "next";
import { localizedAlternates } from "@/src/seo/site";
import Footer from "@/app/components/Footer";
import Header from "@/app/components/Header";
import { CommercialProduct } from "@/app/components/experiences/CommercialProduct";
import { returnsPreview } from "@/app/components/returns/copy";
import { CompareExperiences, ExperienceQuestions } from "@/app/components/experiences/ExperienceSections";
import { experienceCopy } from "@/app/components/experiences/copy";
import styles from "@/app/components/experiences/experience.module.css";
import { normalizeLang } from "@/i18n/lang";

export async function generateMetadata({params}:{params:Promise<{lang:string}>}):Promise<Metadata> {
  const lang=normalizeLang((await params).lang);
  const title="KiloMystery Box";
  const description=experienceCopy[lang].postal;
  const alternates=localizedAlternates(lang,"/kilomystery-box");
  return {title,description,alternates,openGraph:{title,description,url:alternates.canonical},
    robots:returnsPreview()?{index:false,follow:false}:undefined};
}

export default async function PostalPage({params}:{params:Promise<{lang:string}>}) {
  const lang=normalizeLang((await params).lang);
  return <><Header lang={lang}/><main className={styles.productPage}>
    <CommercialProduct lang={lang} kind="postal" preview={returnsPreview()}/>
    <ExperienceQuestions lang={lang} line="postal"/>
    <CompareExperiences lang={lang} exclude="postal"/>
  </main><Footer lang={lang}/></>;
}
