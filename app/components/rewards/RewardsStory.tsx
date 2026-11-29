"use client";

import { EXTRA_KG_ID, LEGACY_EXTRA_ID, LEGACY_BOX_IDS } from "@/app/config/shopifyProducts";
import { MysteryPackage } from "../home/MysteryPackage";
import type { ShopImage, ShowroomVariant } from "../home/types";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useCart } from "@/app/components/cart/CartProvider";
import { trackAddToCart, trackRewards } from "@/app/lib/tracking";
import { useProductView } from "@/app/lib/tracking/useProductView";
import { edition, euro, kg } from "@/app/lib/rewards/format";
import type { PublicCampaign } from "@/app/lib/rewards/public";
import type { Reel } from "@/app/lib/rewards/editorial-media";
import { aggregateTicketMode, aggregateTicketScale } from "@/app/lib/rewards/aggregate-tickets";
import { estimate } from "@/app/lib/rewards/rules";
import { AnimatedNumber, PrizeScene, RewardsTrackedDetails, useRewards } from "./PublicRewards";
import styles from "./campaign.module.css";
import { RewardsLink } from "./RewardsLink";
import { RewardsQuantity } from "./RewardsQuantity";

export function Reveal({ children }: { children: ReactNode }) {
  const element = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = element.current;
    if (!node || !("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        node.dataset.entered = "true";
        observer.disconnect();
      }
    }, { threshold: 0.1 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return <div className={styles.reveal} ref={element}>{children}</div>;
}

function TicketArt() {
  return <div className={styles.ticketArt} aria-hidden="true"><i /><i /><i><span>KM</span><b>TICKET</b></i></div>;
}

export function RewardsSteps({ campaign }: { campaign: PublicCampaign }) {
  return <section id="come-partecipare" className={styles.storySection} aria-labelledby="steps-title">
    <Reveal>
      <div className={styles.sectionHeading}><h2 id="steps-title">Come funziona</h2></div>
      <ol className={styles.steps}>
        <li><div className={`${styles.stepVisual} ${styles.boxArt}`}><MysteryPackage /></div>
          <div><span className={styles.stepNumber}>01</span><h3>Scegli la tua Mystery Box</h3><p>Acquista online la Mystery Box del peso che preferisci tra quelle aderenti.</p></div></li>
        <li><div className={styles.stepVisual}><TicketArt /></div>
          <div><span className={styles.stepNumber}>02</span><h3>Ricevi i tuoi ticket</h3><p>Ricevi le partecipazioni digitali associate al tuo acquisto idoneo.</p></div></li>
        <li><div className={styles.stepVisual}><PrizeScene campaign={campaign} miniature /></div>
          <div><span className={styles.stepNumber}>03</span><h3>Partecipa all’estrazione</h3><p>{campaign.prizeLevels
            ? "Tutti i ticket validi dell’edizione concorrono al montepremi finale dopo i 30 giorni e la riconciliazione."
            : "Segui il contatore e scopri quando termina la raccolta delle partecipazioni."}</p></div></li>
      </ol>
    </Reveal>
  </section>;
}

type Price = { id: string; price: number; available: boolean };
type Prices = { variants: Price[]; simulation?: boolean };
type Choice = {
  id: string; label: string; grams: number; bonus: number; tier: "KiloMystery Box" | "Explorer";
};

export function campaignChoices(campaign: Pick<PublicCampaign, "variants" | "demo" | "simulation">): Choice[] {
  return Object.entries(campaign.variants).filter(([id, variant]) =>
    id !== EXTRA_KG_ID && id !== LEGACY_EXTRA_ID && !/^UP-/i.test(variant.sku ?? "") &&
    (!LEGACY_BOX_IDS.has(id) || (campaign.demo && !campaign.simulation))
  ).map(([id, variant]): Choice => {
    const explorer = variant.ticketKey === "explorer";
    return { id, label: explorer ? "Explorer 15+1 kg" : `KiloMystery Box · ${kg(variant.grams)} kg`,
      grams: variant.grams, bonus: variant.bonusGrams ?? 0, tier: explorer ? "Explorer" : "KiloMystery Box" };
  }).sort((a,b) => a.grams - b.grams);
}

function weightLabel(choice: Choice) {
  return choice.bonus ? `${kg(choice.grams)}+${kg(choice.bonus)} kg` : `${kg(choice.grams)} kg`;
}

function cartItem(choice: Choice, price: number, quantity: number, image?: string) {
  const tier = "Premium" as const;
  const weightKg = (choice.grams + choice.bonus) / 1000;
  return { id: choice.tier === "Explorer" ? "Explorer-16" : `${tier}-${weightKg}`, title: choice.label,
    tier, weightKg, pricePerKg: price / weightKg, qty: quantity, shopifyId: choice.id, image: image ?? storefrontPhotos[choice.tier] };
}

// Last verified storefront photos cover the protected Preview when the catalog feed is unavailable.
const storefrontPhotos = {
  "KiloMystery Box": "https://cdn.shopify.com/s/files/1/1016/0468/8210/files/Scatola_misteriosa_neon_Kilo.png?v=1795887889",
  Explorer: "https://cdn.shopify.com/s/files/1/1016/0468/8210/files/explorerbox500.png?v=1763722097",
};

async function storefrontImages(signal: AbortSignal) {
  async function read(path: string) {
    const response = await fetch(path, { cache: "no-store", signal });
    if (!response.ok) throw new Error("Catalogo non disponibile");
    return response.json();
  }
  const [boxes, offers] = await Promise.allSettled([
    read("/api/showroom/catalog") as Promise<{ variants: ShowroomVariant[] }>,
    read("/api/showroom/catalog?offers") as Promise<{ offers: { explorer?: { id: string; image?: ShopImage } } }>,
  ]);
  const variants = boxes.status === "fulfilled" ? boxes.value.variants : [];
  const explorer = offers.status === "fulfilled" ? offers.value.offers.explorer : undefined;
  return new Map((explorer ? [...variants, explorer] : variants).flatMap(variant =>
    variant.image?.url ? [[variant.id, variant.image.url] as const] : []));
}

async function getPrices(signal?: AbortSignal): Promise<Prices> {
  const response = await fetch("/api/rewards/catalog", { cache: "no-store", signal });
  if (!response.ok) throw new Error();
  return response.json();
}

export function RewardsShop({ initial, lang }: { initial: PublicCampaign; lang: string }) {
  const { campaign: live, loaded, error } = useRewards();
  const campaign = loaded ? live : initial;
  const eligible = campaign?.state === "active" && !!campaign.ticketMode;
  return campaign && eligible ? <RewardsShopView campaign={campaign} lang={lang} available={!error} /> : null;
}

function RewardsShopView({ campaign, lang, available }: { campaign: PublicCampaign; lang: string; available: boolean }) {
  const { addItem } = useCart();
  const choices = campaignChoices(campaign);
  const weights = [...new Set(choices.map(row => row.grams))];
  const [selectedId, selectId] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [prices, setPrices] = useState<Prices>();
  const [images, setImages] = useState<Map<string, string>>();
  const [catalogError, setCatalogError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [added, setAdded] = useState(false);
  const purchaseLocked = useRef(false);
  const view = useRef<HTMLElement>(null);
  const editionKey = `${campaign.edition}:${Object.keys(campaign.variants).sort().join(",")}`;

  useEffect(() => {
    const request = new AbortController();
    const timeout = window.setTimeout(() => { request.abort(); setCatalogError(true); }, 12000);
    setPrices(undefined);
    setCatalogError(false);
    void getPrices(request.signal).then(data => setPrices(data)).catch(() => {
      if (!request.signal.aborted) setCatalogError(true);
    }).finally(() => clearTimeout(timeout));
    return () => { request.abort(); clearTimeout(timeout); };
  }, [editionKey]);

  useEffect(() => {
    const request = new AbortController();
    void storefrontImages(AbortSignal.any([request.signal, AbortSignal.timeout(10000)])).then(data => {
      if (!request.signal.aborted) setImages(data);
    }).catch(() => {});
    return () => request.abort();
  }, []);

  const selected = choices.find(choice => choice.id === selectedId) ?? choices[0];
  const price = prices?.variants.find(row => row.id === selected?.id);
  useProductView(selected && price ? cartItem(selected, price.price, 1) : undefined, !campaign.demo && available, view);
  if (!selected) return null;
  const tickets = estimate(campaign, [{ variantId: selected.id, quantity }]).tickets;
  const showroomWeights = [1, 2, 3, 5, 10];
  const fallbackUrl = selected.tier === "Explorer" ? `/${lang}/products#explorer-box` :
    showroomWeights.includes(selected.grams / 1000) ? `/${lang}#buy-${selected.grams / 1000}` : `/${lang}#prodotti`;
  const priceLabel = prices?.simulation ? "Prezzo di collaudo" : "Prezzo Shopify";
  const disabled = !available || !prices || !price?.available || busy;
  const select = (choice: Choice) => {
    selectId(choice.id);
    setNotice("");
    setAdded(false);
    if (!campaign.demo) trackRewards("EligibleVariant", campaign.edition);
  };

  async function add() {
    if (disabled || !price || purchaseLocked.current) return;
    purchaseLocked.current = true;
    setBusy(true);
    setNotice("");
    try {
      const latest = await getPrices(AbortSignal.timeout(10000));
      setPrices(latest);
      const fresh = latest.variants.find(row => row.id === selected.id);
      if (!fresh?.available || fresh.price !== price.price) {
        setNotice("Prezzo o disponibilità aggiornati. Verifica la variante e riprova.");
        return;
      }
      const item = cartItem(selected, fresh.price, quantity, images?.get(selected.id));
      addItem(item);
      if (!campaign.demo) trackAddToCart(item, quantity);
      setAdded(true);
      setNotice("Mystery Box aggiunta al carrello.");
    } catch { setNotice("Prezzo e disponibilità non verificabili. Riprova."); }
    finally { setBusy(false); purchaseLocked.current = false; }
  }

  return <>
    <section className={`${styles.storySection} ${styles.selectorSection}`} id="selettore-ticket" aria-labelledby="selector-title" ref={view}>
      <Reveal>
        <div className={styles.sectionHeading}><h2 id="selector-title">Più kg. <em>Più ticket.</em></h2><p>Scopri quante partecipazioni ricevi con la tua Mystery Box.</p></div>
        <div className={styles.selector}>
          <div className={styles.selectorControls}>
            <fieldset disabled={busy} className={styles.choiceGroup}>
              <legend>Peso della box</legend>
              {weights.map(weight => {
                const matching = choices.filter(choice => choice.grams === weight);
                const choice = matching.find(choice => choice.tier === selected.tier) ?? matching[0];
                const label = `${choice.tier === "Explorer" ? "Explorer " : ""}${weightLabel(choice)}`;
                const perBox = estimate(campaign, [{ variantId: choice.id, quantity: 1 }]).tickets;
                return <button type="button" key={weight} data-weight={label} aria-pressed={selected.grams === weight} onClick={() => select(choice)}>
                  <span>{label}</span><strong>{perBox} ticket</strong>
                </button>;
              })}
            </fieldset>
            <p className={styles.selectionName}>{selected.label}</p>
            {price ? <p className={styles.priceLine}><strong>{euro(Math.round(price.price * quantity * 100))}</strong> <span>{priceLabel}</span>
              {!price.available && <span> · Esaurita</span>}</p>
              : <p className={styles.priceLine}>{catalogError ? "Prezzi Shopify temporaneamente non disponibili."
                : prices ? campaign.simulation ? "Prezzo Shopify non disponibile nella demo online." : "Prezzo Shopify non disponibile per questa variante."
                  : "Verifica del prezzo Shopify…"}</p>}
            <RewardsQuantity value={quantity} onChange={setQuantity} disabled={busy} />
            <div className={styles.promoActions}>
              {price?.available ? <button type="button" disabled={disabled} className={styles.button} onClick={() => void add()}>
                {busy ? "Verifica in corso…" : "Aggiungi al carrello"} <span aria-hidden="true">↗</span>
              </button> : <RewardsLink className={styles.button} href={fallbackUrl}>
                Esplora {selected.tier === "Explorer" ? "Explorer" : selected.tier} <span aria-hidden="true">↗</span></RewardsLink>}
              {added && <RewardsLink className={styles.textLink} href={`/${lang}/cart`}>Vai al carrello</RewardsLink>}
            </div>
            {!!notice && <p className={styles.notice} role="status">{notice}</p>}
          </div>
          <div className={styles.selectorResult}>
            <div key={selected.id} className={styles.ticketEntrance}><TicketArt /></div>
            <p aria-live="polite"><strong><AnimatedNumber value={tickets} /></strong><span>{tickets === 1 ? "ticket digitale" : "ticket digitali"}</span></p>
            <small>{selected.label} · {quantity === 1 ? "1 confezione" : `${quantity} confezioni`}</small>
          </div>
        </div>
        <RewardsTrackedDetails campaign={campaign}>
          <p className={styles.storyCopy}>{campaign.ticketMode === aggregateTicketMode ?
            "Si sommano i kg aderenti del singolo ordine. Oltre 10 kg si aggiungono 4 ticket per kg. Explorer conta 15 kg utili e l’extra da 21,90 € non genera ticket."
            : campaign.ticketMode === "combined_weight" ? "Per ogni ordine si applica la fascia esatta del peso aderente, se prevista. Oltre le fasce previste si sommano i ticket delle confezioni. Explorer vale 50 ticket e il kg omaggio è escluso." : "I ticket si calcolano per singola confezione."}</p>
          <ul className={styles.ticketList}>{campaign.ticketMode === aggregateTicketMode ?
            aggregateTicketScale.slice(1).map((tickets, index) => <li key={index}><span>{index + 1} kg</span><strong>{tickets} ticket</strong></li>) :
            choices.map(choice => <li key={choice.id}><span>{choice.label}</span>
              <strong>{estimate(campaign, [{ variantId: choice.id, quantity: 1 }]).tickets} ticket</strong></li>)}</ul>
        </RewardsTrackedDetails>
      </Reveal>
    </section>
    <section className={styles.storySection} id="mystery-box" aria-labelledby="boxes-title">
      <Reveal><div className={styles.sectionHeading}><h2 id="boxes-title">Le Mystery Box aderenti</h2></div>
        <ul className={styles.productGrid}>{(["KiloMystery Box", "Explorer"] as const).flatMap(tier => {
          const group = choices.filter(choice => choice.tier === tier);
          const first = group.find(choice => prices?.variants.some(row => row.id === choice.id && row.available)) ?? group[0];
          if (!first) return [];
          const minimum = prices?.variants.filter(row => row.available && group.some(choice => choice.id === row.id)).map(row => row.price);
          return [<li key={tier}>
            <Image src={images?.get(first.id) ?? storefrontPhotos[tier]} alt="" width={390} height={240}
              sizes="(max-width: 740px) 40vw, 420px" unoptimized />
            <div><h3>{tier}</h3><p>{group.map(weightLabel).join(" · ")}</p>
              {!!minimum?.length && <p>{prices?.simulation ? "Da (collaudo)" : "Da"} <strong>{euro(Math.round(Math.min(...minimum) * 100))}</strong></p>}
              <a className={styles.textLink} href="#selettore-ticket" onClick={() => select(first)}>Scegli {tier} <span aria-hidden="true">↗</span></a></div>
          </li>];
        })}</ul>
      </Reveal>
    </section>
  </>;
}

export function RewardsReels({ reels, lang }: { reels: Reel[]; lang: string }) {
  const [playing, setPlaying] = useState<string | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (playing) video.current?.focus({ preventScroll: true });
  }, [playing]);
  if (!reels.length) return null;
  return <section className={styles.storySection} aria-labelledby="reels-title">
    <Reveal><div className={styles.sectionHeading}><h2 id="reels-title">Guarda cosa puoi trovare</h2><p>Unboxing di KiloMystery.</p></div>
      <div className={styles.reels}>{reels.map(reel => <figure key={reel.id}>
        <div className={styles.reelMedia}>
          {playing === reel.id
            ? <video ref={video} tabIndex={0} aria-label={reel.title} controls autoPlay playsInline preload="none" poster={reel.poster}>
                <source src={reel.src} />
                {reel.captions && <track kind="captions" srcLang="it" label="Italiano" src={reel.captions} />}
              </video>
            : <button type="button" aria-label={`Riproduci ${reel.title}`} onClick={() => setPlaying(reel.id)}>
                <Image src={reel.poster} alt="" width={360} height={640} sizes="(max-width: 740px) 45vw, 322px" unoptimized={reel.poster.startsWith("https://")} loading="lazy" />
                <span aria-hidden="true">▶</span>
              </button>}
        </div><figcaption>{reel.title}</figcaption>
      </figure>)}</div>
      <Link href={`/${lang}/unboxing-experience`} className={styles.textLink}>Tutti gli unboxing <span aria-hidden="true">↗</span></Link>
    </Reveal>
  </section>;
}

