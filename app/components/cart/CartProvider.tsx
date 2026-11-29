"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useCallback,
} from "react";

import { EXPLORER_ID, EXTRA_KG_ID, PER_BOX_IDS, POSTAL_BOX_IDS, RETURNS_VARIANTS, isRetiredVariant } from "@/app/config/shopifyProducts";

export type Tier = "Standard" | "Premium" | "Amazon Returns" | "Explorer";

export type CartItem = {
  id: string;
  title: string;
  tier: Tier;
  weightKg: number;
  pricePerKg: number;
  price?: number;
  qty: number;
  image?: string;
  shopifyId: string;
  isUpsell?: boolean;
};

type CartContextValue = {
  items: CartItem[];
  addItem: (data: any) => void;
  removeItem: (id: string) => void;
  setQty: (id: string, qty: number) => void;
  clear: () => void;
  clearUpsellsIfNoMain: () => void;
  totalQty: number;
  subtotal: number;
  cartOpen: boolean;
  retiredItemsRemoved: boolean;
  dismissRetiredItemsNotice: () => void;
  openCart: () => void;
  closeCart: () => void;
};

const CartContext = createContext<CartContextValue | undefined>(undefined);

const STORAGE_KEY = "km-cart-v1";
const RETIRED_NOTICE_KEY = "km-cart-retired-notice";

function hasMainProduct(items: CartItem[]) {
  return items.some((item) => item.isUpsell !== true);
}

function sanitizeCart(items: CartItem[]) {
  if (!hasMainProduct(items)) return [];
  if (items.some(item => POSTAL_BOX_IDS.has(item.shopifyId))) return items;
  return items.filter(item => item.shopifyId !== EXTRA_KG_ID);
}

export function cartUnitPrice(item: CartItem) {
  return item.price ?? item.pricePerKg * item.weightKg;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [retiredItemsRemoved, setRetiredItemsRemoved] = useState(false);

  function normalize(data: any): CartItem {
    if (!data.shopifyId) {
      throw new Error("Missing Shopify ID in product");
    }

    const shopifyId = String(data.shopifyId);
    if (PER_BOX_IDS.has(shopifyId)) {
      const explorer = shopifyId === EXPLORER_ID;
      const format = Object.entries(RETURNS_VARIANTS).find(([,variantId])=>variantId===shopifyId)?.[0];
      const price = Number(data.price ?? Number(data.pricePerKg)*Number(data.weightKg));
      if (!Number.isFinite(price) || price <= 0) throw new Error("Missing unit price");
      return {
        id:`unit-${shopifyId}`, shopifyId, title:explorer?"Explorer Edition":`Amazon Returns Box · ${format}`,
        tier:explorer?"Explorer":"Amazon Returns", weightKg:0, pricePerKg:0, price:Math.round(price*100)/100,
        qty:Math.max(1,Math.floor(Number(data.qty)||1)), image:typeof data.image==="string"?data.image:undefined,
      };
    }

    const rawKg = data.weightKg ?? data.kg ?? 0;
    const weightKg = Number(rawKg) || 0;

    const tierRaw = data.tier ?? data.kind ?? "Standard";
    const tier: Tier =
      String(tierRaw).toLowerCase() === "premium" ? "Premium" : "Standard";

    let pricePerKg: number;
    if (typeof data.pricePerKg === "number") {
      pricePerKg = data.pricePerKg;
    } else if (data.price && weightKg) {
      pricePerKg = Number(data.price) / weightKg;
    } else {
      pricePerKg = 0;
    }

    const qty = Math.max(1, Number(data.qty ?? 1) || 1);
    const isUpsell =
      data.isUpsell === true || String(data.id ?? "").startsWith("upsell-");

    return {
      id: String(data.id ?? `${tier}-${weightKg || "unknown"}`),
      title: String(data.title ?? `${tier} · ${weightKg} kg`),
      tier,
      weightKg,
      pricePerKg,
      qty,
      image: typeof data.image === "string" ? data.image : undefined,
      shopifyId: String(data.shopifyId),
      isUpsell,
    };
  }

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      setRetiredItemsRemoved(localStorage.getItem(RETIRED_NOTICE_KEY) === "1");
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;

      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const fixed: CartItem[] = [];
        let removed = false;

        for (const it of parsed) {
          try {
            const item = normalize(it);
            if (isRetiredVariant(item.shopifyId)) removed = true;
            else {
              const same = fixed.find(line=>line.id===item.id);
              if (same) same.qty+=item.qty;
              else fixed.push(item);
            }
          } catch (e) {
            console.warn("Skip invalid cart item", it);
          }
        }

        setItems(sanitizeCart(fixed));
        if (removed) {
          setRetiredItemsRemoved(true);
          localStorage.setItem(RETIRED_NOTICE_KEY, "1");
        }
      }
    } catch (e) {
      console.error("Cart load error", e);
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (e) {
      console.error("Cart save error", e);
    }
  }, [hydrated, items]);

  function dismissRetiredItemsNotice() {
    setRetiredItemsRemoved(false);
    try {
      localStorage.removeItem(RETIRED_NOTICE_KEY);
    } catch {
      // The notice can always be dismissed for the current visit.
    }
  }

  function addItem(data: any) {
    const norm = normalize(data);

    setItems((prev) => {
      const existing = prev.find((x) => x.id === norm.id);
      const next = existing
        ? prev.map((x) =>
            x.id === norm.id ? { ...norm, qty: x.qty + norm.qty } : x
          )
        : [...prev, norm];

      return sanitizeCart(next);
    });
    setCartOpen(true);
  }

  function removeItem(id: string) {
    setItems((prev) => {
      const next = prev.filter((x) => x.id !== id);
      return sanitizeCart(next);
    });
  }

  function setQty(id: string, qty: number) {
    setItems((prev) => {
      const next = prev.map((x) =>
        x.id === id ? { ...x, qty: Math.max(1, qty) } : x
      );
      return sanitizeCart(next);
    });
  }

  const clearUpsellsIfNoMain = useCallback(() => {
    setItems((prev) => sanitizeCart(prev));
  }, []);

  const { subtotal, totalQty } = useMemo(() => {
    let total = 0;
    let qty = 0;

    for (const item of items) {
      qty += item.qty;
      total += Math.round(cartUnitPrice(item)*100) * item.qty;
    }

    return { subtotal: total / 100, totalQty: qty };
  }, [items]);

  return (
    <CartContext.Provider
      value={{
        items,
        addItem,
        removeItem,
        setQty,
        clear: () => setItems([]),
        clearUpsellsIfNoMain,
        subtotal,
        totalQty,
        cartOpen,
        retiredItemsRemoved,
        dismissRetiredItemsNotice,
        openCart: () => setCartOpen(true),
        closeCart: () => setCartOpen(false),
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be inside CartProvider");
  return ctx;
}
