import Header from "@/app/components/Header";
import { publicAvailable } from "@/app/lib/rewards/public";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { getHistory, getPublicCampaign } from "@/app/lib/rewards/public";
import { day, edition } from "@/app/lib/rewards/format";
import { normalizeLang } from "@/i18n/lang";
import { RewardsFinalCTA, RewardsLandingTracking, RewardsMobilePurchase, RewardsPanel } from "@/app/components/rewards/PublicRewards";
import { RewardsLink } from "@/app/components/rewards/RewardsLink";
import { getRewardsReels } from "@/app/lib/rewards/editorial-media";
import { Reveal, RewardsFAQ, RewardsReels, RewardsShop, RewardsSteps } from "@/app/components/rewards/RewardsStory";
import styles from "@/app/components/rewards/campaign.module.css";

export const dynamic = "force-dynamic";
const load = cache(async () => {
  try {
    const [campaign, history] = await Promise.all([getPublicCampaign(), getHistory()]);
    return { campaign, history, failed: false };
  } catch { return { campaign: null, history: [], failed: true }; }
});

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { campaign } = await load();
  const url = `/${normalizeLang((await params).lang)}/rewards`;
  const title = campaign ? `${campaign.title} ${edition(campaign.edition)} · ${campaign.prize}` : "KiloMystery Rewards";
  const description = campaign?.description || "Scopri il programma KiloMystery Rewards per le Mystery Box acquistate online.";
  const images = campaign?.images.length ? [campaign.images[0]] : ["/og.jpg"];
  return { title, description, alternates: { canonical: "/it/rewards" },
    robots: { index: !!campaign && !campaign.demo, follow: true },
    openGraph: { title, description, url, images, type: "website" },
    twitter: { card: "summary_large_image", title, description, images } };
}

export default async function RewardsPage({ params }: { params: Promise<{ lang: string }> }) {
  if (!publicAvailable()) notFound();
  const lang = normalizeLang((await params).lang);
  const { campaign, history, failed } = await load();
  const reels = campaign ? await getRewardsReels() : [];
  return <><Header lang={lang} /><main className={styles.landing}>

    <RewardsPanel lang={lang} landing initial={campaign} failed={failed} />
    {!campaign && <section className={styles.storySection}><div className={styles.sectionHeading}><h1>KiloMystery Rewards</h1>
      {!failed && <p>Al momento non ci sono campagne attive.</p>}</div>
      <RewardsLink className={styles.button} href={`/${lang}#prodotti`}>Esplora le Mystery Box</RewardsLink>
    </section>}
    {campaign && <>
      <RewardsLandingTracking campaign={campaign} />
      <RewardsSteps campaign={campaign} />
      <RewardsShop initial={campaign} lang={lang} />
      <RewardsReels reels={reels} lang={lang} />
      <section id="storico-rewards" className={styles.storySection} aria-labelledby="history-title">
        <Reveal>
          <div className={styles.sectionHeading}><h2 id="history-title">Storico delle edizioni</h2></div>
          {history.length ? <ul className={styles.history}>{history.map(item => <li key={item.edition}>
            <span>Edizione {edition(item.edition)}</span><strong>{item.prize}</strong><time dateTime={item.awarded}>{day(item.awarded)}</time>
            {!!item.winnerNames.length && <p>{item.winnerNames.join(", ")}</p>}
          </li>)}</ul> : <p className={styles.storyCopy}>Nessun premio assegnato da mostrare.</p>}
        </Reveal>
      </section>
      <RewardsFAQ campaign={campaign} lang={lang} />
      <div className={`${styles.storySection} ${styles.resources}`}>
        <section id="regolamento-rewards" className={styles.resource} aria-labelledby="rules-title">
          <h2 id="rules-title">Regolamento ufficiale</h2>
          {campaign.rules.url ? <a className={styles.textLink} href={campaign.rules.url}>Leggi il regolamento {campaign.rules.version}</a>
            : <><p>Bozza non approvata, non valida per partecipazioni reali.</p>
              {campaign.prizeLevels && <RewardsLink className={styles.textLink} href={`/${lang}/rewards/regolamento`}>Leggi la bozza delle condizioni</RewardsLink>}</>}
        </section>
        <section id="accesso-ticket-rewards" className={styles.resource} aria-labelledby="private-tickets-title">
          <h2 id="private-tickets-title">I miei ticket</h2>
          {campaign.ticketAccess ? <>
            <p>Accedi con l’indirizzo email associato all’ordine.</p>
            <Link className={styles.textLink} href={`/${lang}/rewards/tickets`}>Apri l’area privata</Link>
          </> : campaign.simulation ? <>
            <p>Consulta i codici di una partecipazione dimostrativa.</p>
            <Link className={styles.textLink} href={`/${lang}/rewards/email-demo`}>Apri esempio di ticket</Link>
          </> : <p>L’accesso sarà disponibile quando previsto dall’edizione.</p>}
        </section>
      </div>
      <section className={styles.storySection}>
        <div className={styles.finalCTA}><div className={styles.sectionHeading}><h2>La sorpresa inizia qui.</h2></div>
          <RewardsFinalCTA campaign={campaign} lang={lang} /></div>
      </section>
      <RewardsMobilePurchase initial={campaign} />
    </>}
  </main></>;
}
