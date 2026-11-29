"use client";

import Link from "next/link";
import { normalizeLang, type Lang } from "@/i18n/lang";
import { useCart } from "./CartProvider";

const copy: Record<Lang, { notice: string; catalog: string; dismiss: string }> = {
  it: { notice: "Il formato Standard è stato sostituito. Abbiamo rimosso dal carrello gli articoli Standard che non sono più in vendita su questo sito. Puoi scegliere una KiloMystery Box dal nuovo catalogo.", catalog: "Vai al catalogo", dismiss: "Chiudi avviso" },
  en: { notice: "The Standard format has been replaced. We removed the Standard items that are no longer sold on this site. You can choose a KiloMystery Box from the new catalog.", catalog: "Shop boxes", dismiss: "Dismiss notice" },
  es: { notice: "El formato Standard se ha sustituido. Hemos retirado del carrito los artículos Standard que ya no se venden en este sitio. Puedes elegir una KiloMystery Box del nuevo catálogo.", catalog: "Ver catálogo", dismiss: "Cerrar aviso" },
  fr: { notice: "Le format Standard a été remplacé. Nous avons retiré du panier les articles Standard qui ne sont plus vendus sur ce site. Vous pouvez choisir une KiloMystery Box dans le nouveau catalogue.", catalog: "Voir le catalogue", dismiss: "Fermer le message" },
  de: { notice: "Das Standard-Format wurde ersetzt. Wir haben die Standard-Artikel aus dem Warenkorb entfernt, die auf dieser Website nicht mehr verkauft werden. Sie können eine KiloMystery Box aus dem neuen Sortiment wählen.", catalog: "Zum Katalog", dismiss: "Hinweis schließen" },
};

export function RetiredCartNotice({ lang, onCatalogClick }: { lang: string; onCatalogClick?: () => void }) {
  const { retiredItemsRemoved, dismissRetiredItemsNotice } = useCart();
  if (!retiredItemsRemoved) return null;

  const t = copy[normalizeLang(lang)];
  return (
    <aside className="rounded-xl border border-amber-400/40 bg-amber-400/10 p-4 text-sm">
      <p role="status">{t.notice}</p>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
        <Link href={`/${normalizeLang(lang)}/products`} onClick={onCatalogClick} className="font-bold underline">{t.catalog}</Link>
        <button type="button" onClick={dismissRetiredItemsNotice} className="underline">{t.dismiss}</button>
      </div>
    </aside>
  );
}
