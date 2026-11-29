import { notFound } from "next/navigation";
import { flag } from "@/app/lib/rewards/db";
import { RewardsAdminLogin } from "@/app/components/rewards/RewardsAdminLogin";
import { normalizeLang } from "@/i18n/lang";
import styles from "@/app/components/rewards/rewards.module.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Accesso amministrativo Rewards", robots: { index: false, follow: false }, referrer: "no-referrer" };
export default async function RewardsAdminAccess({ params }: { params: Promise<{ lang: string }> }) {
  if (!flag("ADMIN")) notFound();
  return <main className={styles.outer}><section className={styles.section}>
    <h1 className={styles.kicker}>Accedi a KiloMystery Rewards</h1>
    <RewardsAdminLogin destination={`/${normalizeLang((await params).lang)}/rewards/admin`} />
  </section></main>;
}
