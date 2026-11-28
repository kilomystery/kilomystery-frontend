"use client";

import { checkoutAttributionQuery } from "@/app/lib/attribution";
import { ExtraKg, cartItemTitle, cartPurchasedGrams } from "@/app/components/cart/ExtraKg";
import { RewardsEstimate, useRewards } from "@/app/components/rewards/PublicRewards";
import { useEffect, useMemo, useRef, useState } from "react";
import Footer from "@/app/components/Footer";
import { useCart } from "@/app/components/cart/CartProvider";
import { normalizeLang, Lang } from "@/i18n/lang";
import SpinWheel from "@/app/components/SpinWheel";

import {
  trackAddToCart,
  trackInitiateCheckout,
  trackRemoveFromCart,
  trackViewCart,
} from "@/app/lib/tracking";

const WHEEL_LOCK_KEY = "km_wheel_can_play";

type CartCopyKey =
  | "title"
  | "empty"
  | "total"
  | "remove"
  | "goCheckout"
  | "qtyLabel"
  | "wheelBannerTitle"
  | "wheelBannerText"
  | "wheelPlayedText"
  | "upsellOnlyError";

type CartCopyPerLang = Record<CartCopyKey, string>;

const CART_COPY: Record<Lang, CartCopyPerLang> = {
  it: {
    title: "Carrello",
    empty: "Il tuo carrello è vuoto.",
    total: "Totale",
    remove: "Rimuovi",
    goCheckout: "Vai al checkout",
    qtyLabel: "Quantità",


    wheelBannerTitle: "Ruota della fortuna",
    wheelBannerText:
      "🎡 Hai almeno 10 kg nel carrello: ottieni 1 giro alla ruota per vincere kg bonus 🎁 che aggiungiamo come nota al tuo ordine.",
    wheelPlayedText:
      "Hai già usato la ruota di recente da questo dispositivo. Il bonus 🎁 è già collegato al tuo ordine.",

    upsellOnlyError:
      "Gli upsell sono solo extra: per andare al checkout deve esserci almeno un prodotto principale nel carrello.",
  },
  en: {
    title: "Cart",
    empty: "Your cart is empty.",
    total: "Total",
    remove: "Remove",
    goCheckout: "Go to checkout",
    qtyLabel: "Quantity",


    wheelBannerTitle: "Mystery Wheel",
    wheelBannerText:
      "🎡 You have at least 10 kg in your cart: you get 1 spin to win bonus kg 🎁 that we add as a note to your order.",
    wheelPlayedText:
      "You’ve already used the wheel recently on this device. The bonus 🎁 is already attached to your order.",

    upsellOnlyError:
      "Upsells are extras only: you need at least one main product in your cart to proceed to checkout.",
  },
  es: {
    title: "Carrito",
    empty: "Tu carrito está vacío.",
    total: "Total",
    remove: "Eliminar",
    goCheckout: "Ir al checkout",
    qtyLabel: "Cantidad",


    wheelBannerTitle: "Ruleta de la suerte",
    wheelBannerText:
      "🎡 Tienes al menos 10 kg en el carrito: consigues 1 tirada para ganar kg extra 🎁 que añadimos como nota a tu pedido.",
    wheelPlayedText:
      "Ya has usado la ruleta recientemente desde este dispositivo. El bonus 🎁 ya está vinculado a tu pedido.",

    upsellOnlyError:
      "Los upsells son solo extras: debe haber al menos un producto principal en el carrito para ir al checkout.",
  },
  fr: {
    title: "Panier",
    empty: "Ton panier est vide.",
    total: "Total",
    remove: "Supprimer",
    goCheckout: "Aller au checkout",
    qtyLabel: "Quantité",


    wheelBannerTitle: "Roue mystère",
    wheelBannerText:
      "🎡 Tu as au moins 10 kg dans ton panier : tu obtiens 1 tirage pour gagner des kg bonus 🎁 ajoutés en note à ta commande.",
    wheelPlayedText:
      "Tu as déjà utilisé la roue récemment sur cet appareil. Le bonus 🎁 est déjà lié à ta commande.",

    upsellOnlyError:
      "Les upsells sont uniquement des extras : il faut au moins un produit principal dans le panier pour passer au checkout.",
  },
  de: {
    title: "Warenkorb",
    empty: "Dein Warenkorb ist leer.",
    total: "Gesamt",
    remove: "Entfernen",
    goCheckout: "Zum Checkout",
    qtyLabel: "Menge",


    wheelBannerTitle: "Glücksrad",
    wheelBannerText:
      "🎡 Du hast mindestens 10 kg im Warenkorb: Du erhältst 1 Dreh, um Bonus-Kilos 🎁 zu gewinnen, die wir als Notiz zu deiner Bestellung hinzufügen.",
    wheelPlayedText:
      "Du hast das Rad kürzlich auf diesem Gerät schon benutzt. Der Bonus 🎁 ist bereits mit deiner Bestellung verknüpft.",

    upsellOnlyError:
      "Upsells sind nur Extras: Für den Checkout muss mindestens ein Hauptprodukt im Warenkorb sein.",
  },
};

