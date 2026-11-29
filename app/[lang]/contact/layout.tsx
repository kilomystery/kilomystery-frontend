import { normalizeLang } from "@/i18n/lang";
import { localizedAlternates } from "@/src/seo/site";

export async function generateMetadata(props: { params: Promise<{ lang: string }> }) {
  const params = await props.params;
  return { alternates: localizedAlternates(normalizeLang(params.lang), "/contact") };
}

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}
