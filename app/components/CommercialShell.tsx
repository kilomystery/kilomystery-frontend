"use client";

import { usePathname } from "next/navigation";
import { normalizeLang, type Lang } from "@/i18n/lang";
import Header from "./Header";
import { CartDrawer } from "./cart/CartDrawer";
import { RewardsAnnouncement } from "./rewards/PublicRewards";

const shipping: Record<Lang, string> = {
  it: "Spedizione gratuita in Italia da 50€ · in Europa da 100€",
  en: "Free shipping in Italy from €50 · in Europe from €100",
  es: "Envío gratis en Italia desde 50€ · en Europa desde 100€",
  fr: "Livraison gratuite en Italie dès 50€ · en Europe dès 100€",
  de: "Kostenloser Versand in Italien ab 50€ · in Europa ab 100€",
};

export function CommercialShell({ fallbackLang }: { fallbackLang: Lang }) {
  const [locale, section, subpage] = (usePathname() || `/${fallbackLang}`).split("/").slice(1);
  const lang = normalizeLang(locale || fallbackLang);
  if (section?.startsWith("poporama") || (section === "rewards" && subpage === "admin")) return null;
  if (section === "labels") return <CartDrawer lang={lang} />;
  return <>
    {!section && <div className="border-b border-white/10 bg-[#141218] py-2 text-center text-[11px] sm:text-xs font-medium text-white">{shipping[lang]}</div>}
    <RewardsAnnouncement lang={lang} />
    <Header lang={lang} />
    <CartDrawer lang={lang} />
  </>;
}
