"use client";

import { RewardsEstimate } from "@/app/components/rewards/PublicRewards";
import { RetiredCartNotice } from "@/app/components/cart/RetiredCartNotice";
import Image from "next/image";
import Header from "@/app/components/Header";
import { ExtraKg, cartItemTitle } from "@/app/components/cart/ExtraKg";
import { useEffect, useMemo, useRef, useState, use } from "react";
import Footer from "@/app/components/Footer";
import { useCart } from "@/app/components/cart/CartProvider";
import { normalizeLang, Lang } from "@/i18n/lang";

import {
  trackAddToCart,
  trackInitiateCheckout,
  trackRemoveFromCart,
  trackViewCart,
} from "@/app/lib/tracking";


type CartCopyKey =
  | "title"
  | "empty"
  | "total"
  | "remove"
  | "goCheckout"
  | "qtyLabel"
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

export default function CartPage(props: { params: Promise<{ lang: string }> }) {
  const params = use(props.params);
  const lang: Lang = normalizeLang(params?.lang);
  const { items, setQty, removeItem, subtotal, clearUpsellsIfNoMain } =
    useCart();
  const t = CART_COPY[lang] ?? CART_COPY.it;

  const mainItems = useMemo(
    () => items.filter((i: any) => i.isUpsell !== true),
    [items]
  );

  const hasMainProduct = mainItems.length > 0;

  useEffect(() => {
    if (!items.length) return;
    clearUpsellsIfNoMain();
  }, [items.length, clearUpsellsIfNoMain]);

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

  const [checkoutNotice, setCheckoutNotice] = useState("");
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const checkoutInFlight = useRef(false);

  async function goToCheckout() {
    if (!items?.length || checkoutInFlight.current) return;

    if (!hasMainProduct) {
      alert(t.upsellOnlyError);
      return;
    }

    setCheckoutNotice("");
    checkoutInFlight.current = true;
    setCheckoutLoading(true);

    trackInitiateCheckout(items as any, {
      checkout_flow: "storefront_cartcreate",
      locale: lang,
    });


    const originQuery = typeof window !== "undefined" ? window.location.search : "";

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
          fbp,
          fbc,
          clientUserAgent,
        }),
      });

      const data = await res.json();

      if (data?.code === "PREVIEW_CHECKOUT_DISABLED") {
        setCheckoutNotice(lang === "it" ? "Il pagamento è disattivato in questa Preview." : "Checkout is disabled on this Preview.");
        return;
      }

      if (data?.url) {
        window.location.href = data.url;
        return;
      }

      console.error("Checkout create failed", data);
      alert("Errore avvio checkout");

    } catch (e) {
      console.error("Checkout error", e);
      alert("Errore avvio checkout");
    } finally {
      setCheckoutLoading(false);
      checkoutInFlight.current = false;
    }
  }

  return (
    <>
      <Header lang={lang} />

      <main className="container py-10 space-y-8">
        <h1 className="text-3xl font-extrabold mb-4">{t.title}</h1>

        <RetiredCartNotice lang={lang} />
        {items.length > 0 && <RewardsEstimate lang={lang} cart lines={items.map(item => ({ variantId: item.shopifyId ?? "", quantity: item.qty }))} purchasedGrams={Math.round(items.reduce((sum, item) => sum + item.weightKg * item.qty, 0) * 1000)} />}

        {items.length === 0 ? (
          <p className="text-white/70">{t.empty}</p>
        ) : (
          <>
            {!hasMainProduct && items.length > 0 && (
              <section className="rounded-2xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-sm text-red-100">
                {t.upsellOnlyError}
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
                      {item.image && (item.image.startsWith("https://cdn.shopify.com/") || /\.(?:png|jpe?g|webp)$/i.test(item.image)) ? (
                        <Image src={item.image} alt="" width={96} height={96} unoptimized className="h-full w-full object-cover" />
                      ) : item.image ? (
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
              </div>
              <div className="text-2xl font-extrabold">
                {Number(subtotal || 0).toFixed(2)} €
              </div>
            </div>

            {checkoutNotice && <p role="status">{checkoutNotice}</p>}
            <button
              className={[
                "btn px-6 py-3",
                hasMainProduct
                  ? "btn btn-brand"
                  : "bg-white/10 text-white/40 cursor-not-allowed border border-white/10 rounded-xl",
              ].join(" ")}
              onClick={goToCheckout}
              disabled={checkoutLoading || !hasMainProduct}
            >
              {checkoutLoading ? "Redirect…" : t.goCheckout}
            </button>
          </>
        )}
      </main>

      <Footer lang={lang} />
    </>
  );
}
