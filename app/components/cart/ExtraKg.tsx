"use client";

import { useEffect, useState } from "react";
import { BOX_NAME, COMMERCIAL_BOX_IDS, EXPLORER_ID } from "@/app/config/shopifyProducts";
import { euro } from "@/app/lib/storefront-money";
import { trackAddToCart } from "@/app/lib/tracking";
import { useCart, type CartItem } from "./CartProvider";

type Offer = { id: string; price: number; available: boolean; image?: { url: string; altText?: string | null } };
type Offers = { extra?: Offer; explorer?: Offer };
export async function cartOffers(): Promise<Offers> {
  const response = await fetch("/api/showroom/catalog?offers", { cache: "no-store", signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error("Catalog unavailable");
  return (await response.json()).offers;
}
export function useCartOffers(enabled = true) {
  const [offers, setOffers] = useState<Offers>();
  useEffect(() => {
    if (!enabled) return;
    let disposed = false;
    void cartOffers().then(value => { if (!disposed) setOffers(value); }).catch(() => { if (!disposed) setOffers({}); });
    return () => { disposed = true; };
  }, [enabled]);
  return offers;
}

const labels: Record<string, [string, string, string]> = {
  it: ["+1 kg extra", "Disponibile nel carrello con una box", "Aggiungi 1 kg extra"],
  en: ["+1 kg extra", "Available in your cart with a box", "Add 1 kg extra"],
  es: ["+1 kg extra", "Disponible en el carrito con una caja", "Añadir 1 kg extra"],
  fr: ["+1 kg supplémentaire", "Disponible dans le panier avec une box", "Ajouter 1 kg"],
  de: ["+1 kg extra", "Mit einer Box im Warenkorb verfügbar", "1 kg hinzufügen"],
};

export function cartItemTitle(item: CartItem, preview = false) {
  if (item.isUpsell) return "+1 kg extra";
  if (item.shopifyId === EXPLORER_ID || item.id === "Explorer-16") return preview ? "Explorer Box" : "Explorer Box 15+1 kg";
  if (item.tier.toLowerCase() === "premium" || /^(?:Standard|Premium)-\d+$/.test(item.id) || COMMERCIAL_BOX_IDS.has(item.shopifyId)) {
    return `${BOX_NAME} · ${item.weightKg} kg`;
  }
  return item.title;
}

export function ExtraKg({ lang, enabled = true }: { lang: string; enabled?: boolean }) {
  const { items, addItem } = useCart();
  const offersEligible = items.some(item => !item.isUpsell && COMMERCIAL_BOX_IDS.has(item.shopifyId));
  const offers = useCartOffers(enabled && offersEligible);
  const extra = offers?.extra;
  const alreadyAdded = items.some(item => item.isUpsell && (item.shopifyId === extra?.id || item.id === "upsell-extra-prm-1kg"));
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [latest, setLatest] = useState<{ value?: Offer }>();
  const offer = latest ? latest.value : extra;
  const [title, condition, cta] = labels[lang] ?? labels.it;
  if (!enabled || !offersEligible || alreadyAdded) return null;
  if (!offer?.available) return notice ? <p role="status" className="text-sm">{notice}</p> : null;
  async function add() {
    if (!offer || busy) return;
    setBusy(true);
    try {
      const fresh = (await cartOffers()).extra;
      if (!fresh?.available || fresh.id !== offer.id || fresh.price !== offer.price) {
        setLatest({ value: fresh });
        setNotice(lang === "it" ? "Prezzo o disponibilità aggiornati. Controlla il riepilogo." : "Price or availability changed.");
        return;
      }
      const line: CartItem = { id:"upsell-extra-prm-1kg", title, tier:"Premium", qty:1, isUpsell:true,
        weightKg:1, pricePerKg:fresh.price, shopifyId:fresh.id };
      addItem(line);
      trackAddToCart(line, 1);
    } catch { setNotice(lang === "it" ? "Extra temporaneamente non verificabile." : "Extra currently unavailable."); }
    finally { setBusy(false); }
  }
  return <section className="space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3" aria-label={title}>
    <p><strong>{title} · {euro(Math.round(offer.price * 100))}</strong></p>
    <p className="text-sm text-white/75">{condition}</p>
    <button className="btn btn-ghost btn-sm" type="button" onClick={() => void add()} disabled={busy}>{cta}</button>
    {notice && <p role="status" className="text-sm">{notice}</p>}
  </section>;
}
