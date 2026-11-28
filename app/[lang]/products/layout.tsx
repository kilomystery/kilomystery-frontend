import type { Metadata } from "next";
import { normalizeLang } from "@/i18n/lang";

const copy = {
  it: "Scegli KiloMystery Box da 1, 2, 3, 5 o 10 kg oppure Explorer Box 15+1 kg.",
  en: "Choose a KiloMystery Box in 1, 2, 3, 5 or 10 kg, or the Explorer Box 15+1 kg.",
  es: "Elige KiloMystery Box de 1, 2, 3, 5 o 10 kg o Explorer Box de 15+1 kg.",
  fr: "Choisis KiloMystery Box en 1, 2, 3, 5 ou 10 kg, ou Explorer Box 15+1 kg.",
  de: "Wähle KiloMystery Box mit 1, 2, 3, 5 oder 10 kg oder Explorer Box 15+1 kg.",
};

export function generateMetadata({ params }: { params: { lang: string } }): Metadata {
  const lang = normalizeLang(params.lang);
  const title = "KiloMystery Box · Explorer Box";
  return { title, description: copy[lang], alternates: { canonical: `/${lang}/products`,
    languages: Object.fromEntries(Object.keys(copy).map(locale => [locale, `/${locale}/products`])) },
    openGraph: { title, description: copy[lang], url: `/${lang}/products` } };
}

export default function CatalogLayout({ children }: { children: React.ReactNode }) {
  return children;
}
