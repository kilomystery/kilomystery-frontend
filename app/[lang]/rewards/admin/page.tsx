import { notFound, redirect } from "next/navigation";
import { requirePoporamaSession } from "@/app/lib/poporama-auth";
import { flag } from "@/app/lib/rewards/db";
import { RewardsAdmin } from "@/app/components/rewards/RewardsAdmin";
import styles from "@/app/components/rewards/rewards.module.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Amministrazione Rewards", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function AdminPage({ params }: { params: { lang: string } }) {
  if (!flag("ADMIN")) notFound();
  if (await requirePoporamaSession()) redirect(`/${params.lang}/poporama-accesso`);
  return <main className={styles.outer}><section className={`${styles.section} ${styles.stack}`}>
    <h1 className={styles.kicker}>Dashboard KiloMystery Rewards</h1>
    <RewardsAdmin />
  </section></main>;
}
