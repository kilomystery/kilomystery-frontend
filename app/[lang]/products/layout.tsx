import { experienceCopy } from "@/app/components/experiences/copy";
import { returnsPreview } from "@/app/components/returns/copy";
import { localizedAlternates } from "@/src/seo/site";
import type { Metadata } from "next";
import { normalizeLang } from "@/i18n/lang";

const copy = {
  it: "Scegli KiloMystery Box da 1, 2, 3, 5 o 10 kg oppure Explorer Box 15+1 kg.",
  en: "Choose a KiloMystery Box in 1, 2, 3, 5 or 10 kg, or the Explorer Box 15+1 kg.",
  es: "Elige KiloMystery Box de 1, 2, 3, 5 o 10 kg o Explorer Box de 15+1 kg.",
  fr: "Choisis KiloMystery Box en 1, 2, 3, 5 ou 10 kg, ou Explorer Box 15+1 kg.",
  de: "Wähle KiloMystery Box mit 1, 2, 3, 5 oder 10 kg oder Explorer Box 15+1 kg.",
};

const titles = {
  it: "Mystery Box al kg ed Explorer Box",
  en: "Mystery Boxes by the kilo and Explorer Box",
  es: "Mystery Box por kilo y Explorer Box",
  fr: "Mystery Box au kilo et Explorer Box",
  de: "Mystery Box nach Gewicht und Explorer Box",
};

export async function generateMetadata(props: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const params = await props.params;
  const lang = normalizeLang(params.lang);
  const title = titles[lang];
  const alternates = localizedAlternates(lang, "/products");
  const description = returnsPreview() ? experienceCopy[lang].catalogDescription : copy[lang];
  return { title, description, alternates, openGraph: { title, description, url: alternates.canonical } };
}

export default function CatalogLayout({ children }: { children: React.ReactNode }) {
  return children;
}
