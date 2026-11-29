import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireRewardsAdmin } from "@/app/lib/rewards/admin-session";
import { flag, isDemo } from "@/app/lib/rewards/db";
import { demoPresentation, presentation } from "@/infra/rewards/draw/presentation.mjs";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dimostrazione schermata di assegnazione", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function DrawDemo({ params }: { params: Promise<{ lang: string }> }) {
  if (!flag("ADMIN") || !isDemo()) notFound();
  if (await requireRewardsAdmin()) redirect(`/${(await params).lang}/rewards/admin/accesso`);
  return <main style={{ background: "#140e20", color: "#fff" }}>
    <Link href={`/${(await params).lang}/rewards/admin`} style={{ display: "inline-block", padding: "1rem" }}>← Dashboard</Link>
    <iframe title="Schermata dimostrativa di assegnazione" srcDoc={presentation(demoPresentation)}
      sandbox="allow-scripts" allowFullScreen style={{ display: "block", width: "100%", height: "calc(100dvh - 3.5rem)", border: 0 }} />
  </main>;
}