export function RewardsFAQ({ campaign, lang }: { campaign: PublicCampaign; lang: string }) {
  const rules = campaign.rules.url;
  const regulation = rules && <a className={styles.textLink} href={rules}
    onClick={() => !campaign.demo && trackRewards("Rules", campaign.edition)}>Leggi il regolamento</a>;
  const entries: [string, ReactNode][] = [
    ["Come funziona KiloMystery Rewards?", "Le Mystery Box aderenti acquistate online contribuiscono all’obiettivo e possono assegnare ticket secondo le condizioni dell’edizione."],
    ...(campaign.ticketMode === aggregateTicketMode ? [
      ["Come si calcolano i ticket oltre 10 kg?", "Si parte da 30 ticket a 10 kg e se ne aggiungono 4 per ogni kg aderente oltre i 10. Due box da 5 kg e un extra da 21,90 € valgono 30 ticket."],
      ["Come contano Explorer e l’extra?", "Explorer contribuisce con 15 kg, escluso il kg omaggio. L’extra da 21,90 € non contribuisce al peso usato per calcolare i ticket. Si calcola ogni ordine separatamente."],
    ] as [string, ReactNode][] : []),
    ["Come ricevo i miei ticket?", "Le partecipazioni vengono associate agli acquisti idonei. Se previsto per l’edizione, riceverai i codici all’indirizzo email dell’ordine."],
    ["Quando si conclude la campagna?", campaign.prizeLevels ? "La raccolta termina dopo 30 giorni, anche se il livello massimo viene raggiunto prima."
      : `La raccolta termina al raggiungimento di ${kg(campaign.goal)} kg o alla data massima prevista dal regolamento.`],
    [`Cosa succede se non vengono raggiunti i ${kg(campaign.goal)} kg entro la scadenza?`, <>La raccolta si chiude alla data massima. {campaign.prizeGuaranteed
      ? "Il premio è garantito secondo il regolamento dell’edizione."
      : "Per verifica e assegnazione si applicano le condizioni dell’edizione."} {regulation}</>],
    ["Dove posso controllare le mie partecipazioni?", campaign.ticketAccess ? <>Accedi a <Link className={styles.textLink} href={`/${lang}/rewards/tickets`}>I miei ticket</Link> con l’email associata all’ordine.</> : "L’area I miei ticket sarà accessibile quando prevista dall’edizione."],
    ["Cosa succede se annullo o restituisco un ordine?", <>Annullamenti e resi possono modificare il contributo all’obiettivo e comportare la revoca dei ticket secondo il regolamento. {regulation}</>],
    ["Come viene assegnato il premio?", <>Dopo la verifica delle partecipazioni, il premio viene assegnato secondo la procedura ufficiale dell’edizione. {regulation}</>],
    [`Le Mystery Box contengono sicuramente un ${campaign.prize}?`, `${campaign.prize} è il premio dell’edizione Rewards. Il contenuto delle Mystery Box è a sorpresa e l’inclusione del premio nella box non è garantita.`],
  ];
  return <section id="faq-rewards" className={styles.storySection} aria-labelledby="faq-title">
    <Reveal><div className={styles.sectionHeading}><h2 id="faq-title">Domande frequenti</h2>
      {campaign.simulation && <p>Condizioni dimostrative, in attesa del regolamento approvato.</p>}</div>
      <div className={styles.faq}>{entries.map(([question, answer]) => <details key={question}>
        <summary>{question}<span aria-hidden="true">+</span></summary><div><p>{answer}</p></div>
      </details>)}</div>
      {rules && <p className={styles.regulation}>{regulation}{campaign.rules.version && ` · Versione ${campaign.rules.version} · Edizione ${edition(campaign.edition)}`}</p>}
    </Reveal>
  </section>;
}
