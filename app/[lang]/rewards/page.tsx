import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { getHistory, getPublicCampaign } from "@/app/lib/rewards/public";
import { day, edition, kg } from "@/app/lib/rewards/format";
import { normalizeLang } from "@/i18n/lang";
import { RewardsFinalCTA, RewardsLandingTracking, RewardsPanel, RewardsTrackedDetails } from "@/app/components/rewards/PublicRewards";
import { UNBOXING_VIDEOS } from "@/app/lib/unboxing-videos";
import styles from "@/app/components/rewards/rewards.module.css";

export const dynamic = "force-dynamic";
const load = cache(async () => {
  try {
    const [campaign, history] = await Promise.all([getPublicCampaign(), getHistory()]);
    return { campaign, history, failed: false };
  } catch { return { campaign: null, history: [], failed: true }; }
});

export async function generateMetadata({ params }: { params: { lang: string } }): Promise<Metadata> {
  const { campaign } = await load();
  const url = `/${normalizeLang(params.lang)}/rewards`;
  const title = campaign ? `${campaign.title} ${edition(campaign.edition)} · ${campaign.prize}` : "KiloMystery Rewards";
  const description = campaign?.description || "Scopri il programma KiloMystery Rewards per le Mystery Box acquistate online.";
  const images = campaign?.images.length ? [campaign.images[0]] : ["/og.jpg"];
  return { title, description, alternates: { canonical: "/it/rewards" },
    robots: { index: !!campaign && !campaign.demo, follow: true },
    openGraph: { title, description, url, images, type: "website" },
    twitter: { card: "summary_large_image", title, description, images } };
}

export default async function RewardsPage({ params }: { params: { lang: string } }) {
  const lang = normalizeLang(params.lang);
  const { campaign, history, failed } = await load();
  return <main className={styles.outer}>
    <nav className={`${styles.section} ${styles.actions}`} aria-label="Rewards">
      <Link className={styles.link} href={`/${lang}`}>KiloMystery</Link>
      {campaign?.ticketAccess && <Link className={styles.link} href={`/${lang}/rewards/tickets`}>I miei ticket</Link>}
    </nav>
    <RewardsPanel lang={lang} landing initial={campaign} failed={failed} />
    {!campaign && <section className={styles.section}><h1 className={styles.kicker}>KiloMystery Rewards</h1>
      {!failed && <p className={styles.copy}>Al momento non ci sono campagne attive.</p>}
      <Link className={styles.cta} href={`/${lang}#prodotti`}>Esplora le Mystery Box</Link>
    </section>}
    {campaign && <>
      <RewardsLandingTracking campaign={campaign} />
      <section className={styles.section}>
        <h2>Come funziona</h2>
        <div className={styles.grid}>
          <article className={styles.card}><h3>Scegli una box aderente</h3><p>Gli acquisti idonei contribuiscono all’obiettivo dell’edizione.</p></article>
          <article className={styles.card}><h3>Consulta le tue partecipazioni</h3><p>I codici vengono associati all’ordine secondo il regolamento.</p></article>
          <article className={styles.card}><h3>Segui l’edizione</h3><p>Al termine della verifica il registro viene congelato per l’assegnazione ufficiale.</p></article>
        </div>
      </section>
      {!!Object.keys(campaign.variants).length && <section className={`${styles.section} ${styles.stack}`}>
        <h2>Mystery Box aderenti</h2>
        <ul className={styles.grid}>{Object.entries(campaign.variants).map(([id, variant]) => (
          <li key={id} className={styles.card}>{variant.label} · {kg(variant.grams)} kg conteggiabili</li>
        ))}</ul>
        <RewardsTrackedDetails campaign={campaign}>
          <p className={styles.copy}>{campaign.ticketMode === "combined_weight" ? "La fascia esatta del peso complessivo prevale. Per gli altri pesi si sommano i ticket delle singole box." : "Le partecipazioni si sommano per singola confezione."}</p>
          <div className={styles.tableWrap}><table className={styles.table}><thead><tr><th>Peso o box</th><th>Partecipazioni</th></tr></thead>
            <tbody>{Object.entries(campaign.ticketTable).map(([key, value]) => <tr key={key}><td>{key === "explorer" ? "Explorer Box" : `${kg(Number(key))} kg`}</td><td>{value}</td></tr>)}</tbody>
          </table></div>
        </RewardsTrackedDetails>
      </section>}
      <section className={styles.section}>
        <h2>Unboxing reali</h2>
        <div className={styles.grid}>{UNBOXING_VIDEOS.map(video => <article className={styles.card} key={video.id}>
          <h3>{video.title[lang] ?? video.title.it}</h3>
          <video className={styles.video} controls playsInline preload="none" poster={video.poster} aria-label={video.title[lang] ?? video.title.it}>
            <source src={video.src} type="video/mp4" />
          </video>
        </article>)}</div>
        <Link className={styles.link} href={`/${lang}/unboxing-experience`}>Guarda la raccolta KiloMystery</Link>
      </section>
      <section className={`${styles.section} ${styles.stack}`}>
        <h2>Domande frequenti</h2>
        <details className={styles.details}><summary>Quali ordini partecipano?</summary><p className={styles.copy}>Controlla il periodo, i canali e le varianti ammessi nel regolamento dell’edizione.</p></details>
        <details className={styles.details}><summary>Come influiscono modifiche e rimborsi?</summary><p className={styles.copy}>Il registro recepisce gli aggiornamenti di Shopify secondo il regolamento.</p></details>
        <details className={styles.details}><summary>Quando diventano validi i ticket?</summary><p className={styles.copy}>I ticket restano provvisori fino alla verifica e al congelamento del registro.</p></details>
        {campaign.rules.url && <p>Regolamento ufficiale · versione {campaign.rules.version}</p>}
        <div><RewardsFinalCTA campaign={campaign} lang={lang} /></div>
      </section>
    </>}
    {!!history.length && <section className={styles.section}><h2>Edizioni precedenti</h2>
      <ul className={styles.grid}>{history.map(item => <li className={styles.card} key={item.edition}>
        <h3>{edition(item.edition)} · {item.prize}</h3><time dateTime={item.awarded}>{day(item.awarded)}</time>
        {!!item.winnerNames.length && <p>{item.winnerNames.join(", ")}</p>}
      </li>)}</ul>
    </section>}
  </main>;
}
