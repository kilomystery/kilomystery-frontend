import { notFound } from "next/navigation";
import { getPublicCampaign } from "@/app/lib/rewards/public";
import { aggregateTicketScale, draftTicketRuleVersion } from "@/app/lib/rewards/aggregate-tickets";
import { kg } from "@/app/lib/rewards/format";
import { RewardsLink } from "@/app/components/rewards/RewardsLink";
import styles from "@/app/components/rewards/campaign.module.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Regolamento Mega Rewards", robots: { index: false, follow: false } };

export default async function RulesPage({ params }: { params: Promise<{ lang: string }> }) {
  const campaign = await getPublicCampaign();
  if (!campaign?.prizeLevels && !campaign?.rules.url) notFound();
  const base = `/${(await params).lang}/rewards`;
  if (!campaign.demo && campaign.rules.url) return <main className={styles.landing}><section className={styles.storySection}>
    <h1>Regolamento ufficiale</h1><p>Versione {campaign.rules.version}{campaign.rules.date && <> · <time dateTime={campaign.rules.date}>{campaign.rules.date.split("-").reverse().join("/")}</time></>}</p>
    <a className={styles.button} href={campaign.rules.url}>Scarica il PDF pubblicato</a>
  </section></main>;

  return <main className={styles.landing}><section className={`${styles.storySection} ${styles.megaRules}`}>
    <RewardsLink className={styles.textLink} href={base}>← Torna a Mega Rewards</RewardsLink>
    <p className={styles.demoLabel}>Bozza non approvata · non valida per partecipazioni reali</p>
    <h1>Condizioni commerciali di Mega Rewards</h1>
    <section><h2>1. Edizione e durata</h2><p>Ogni edizione dura 30 giorni di calendario, nell’orario di Roma. Le date di apertura e chiusura saranno indicate nel PDF definitivo. I livelli raggiunti non anticipano la chiusura e non sono previste proroghe o rinnovi automatici.</p></section>
    <section><h2>2. Ordini e ticket</h2><p>Proposta {draftTicketRuleVersion}, da validare con il consulente e il perito. Partecipano le varianti aderenti acquistate online e pagate nella finestra. Il peso utile si somma per singolo ordine.</p>
      <ul>{aggregateTicketScale.slice(1).map((tickets, index) => <li key={index}>{index + 1} kg · {tickets} ticket</li>)}</ul>
      <p>Oltre 10 kg, si applica la formula 30 + (kg aderenti − 10) × 4. Per eventuali pesi frazionari, la proposta usa la fascia inferiore fino a 10 kg e arrotonda per difetto il numero dei ticket oltre 10 kg.</p>
      <p>Explorer contribuisce con 15 kg. Il kg omaggio è escluso. L’extra da 21,90 € è escluso dal peso usato per i ticket. Ordini di test, annullati, non pagati o precedenti all’apertura sono esclusi.</p>
      <RewardsLink className={styles.textLink} href={`${base}#selettore-ticket`}>Tabella dimostrativa delle partecipazioni</RewardsLink></section>
    <section><h2>3. Livelli del montepremi</h2><ul>{campaign.prizeLevels?.map(level => <li key={level.key}>
      {level.grams ? `${kg(level.grams)} kg` : "Premio base"} · {level.prize} · {level.winners} {level.winners === 1 ? "vincitore" : "vincitori"}
    </li>)}</ul>
      <p>Fa fede unicamente il livello più alto raggiunto dal peso netto idoneo dopo la riconciliazione. I premi di livello non sono cumulabili. Si assegna un unico premio a un vincitore. Da 0 a meno di 1.000 kg si assegna AirPods Pro. Da 1.000 a meno di 2.000 kg si assegna PlayStation 5. Da 2.000 kg in poi si assegna iPhone 18 Pro. Tutti i ticket validi dell’edizione partecipano allo stesso montepremi finale, indipendentemente dal momento in cui sono stati attribuiti.</p></section>
    <section><h2>4. Resi, verifica e assegnazione</h2><p>Annullamenti e rimborsi possono ridurre kg, ticket e livello. Alla scadenza si chiudono le adesioni e si riconciliano ordini e resi. Il montepremi e l’elenco dei ticket sono congelati dopo la verifica. L’assegnazione è supervisionata e verbalizzata secondo il PDF approvato. La demo non assegna premi.</p></section>
    <section><h2>5. Dati e comunicazione dei risultati</h2><p>I ticket sono consultabili nell’area privata tramite l’indirizzo associato all’ordine. Tempi, modalità di contatto, consegna, eventuali riserve, premi non assegnati e informativa privacy saranno precisati nel regolamento definitivo.</p></section>
    <section><h2>6. Elementi da validare prima della pubblicazione</h2><p>Promotore, territorio, destinatari, date, modelli e valori commerciali esatti, condizioni dei premi e delle eventuali spese, metodo di assegnazione, verifica, consegna e adempimenti applicabili. L’attivazione richiede approvazione legale, riferimento agli adempimenti e PDF definitivo con versione verificata.</p>
      <a className={styles.textLink} href="https://www.normattiva.it/uri-res/N2Ls?urn:nir:presidente.repubblica:decreto:2001-10-26;430">Consulta il D.P.R. 430/2001</a></section>
  </section></main>;
}
