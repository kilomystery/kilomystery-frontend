'use client';

import { RewardsEstimate, useRewards } from "@/app/components/rewards/PublicRewards";
import { estimate } from "@/app/lib/rewards/rules";
import { BoxQuantity } from "../cart/BoxQuantity";
import Image from "next/image";
import { MysteryPackage } from './MysteryPackage';
import Link from 'next/link';
import { useEffect, useRef, useState, type PointerEvent, type KeyboardEvent } from 'react';
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from 'framer-motion';
import { useCart } from '@/app/components/cart/CartProvider';
import { trackAddToCart, trackViewItemList } from '@/app/lib/tracking';
import { useProductView } from '@/app/lib/tracking/useProductView';
import type { Lang } from '@/i18n/lang';
import { BOX_NAME, BOX_WEIGHTS, type Kg } from '@/app/config/shopifyProducts';
import type { ShowroomVariant } from './types';
import { SHOWROOM_COPY } from './copy';
import styles from './home.module.css';

const WEIGHTS = BOX_WEIGHTS;

async function fetchCatalog(): Promise<ShowroomVariant[]> {
  const response = await fetch('/api/showroom/catalog', { cache: 'no-store', signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error('Catalog unavailable');
  const data = await response.json();
  if (!Array.isArray(data.variants)) throw new Error('Catalog unavailable');
  return data.variants;
}

export default function MysteryShowroom({ lang, deferCatalog = false }: { lang: Lang; deferCatalog?: boolean }) {
  const t = SHOWROOM_COPY[lang];
  const reduce = useReducedMotion();
  const { addItem } = useCart();
  const { campaign, error: rewardsError } = useRewards();
  const [kg, setKg] = useState<Kg>(1);
  const [quantity, setQuantity] = useState(1);
  const [opened, setOpened] = useState(false);
  const [variants, setVariants] = useState<ShowroomVariant[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const touch = useRef<{ x: number; y: number } | null>(null);
  const mounted = useRef(true);
  const showroomRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const wheelGesture = useRef({ delta: 0, lastStep: 0 });
  const scrollStep = Number(opened);

  // Wheel handling is local to the product scene. Boundaries release the page;
  // a short gesture lock absorbs trackpad inertia without skipping every step.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey || busy) return;
      const raw = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      if (!raw) return;
      const direction = Math.sign(raw);
      const next = scrollStep + direction;
      const now = performance.now();
      if (next < 0 || next > 1) {
        wheelGesture.current.delta = 0;
        if (now - wheelGesture.current.lastStep < 550) event.preventDefault();
        return;
      }
      event.preventDefault();
      if (now - wheelGesture.current.lastStep < 650) return;
      const delta = raw * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stage.clientHeight : 1);
      if (Math.sign(wheelGesture.current.delta) !== direction) wheelGesture.current.delta = 0;
      wheelGesture.current.delta += delta;
      if (Math.abs(wheelGesture.current.delta) < 55) return;
      wheelGesture.current = { delta: 0, lastStep: now };
      setOpened(next % 2 === 1);
      setNotice('');
    };
    stage.addEventListener('wheel', wheel, { passive: false });
    return () => stage.removeEventListener('wheel', wheel);
  }, [busy, scrollStep]);

  useEffect(() => {
    const followVariantLink = () => {
      const match = window.location.hash.match(/^#buy-(?:(?:standard|premium)-)?(1|2|3|5|10)$/);
      if (!match) return;
      setKg(Number(match[1]) as Kg);
      setOpened(false);
    };
    followVariantLink();
    window.addEventListener('hashchange', followVariantLink);
    return () => window.removeEventListener('hashchange', followVariantLink);
  }, []);
  const variant = variants.find(v => v.kg === kg);
  const kind = 'Premium' as const;
  useProductView(variant ? { id: `${kind}-${variant.kg}`, shopifyId: variant.id, title: variant.title,
    tier: kind, weightKg: variant.kg, pricePerKg: variant.price / variant.kg, qty: 1 } : undefined, true, stageRef);
  const image = variant?.image ? new URL(variant.image.url) : undefined;
  image?.searchParams.set("width", "240");
  const selectedQuantity = quantity;
  const money = (price: number) => new Intl.NumberFormat(lang, { style: 'currency', currency: 'EUR' }).format(price);

  async function load() {
    setState('loading');
    try {
      const data = await fetchCatalog();
      if (!mounted.current) return;
      setVariants(data); setState('ready');
      trackViewItemList('HomepageShowroom', data.map(v => ({ id: `${kind}-${v.kg}`, shopifyId: v.id, title: v.title, tier: kind, weightKg: v.kg, pricePerKg: v.price / v.kg, qty: 1 })));
    } catch { if (mounted.current) setState('error'); }
  }
  useEffect(() => {
    mounted.current = true;
    const target = showroomRef.current;
    let started = false;
    const refresh = () => { if (started) void load(); };
    const start = () => {
      started = true;
      refresh();
    };
    const observer = deferCatalog && target && typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver(([entry], currentObserver) => {
          if (!entry?.isIntersecting || started) return;
          currentObserver.disconnect();
          start();
        }, { rootMargin: "400px" })
      : null;
    if (observer && target) observer.observe(target);
    else start();
    window.addEventListener('focus', refresh);
    return () => {
      observer?.disconnect();
      mounted.current = false;
      window.removeEventListener('focus', refresh);
    };
    // Loading is independent of the selected weight.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deferCatalog]);

  function sceneKey(event: KeyboardEvent<HTMLDivElement>) {
    if (busy || !['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    setOpened(event.key === 'ArrowDown' || event.key === 'ArrowRight');
  }
  function tilt(event: PointerEvent<HTMLSpanElement>) {
    if (reduce || event.pointerType !== 'mouse') return;
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty('--tilt-x', `${-((event.clientY - rect.top) / rect.height - .5) * 8}deg`);
    event.currentTarget.style.setProperty('--tilt-y', `${((event.clientX - rect.left) / rect.width - .5) * 10}deg`);
  }
  async function add() {
    if (!variant?.available || state !== 'ready' || busy) return;
    setBusy(true); setNotice('');
    try {
      const latest = await fetchCatalog();
      setVariants(latest);
      const fresh = latest.find(v => v.id === variant.id);
      if (!fresh?.available || fresh.price !== variant.price) { setNotice(t.changed); return; }
      const item = { id: `${kind}-${kg}`, title: fresh.title, tier: kind, weightKg: kg, pricePerKg: fresh.price / kg, qty: selectedQuantity, shopifyId: fresh.id, image: fresh.image?.url };
      addItem(item); trackAddToCart(item, selectedQuantity); setNotice(t.added);
    } catch { setState('error'); setNotice(t.error); }
    finally { setBusy(false); }
  }

  return <MotionConfig reducedMotion="user"><section id="prodotti" ref={showroomRef} className={styles.showroom} aria-labelledby="showroom-title">
    <div className={styles.sectionHeading}><div><p className={styles.eyebrow}>{t.collection} <span> / 01</span></p><h2 id="showroom-title">{t.select}</h2></div><p className={styles.micro}>{t.edition}</p></div>
    {WEIGHTS.flatMap(weight => ["", "standard-", "premium-"].map(prefix =>
      <span key={`${prefix}${weight}`} id={`buy-${prefix}${weight}`} className={styles.variantAnchor} aria-hidden="true" />
    ))}
    <div className={styles.showroomLayout}>
      <div className={styles.stageWrap}>
        <div ref={stageRef} className={styles.stage} role="group" aria-label={t.collection} aria-describedby="showroom-gesture-hint" onKeyDown={sceneKey}
          onTouchStart={e => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
          onTouchEnd={e => { if (!touch.current) return; const dx = e.changedTouches[0].clientX - touch.current.x; const dy = e.changedTouches[0].clientY - touch.current.y; if (!busy && Math.max(Math.abs(dx), Math.abs(dy)) > 45) setOpened(true); touch.current = null; }}>
          <span className={styles.stageOrbit} /><span className={styles.stageWord} aria-hidden="true">MYSTERY</span>
          <motion.button type="button" aria-pressed={opened} aria-label={BOX_NAME} className={`${styles.boxButton} ${styles.selectedBox}`} onClick={() => setOpened(!opened)} disabled={busy}
            initial={false} animate={reduce ? { x: 0 } : { x: 0, rotate: opened ? 0 : -3 }} transition={{ type: 'spring', stiffness: 105, damping: 22 }}>
            <span className={styles.tilt} onPointerMove={tilt} onPointerLeave={e => { e.currentTarget.style.setProperty('--tilt-x', '0deg'); e.currentTarget.style.setProperty('--tilt-y', '0deg'); }}><MysteryPackage open={opened} /></span>
          </motion.button>
          <div className={styles.floor} /><div className={styles.scrollProgress} aria-hidden="true">{[0, 1].map(step => <span key={step} data-active={step === scrollStep} />)}</div>
        </div>
        <div className={styles.stageControls}><button type="button" disabled={busy || !opened} onClick={() => setOpened(false)} aria-label={t.close}>←</button><span id="showroom-gesture-hint">{t.discover}</span><button type="button" disabled={busy || opened} onClick={() => setOpened(true)} aria-label={t.discover}>→</button></div>
        <p className={styles.packagingNote}>{t.note}</p>
      </div>
      <div className={styles.productPanel} aria-busy={busy}>
        <AnimatePresence mode="wait" initial={false}><motion.div key={kg} initial={{ opacity: 0, y: reduce ? 0 : 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduce ? 0 : -8 }} transition={{ duration: .18 }}>
          <p className={styles.panelKicker}>{t.detail}</p><h3>{BOX_NAME}</h3>
          {image && <Image src={image.href} alt={BOX_NAME} width={120} height={120}
            className={styles.catalogImage} unoptimized />}
          {lang === "it" && variant?.description && <details className={styles.catalogDescription}>
            <summary>Descrizione</summary><p>{variant.description}</p>
          </details>}
        </motion.div></AnimatePresence>
        <fieldset disabled={busy || state !== 'ready'} className={styles.weights}>
          <legend>{t.weight}</legend>
          <div>
            {WEIGHTS.map(weight => {
              const option = variants.find(v => v.kg === weight);
              const tickets = option && !rewardsError && campaign?.state === "active" && campaign.ticketMode
                ? estimate(campaign, [{ variantId: option.id, quantity: 1 }]).tickets : 0;
              return <button type="button" key={weight} disabled={!option?.available} aria-pressed={kg === weight}
                onClick={() => {
                  setKg(weight);
                  setNotice('');
                }}
                aria-label={`${weight} kg${state === 'ready' && !option?.available ? ` — ${t.sold}` : ''}${tickets ? `, ${tickets} ticket` : ''}`}>
                {weight}<small> kg</small>{tickets > 0 && <small className="block">{tickets} ticket</small>}
              </button>;
            })}
          </div>
        </fieldset>
        <div className={styles.priceRow}><strong data-testid="showroom-price">{state === 'ready' && variant ? money(variant.price * selectedQuantity) : '—'}</strong><span>{state === 'ready' && variant ? `${money(variant.price / kg)} / kg` : ''}</span><span className={styles.availability}>{state === 'ready' ? variant?.available ? `● ${t.available}` : t.sold : ''}</span></div>
        {variant && <RewardsEstimate lang={lang} lines={[{ variantId: variant.id, quantity: selectedQuantity }]} />}
        {variant?.available && <BoxQuantity value={quantity} onChange={setQuantity} disabled={busy} />}
        <button type="button" className={styles.buy} disabled={busy || state !== 'ready' || !variant?.available} onClick={add}>{busy ? t.checking : state === 'loading' ? t.loading : state === 'error' ? t.sold : variant?.available ? t.add : t.sold}<span>↗</span></button>
        <div className={styles.status} role="status">{notice || (state === 'error' ? t.error : '')}{state === 'error' && <button type="button" onClick={() => void load()}>{t.retry} ↻</button>}{notice === t.added && <Link href={`/${lang}/cart`}>{t.cart} →</Link>}</div>
        <div className={styles.panelLinks}><button type="button" aria-expanded={opened} onClick={() => setOpened(!opened)}>{opened ? t.close : t.discover} <span>＋</span></button><Link href={`/${lang}/policy/shipping`}>{t.shipping} ↗</Link></div>
        {opened && <p className={styles.reveal}>{t.reveal}</p>}
      </div>
    </div>
  </section></MotionConfig>;
}
