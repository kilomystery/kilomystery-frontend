import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import Header from "@/app/components/Header";
import Footer from "@/app/components/Footer";
import { MesagneCountdown, MesagneDirections } from "@/app/components/events/MesagneControls";
import { MesagneBrands, MesagneHeroPhoto } from "@/app/components/events/MesagnePromo";
import styles from "@/app/components/events/mesagne.module.css";
import { MESAGNE_PATH, mesagne, mesagneAddress, mesagneDay, mesagneTime } from "@/app/config/mesagne";
import { CANONICAL_SITE_URL } from "@/src/seo/site";

const canonical = CANONICAL_SITE_URL + MESAGNE_PATH;
const image = CANONICAL_SITE_URL + "/events/mesagne-social.jpg";
const title = "KiloMystery Mesagne – Pacchi Smarriti e Mystery Box dal 12 Dicembre";
const description = `Dal 12 dicembre a Mesagne (BR): pacchi postali non reclamati al kg e Mystery Box di abbigliamento BLACK MYSTERY. Orari e indicazioni per ${mesagneAddress}, fino a esaurimento scorte.`;

export function generateMetadata(): Metadata {
  if (!mesagne.enabled) return { robots: { index: false, follow: false } };
  return {
    title: { absolute: title },
    description,
    alternates: { canonical, languages: { it: canonical } },
    openGraph: {
      type: "website", locale: "it_IT", siteName: "KiloMystery", url: canonical,
      title, description, images: [{ url: image, width: 1200, height: 630, alt: mesagne.title }],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

const whatsapp = "https://wa.me/?" + new URLSearchParams({
  text: `${mesagne.title}. Apertura ${mesagneDay}, ore ${mesagneTime}. ${canonical}`,
});

const photos = [
  ["find-01", "Una borsa trovata durante un precedente evento KiloMystery"],
  ["find-02", "Un trapano trovato durante un precedente evento KiloMystery"],
  ["find-12", "Un cliente mostra una scatola appena aperta"],
  ["find-08", "Due clienti mostrano le scarpe trovate durante l’evento"],
  ["find-10", "La confezione di uno smartwatch trovato durante l’evento"],
];

const questions = [
  ["Quando apre l’evento?", `L’apertura è ${mesagneDay} alle ${mesagneTime}, ora italiana. L’evento prosegue fino a esaurimento scorte.`],
  ["Dove si svolge?", `Presso ${mesagne.venue}, in ${mesagneAddress}. Usa il pulsante «Come arrivare» per aprire il percorso su Google Maps.`],
  ["Come si acquistano i pacchi postali?", "Scegli i pacchi disponibili e portali alla pesatura. Il prezzo dei pacchi dipende dal loro peso."],
  ["Che cosa sono le Mystery Box BLACK MYSTERY?", "Sono scatole a sorpresa di abbigliamento presentate da BLACK MYSTERY in collaborazione con Black Sheep Store."],
  ["Quanto dura l’evento?", "La disponibilità dipende dalle scorte. Gli orari confermati sono riportati sopra."],
];

export default function MesagnePage() {
  if (!mesagne.enabled) notFound();
  const trackingEnabled = process.env.VERCEL_ENV !== "preview";
  const schema = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: mesagne.title,
    description,
    url: canonical,
    startDate: mesagne.startsAt,
    image,
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: {
      "@type": "Place", name: mesagne.venue,
      address: {
        "@type": "PostalAddress", streetAddress: mesagne.street, addressLocality: mesagne.city,
        addressRegion: mesagne.province, addressCountry: "IT",
      },
    },
    organizer: { "@type": "Organization", name: "KiloMystery", url: CANONICAL_SITE_URL },
  };
  return (
    <>
      <Header lang="it" />
      <main className={styles.landing} lang="it">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
        <section className={styles.hero} aria-labelledby="mesagne-title">
          <div className={styles.heroCopy}>
            <div className={styles.kicker}>POP-UP · MESAGNE (BR)</div>
            <MesagneBrands />
            <h1 id="mesagne-title">{mesagne.title}</h1>
            <p>Pacchi postali non reclamati al kg e Mystery Box di abbigliamento. Due brand, un unico grande evento!</p>
            <p className={styles.date}><time dateTime={mesagne.startsAt}>{mesagneDay}, ore {mesagneTime}</time><br />{mesagneAddress} · {mesagne.availability}</p>
            <MesagneCountdown />
            <div className={styles.actions}>
              <MesagneDirections source="hero" className={styles.primary} trackingEnabled={trackingEnabled}>COME ARRIVARE</MesagneDirections>
              <a className={styles.outline} href={whatsapp} target="_blank" rel="noopener noreferrer">Condividi su WhatsApp <span aria-hidden="true">↗</span></a>
            </div>
          </div>
          <MesagneHeroPhoto priority />
        </section>

        <section className={styles.offers} aria-label="Cosa trovi all’evento">
          <article className={styles.card}>
            <h2>Pacchi postali non reclamati</h2>
            <p>I pacchi sono venduti al kg. Scegli quelli disponibili e scopri la sorpresa dopo l’acquisto.</p>
            <ol>
              <li>Scegli i pacchi disponibili.</li>
              <li>Portali alla pesatura.</li>
              <li>Acquista in base al peso e apri i pacchi.</li>
            </ol>
          </article>
          <article className={styles.card}>
            <h2>Mystery Box di abbigliamento</h2>
            <p>Scopri al pop-up le scatole a sorpresa di BLACK MYSTERY, in collaborazione con Black Sheep Store.</p>
          </article>
        </section>

        <section id="orari" className={styles.location}>
          <div>
            <h2>Orari e indicazioni</h2>
            <address className={styles.address}><strong>{mesagne.venue}</strong><br />{mesagneAddress}</address>
            <p>{mesagne.availability}</p>
            <MesagneDirections source="hours" className={styles.primary} trackingEnabled={trackingEnabled}>APRI GOOGLE MAPS</MesagneDirections>
          </div>
          <dl className={styles.hours}>
            {mesagne.hours.map(({ days, periods }) => (
              <div key={days}><dt>{days}</dt><dd>{periods.join(" e ")}</dd></div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="mesagne-gallery">
          <h2 id="mesagne-gallery">Dagli eventi precedenti</h2>
          <ul className={styles.photos} tabIndex={0} aria-labelledby="mesagne-gallery">
            {photos.map(([file, alt]) => (
              <li key={file}><Image src={`/customer-finds/${file}.webp`} alt={alt} width={840} height={1120}
                sizes="(max-width: 600px) 57vw, 240px" loading="lazy" /></li>
            ))}
          </ul>
        </section>

        {mesagne.raffle.confirmed && mesagne.raffle.approvedRulesUrl && (
          <section className={styles.card}>
            <h2>Estrazione {mesagne.raffle.prize}</h2>
            <p>Estrazione prevista il {mesagne.raffle.date}.</p>
            <a className={styles.outline} href={mesagne.raffle.approvedRulesUrl}>Leggi il regolamento ufficiale</a>
          </section>
        )}

        <section className={styles.faq} aria-labelledby="mesagne-faq">
          <h2 id="mesagne-faq">Domande frequenti</h2>
          {questions.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}
        </section>

        <div className={styles.mobileBar}>
          <MesagneDirections source="mobile" className={styles.primary} trackingEnabled={trackingEnabled}>PORTAMI ALL’EVENTO</MesagneDirections>
        </div>
      </main>
      <Footer lang="it" />
    </>
  );
}
