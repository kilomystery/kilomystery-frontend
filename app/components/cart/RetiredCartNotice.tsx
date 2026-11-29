"use client";

import Link from "next/link";
import { normalizeLang, type Lang } from "@/i18n/lang";
import { useCart } from "./CartProvider";

const copy: Record<Lang, { notice: string; catalog: string; dismiss: string }> = {
  it: { notice: "Abbiamo rimosso dal carrello gli articoli di un formato che non è più in vendita. Puoi scegliere dal catalogo aggiornato.", catalog: "Vai al catalogo", dismiss: "Chiudi avviso" },
  en: { notice: "We removed items in a format that is no longer sold. You can choose from the updated catalog.", catalog: "Shop boxes", dismiss: "Dismiss notice" },
  es: { notice: "Hemos retirado del carrito los artículos de un formato que ya no se vende. Puedes elegir en el catálogo actualizado.", catalog: "Ver catálogo", dismiss: "Cerrar aviso" },
  fr: { notice: "Nous avons retiré les articles d’un format qui n’est plus vendu. Vous pouvez choisir dans le catalogue actualisé.", catalog: "Voir le catalogue", dismiss: "Fermer le message" },
  de: { notice: "Wir haben Artikel eines nicht mehr erhältlichen Formats entfernt. Du kannst im aktuellen Sortiment eine Box auswählen.", catalog: "Zum Katalog", dismiss: "Hinweis schließen" },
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