function safeNumber(n: any, fallback = 0) {
  const x = Number(n);
  return Number.isFinite(x) ? x : fallback;
}

function getCookie(name: string) {
  if (typeof document === "undefined") return "";
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split("=")[1] || "") : "";
}

export default function CartPage({ params }: { params: { lang: string } }) {
  const lang: Lang = normalizeLang(params?.lang);
  const { items, setQty, removeItem, subtotal, clearUpsellsIfNoMain } =
    useCart();
  const t = CART_COPY[lang] ?? CART_COPY.it;

  const mainItems = useMemo(
    () => items.filter((i: any) => i.isUpsell !== true),
    [items]
  );

  const hasMainProduct = mainItems.length > 0;

  const [hasPlayedWheel, setHasPlayedWheel] = useState(false);
  const [showWheel, setShowWheel] = useState(false);
  const [wheelBonusKg, setWheelBonusKg] = useState(0);

  const totalEligibleKg = useMemo(() => {
    return mainItems.reduce((sum: number, item: any) => {
      const w = safeNumber(item.weightKg, 0);
      const q = Math.max(0, safeNumber(item.qty, 0));
      return sum + w * q;
    }, 0);
  }, [mainItems]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(WHEEL_LOCK_KEY);
      if (raw === "played") setHasPlayedWheel(true);
    } catch (e) {
      console.error("wheel lock read error", e);
    }
  }, []);

  useEffect(() => {
    if (hasPlayedWheel) return;
    if (totalEligibleKg < 10) return;
    if (!items?.length) return;
    setShowWheel(true);
  }, [hasPlayedWheel, totalEligibleKg, items?.length]);

  useEffect(() => {
    if (!items.length) return;
    clearUpsellsIfNoMain();
  }, [items.length, clearUpsellsIfNoMain]);

  const handleWheelFinish = (bonusKg: number) => {
    const safeBonus = Math.max(0, safeNumber(bonusKg, 0));
    setWheelBonusKg(safeBonus);
    setHasPlayedWheel(true);
    setShowWheel(false);

    try {
      if (typeof window !== "undefined") {
        window.localStorage.setItem(WHEEL_LOCK_KEY, "played");
      }
    } catch (e) {
      console.error("wheel lock write error", e);
    }
  };

  const lastCartSigRef = useRef<string>("");

  useEffect(() => {
    if (!items?.length) return;

    const sig = items
      .map((i: any) => `${i.id}:${i.qty}:${i.pricePerKg}:${i.weightKg}`)
      .sort()
      .join("|");

    if (sig === lastCartSigRef.current) return;
    lastCartSigRef.current = sig;

    trackViewCart(items as any);
  }, [items]);

  function incQty(item: any) {
    const next = safeNumber(item.qty, 0) + 1;
    setQty(item.id, next);
    trackAddToCart(item, 1);
  }

  function decQty(item: any) {
    const qty = safeNumber(item.qty, 0);
    if (qty <= 1) return;
    setQty(item.id, qty - 1);
    trackRemoveFromCart(item, 1);
  }

  function removeLine(item: any) {
    const qty = Math.max(1, safeNumber(item.qty, 1));
    removeItem(item.id);
    trackRemoveFromCart(item, qty);
  }

  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const checkoutInFlight = useRef(false);
  const { campaign: rewardsCampaign } = useRewards();
  const demoCheckoutUnavailable = rewardsCampaign?.demoCheckoutUnavailable === true;

  async function goToCheckout() {
    if (!items?.length || checkoutInFlight.current || demoCheckoutUnavailable) return;

    if (!hasMainProduct) {
      alert(t.upsellOnlyError);
      return;
    }

    checkoutInFlight.current = true;
    setCheckoutLoading(true);

    trackInitiateCheckout(items as any, {
      checkout_flow: "storefront_cartcreate",
      locale: lang,
      wheel_bonus_kg: wheelBonusKg > 0 ? Number(wheelBonusKg.toFixed(2)) : 0,
    });

    const orderNote =
      wheelBonusKg > 0 ? `🎁 Bonus ruota: ${wheelBonusKg.toFixed(2)} kg` : "";

    const originQuery = checkoutAttributionQuery();

    const returnUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/${lang}/reward`
        : "";

    const fbp = getCookie("_fbp");
    const fbc = getCookie("_fbc");
    const clientUserAgent =
      typeof navigator !== "undefined" ? navigator.userAgent : "";

    try {
      const totalKg = items.reduce((s: number, i: any) => {
        const w = safeNumber(i.weightKg ?? i.kg, 0);
        const q = Math.max(0, safeNumber(i.qty, 0));
        return s + w * q;
      }, 0);

      const res = await fetch("/api/checkout/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items,
          totalKg,
          lang,
          returnUrl,
          originQuery,
          orderNote,
          fbp,
          fbc,
          clientUserAgent,
        }),
      });

      const data = await res.json();

      if (data?.url) {
        const u = new URL(data.url);
        if (orderNote) u.searchParams.set("note", orderNote);

        window.location.href = u.toString();
        return;
      }

      console.error("Checkout create failed", data);
      alert("Errore avvio checkout");
      setCheckoutLoading(false);
      checkoutInFlight.current = false;
    } catch (e) {
      console.error("Checkout error", e);
      alert("Errore avvio checkout");
      setCheckoutLoading(false);
      checkoutInFlight.current = false;
    }
  }

  return (
    <>



      <main className="container py-10 space-y-8">
        <h1 className="text-3xl font-extrabold mb-4">{t.title}</h1>

        {items.length === 0 ? (
          <p className="text-white/70">{t.empty}</p>
        ) : (
          <>
            <RewardsEstimate cart purchasedGrams={cartPurchasedGrams(items)} lang={lang} lines={items.map(item => ({ variantId: item.shopifyId, quantity: item.qty }))} />
            {!hasMainProduct && items.length > 0 && (
              <section className="rounded-2xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-100">
                {t.upsellOnlyError}
              </section>
            )}

            {totalEligibleKg >= 10 && (
              <section className="rounded-2xl border border-emerald-400/40 bg-emerald-500/10 px-4 py-3 flex flex-col gap-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">🎡</span>
                    <h2 className="font-bold text-emerald-100">
                      {t.wheelBannerTitle}
                    </h2>
                  </div>
                  {wheelBonusKg > 0 && (
                    <span className="text-xs px-2 py-1 rounded-full bg-emerald-400/20 border border-emerald-300/60 text-emerald-100">
                      🎁 Bonus: +{wheelBonusKg.toFixed(2)} kg
                    </span>
                  )}
                </div>

                <p className="text-white/80 text-xs md:text-sm">
                  {hasPlayedWheel ? t.wheelPlayedText : t.wheelBannerText}
                </p>
              </section>
            )}

            <div className="space-y-4">
              {items.map((item: any) => {
                const pricePerKg =
                  typeof item.pricePerKg === "number"
                    ? item.pricePerKg
                    : typeof item.price === "number" && item.weightKg
                    ? item.price / item.weightKg
                    : 0;

                const weightKg = safeNumber(item.weightKg, 0);
                const qty = Math.max(1, safeNumber(item.qty, 1));
                const isUpsell = item.isUpsell === true;

                return (
                  <div
                    key={item.id}
                    className="flex flex-col sm:flex-row gap-4 bg-white/5 border border-white/10 p-4 rounded-2xl"
                  >
                    <div className="w-24 h-24 bg-black/40 rounded-xl overflow-hidden border border-white/10">
                      {item.image ? (
                        <video
                          src={item.image}
                          autoPlay
                          loop
                          muted
                          playsInline
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-white/40">
                          KM
                        </div>
                      )}
                    </div>

                    <div className="flex-1">
                      <div className="flex justify-between gap-3">
                        <div>
                          <h2 className="text-lg font-bold">{cartItemTitle(item)}</h2>
                          <p className="text-white/70 text-sm">
                            {weightKg} kg
                            {isUpsell ? " · Extra" : ""}
                          </p>
                        </div>

                        <div className="text-right">
                          <div className="text-xl font-bold">
                            {(pricePerKg * weightKg * qty).toFixed(2)} €
                          </div>
                          <div className="text-xs text-white/60">
                            {(pricePerKg * weightKg).toFixed(2)} € / box
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center gap-3">
                        <div className="inline-flex rounded-full border border-white/20 bg-white/10 overflow-hidden text-sm">
                          <span className="px-3 py-1 text-white/60">
                            {t.qtyLabel}
                          </span>
                          <button className="px-3 py-1" onClick={() => decQty(item)}>
                            −
                          </button>
                          <span className="px-3 font-semibold">{qty}</span>
                          <button className="px-3 py-1" onClick={() => incQty(item)}>
                            +
                          </button>
                        </div>

                        <button
                          className="text-xs text-rose-400"
                          onClick={() => removeLine(item)}
                        >
                          {t.remove}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <ExtraKg lang={lang} />

            <div className="border-t border-white/10 pt-4 flex justify-between items-center gap-3">
              <div className="flex flex-col text-xs text-white/60">
                <span>{t.total}</span>
                {wheelBonusKg > 0 && (
                  <span className="text-emerald-300">
                    🎁 Bonus ruota: +{wheelBonusKg.toFixed(2)} kg (in nota ordine)
                  </span>
                )}
              </div>
              <div className="text-2xl font-extrabold">
                {Number(subtotal || 0).toFixed(2)} €
              </div>
            </div>

            {demoCheckoutUnavailable && <p className="text-sm text-white/75" role="status">Carrello dimostrativo. Il pagamento è disattivato in questa Preview.</p>}
            <button
              className={[
                "btn px-6 py-3",
                hasMainProduct
                  ? "btn btn-brand"
                  : "bg-white/10 text-white/40 cursor-not-allowed border border-white/10 rounded-xl",
              ].join(" ")}
              onClick={goToCheckout}
              disabled={checkoutLoading || !hasMainProduct || demoCheckoutUnavailable}
            >
              {checkoutLoading ? "Redirect…" : t.goCheckout}
            </button>
          </>
        )}
      </main>

      {showWheel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-3 py-6">
          <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-white/15 bg-[#020617] shadow-[0_24px_80px_rgba(0,0,0,0.85)]">
            <button
              type="button"
              className="absolute right-3 top-3 z-10 rounded-full bg-black/60 px-2 py-1 text-sm text-white/80 hover:bg-black"
              onClick={() => setShowWheel(false)}
            >
              ✕
            </button>
            <SpinWheel
              lang={lang}
              onFinish={handleWheelFinish}
              showBackToShopButton={false}
            />
          </div>
        </div>
      )}

      <Footer lang={lang} />
    </>
  );
}
