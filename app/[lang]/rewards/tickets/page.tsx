import Link from "next/link";
import { notFound } from "next/navigation";
import { customerEnabled } from "@/app/lib/rewards/customer";
import { CustomerRewards } from "@/app/components/rewards/CustomerRewards";
import styles from "@/app/components/rewards/rewards.module.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "I miei ticket", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function TicketsPage({ params }: { params: Promise<{ lang: string }> }) {
  if (!customerEnabled()) notFound();
  return <main className={styles.outer}><section className={`${styles.section} ${styles.stack}`}>
    <Link href={`/${(await params).lang}/rewards`} className={styles.link}>KiloMystery Rewards</Link>
    <h1 className={styles.kicker}>I miei ticket</h1>
    <CustomerRewards />
  </section></main>;
}
