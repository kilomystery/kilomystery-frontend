import { SUPPORTED_LANGS, type Lang } from "@/i18n/lang";

export const CANONICAL_SITE_URL = "https://www.kilomystery.com";

export function localizedAlternates(lang: Lang, path: string) {
  const url = (locale: Lang) => `${CANONICAL_SITE_URL}/${locale}${path}`;
  return {
    canonical: url(lang),
    languages: Object.fromEntries(SUPPORTED_LANGS.map(locale => [locale, url(locale)])),
  };
}
