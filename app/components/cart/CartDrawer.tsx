"use client";

import { RewardsEstimate } from "@/app/components/rewards/PublicRewards";

import Link from "next/link";
import { euro } from "@/app/lib/storefront-money";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { trackAddToCart, trackRemoveFromCart } from "@/app/lib/tracking";
import { useCart, type CartItem } from "./CartProvider";
import { RetiredCartNotice } from "./RetiredCartNotice";
import { ExtraKg, cartItemTitle } from "./ExtraKg";
import styles from "./cart-drawer.module.css";

export function CartDrawer({ lang }: { lang: string }) {
  const { items, subtotal, totalQty, cartOpen, closeCart, setQty, removeItem } = useCart();
  const pathname = usePathname();
  const changedPath = useRef(pathname);
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef(closeCart);
  close.current = closeCart;
  useEffect(() => {
    if (changedPath.current !== pathname) close.current();
    changedPath.current = pathname;
  }, [pathname]);
  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (cartOpen && !node.open) node.showModal();
    if (!cartOpen && node.open) node.close();
    if (!cartOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [cartOpen]);

  function change(item: CartItem, qty: number) {
    if (qty > 0) setQty(item.id, qty);
    else removeItem(item.id);
    if (qty > item.qty) trackAddToCart(item, qty - item.qty);
    else trackRemoveFromCart(item, item.qty - qty);
  }

  return <dialog id="storefront-cart" ref={dialog} className={styles.drawer} aria-labelledby="drawer-title"
    onCancel={event => { event.preventDefault(); closeCart(); }}
    onClick={event => { if (event.target === event.currentTarget) closeCart(); }}>
    <div className={styles.panel}>
      <header className={styles.heading}>
        <div><p>KiloMystery</p><h2 id="drawer-title">Carrello <span>{totalQty}</span></h2></div>
        <button type="button" autoFocus aria-label="Chiudi carrello" onClick={closeCart}>×</button>
      </header>
      <div className={styles.body}>
        {cartOpen && <RetiredCartNotice lang={lang} onCatalogClick={closeCart} />}
        {items.length ? <>
          <ul className={styles.lines}>{items.map(item => <li key={item.id}>
            <div><strong>{cartItemTitle(item)}</strong><p>{euro(Math.round(item.pricePerKg * item.weightKg * item.qty * 100))}</p></div>
            <div className={styles.controls}>
              <button type="button" aria-label={`Diminuisci ${cartItemTitle(item)}`} onClick={() => change(item, item.qty - 1)}>−</button>
              <output aria-live="polite">{item.qty}</output>
              <button type="button" aria-label={`Aumenta ${cartItemTitle(item)}`} onClick={() => change(item, item.qty + 1)}>+</button>
              <button type="button" className={styles.remove} onClick={() => change(item, 0)}>Rimuovi</button>
            </div>
          </li>)}</ul>
          <ExtraKg lang={lang} enabled={cartOpen} />
          <RewardsEstimate lang={lang} cart lines={items.map(item => ({ variantId: item.shopifyId, quantity: item.qty }))} />
        </> : <p>Il carrello è vuoto.</p>}
      </div>
      <footer className={styles.footer}>
        {!!items.length && <p>Subtotale <strong>{euro(Math.round(subtotal * 100))}</strong></p>}
        <Link className={styles.cta} href={`/${lang}/cart`} onClick={closeCart}>Vai al carrello <span aria-hidden="true">↗</span></Link>
        <button type="button" className={styles.continue} onClick={closeCart}>Continua a esplorare</button>
      </footer>
    </div>
  </dialog>;
}
