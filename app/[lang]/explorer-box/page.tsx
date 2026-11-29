import type { Metadata } from "next";
import { localizedAlternates } from "@/src/seo/site";
import Footer from "@/app/components/Footer";
import Header from "@/app/components/Header";
import { returnsPreview } from "@/app/components/returns/copy";
import { CommercialProduct } from "@/app/components/experiences/CommercialProduct";
import { CompareExperiences, ExperienceQuestions } from "@/app/components/experiences/ExperienceSections";
import styles from "@/app/components/experiences/experience.module.css";
import { experienceCopy } from "@/app/components/experiences/copy";
import { normalizeLang } from "@/i18n/lang";

export async function generateMetadata({params}:{params:Promise<{lang:string}>}):Promise<Metadata> {
  const lang=normalizeLang((await params).lang);
  const title="Explorer Edition – The Ultimate Experience";
  const description=experienceCopy[lang].explorer;
  const alternates=localizedAlternates(lang,"/explorer-box");
  return {title,description,alternates,openGraph:{title,description,url:alternates.canonical},
    robots:returnsPreview()?{index:false,follow:false}:undefined};
}

export default async function ExplorerPage({params}:{params:Promise<{lang:string}>}) {
  const lang=normalizeLang((await params).lang);
  return <><Header lang={lang}/><main className={styles.productPage}>
    <CommercialProduct lang={lang} kind="explorer" preview={returnsPreview()}/>
    <ExperienceQuestions lang={lang} line="explorer"/>
    <CompareExperiences lang={lang} exclude="explorer"/>
  </main><Footer lang={lang}/></>;
}
