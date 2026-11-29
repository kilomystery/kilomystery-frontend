import { notFound, redirect } from "next/navigation";
import { requireRewardsAdmin } from "@/app/lib/rewards/admin-session";
import { flag } from "@/app/lib/rewards/db";
import { RewardsAdminLogout } from "@/app/components/rewards/RewardsAdminLogin";
import { RewardsAdmin } from "@/app/components/rewards/RewardsAdmin";
import styles from "@/app/components/rewards/rewards.module.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Amministrazione Rewards", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function AdminPage({ params }: { params: Promise<{ lang: string }> }) {
  if (!flag("ADMIN")) notFound();
  if (await requireRewardsAdmin()) redirect(`/${(await params).lang}/rewards/admin/accesso`);
  return <main className={styles.outer}><section className={`${styles.section} ${styles.stack}`}>
    <h1 className={styles.kicker}>Dashboard KiloMystery Rewards</h1>
    <RewardsAdminLogout destination={`/${(await params).lang}/rewards/admin/accesso`} />
    <RewardsAdmin />
  </section></main>;
}
