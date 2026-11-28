import { notFound } from "next/navigation";
import { isDemo } from "@/app/lib/rewards/environment";
import { demoCodes, demoOrder } from "@/app/lib/rewards/email-demo";
import styles from "@/app/components/rewards/rewards.module.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ticket dimostrativi Rewards", robots: { index: false, follow: false } };

export default function EmailDemo() {
  if (!isDemo()) notFound();
  return <main className={styles.outer}><section className={`${styles.section} ${styles.stack}`}>
    <h1>Ticket dimostrativi</h1>
    <p>Ordine {demoOrder} · 5 kg · 10 ticket provvisori di prova</p>
    <ul>{demoCodes.map(ticket => <li key={ticket.code}><code>{ticket.code}</code></li>)}</ul>
    <p><a className={styles.link} href="/it/rewards#faq-rewards">Condizioni della simulazione</a></p>
  </section></main>;
}
