import { experienceCopy } from "@/app/components/experiences/copy";
import { localizedAlternates } from "@/src/seo/site";
import type { Metadata } from "next";
import { normalizeLang } from "@/i18n/lang";

const titles = {
  it: "Mystery Box al kg ed Explorer Edition",
  en: "Mystery Boxes by the kilo and Explorer Edition",
  es: "Mystery Box por kilo y Explorer Edition",
  fr: "Mystery Box au kilo et Explorer Edition",
  de: "Mystery Box nach Gewicht und Explorer Edition",
};

export async function generateMetadata(props: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const params = await props.params;
  const lang = normalizeLang(params.lang);
  const title = titles[lang];
  const alternates = localizedAlternates(lang, "/products");
  const description = experienceCopy[lang].catalogDescription;
  return { title, description, alternates, openGraph: { title, description, url: alternates.canonical } };
}

export default function CatalogLayout({ children }: { children: React.ReactNode }) {
  return children;
}
