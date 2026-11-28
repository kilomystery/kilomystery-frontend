import { normalizeLang } from "@/i18n/lang";
import { localizedAlternates } from "@/src/seo/site";

export function generateMetadata({ params }: { params: { lang: string } }) {
  return { alternates: localizedAlternates(normalizeLang(params.lang), "/contact") };
}

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}
