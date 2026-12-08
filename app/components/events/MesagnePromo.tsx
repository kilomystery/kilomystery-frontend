import Image from "next/image";
import { mesagne, mesagneAddress, mesagneDay, mesagneTime } from "@/app/config/mesagne";
import { MesagneCountdown, MesagneDirections, MesagneLink } from "./MesagneControls";
import styles from "./mesagne.module.css";

export function MesagneBrands() {
  return (
    <div className={styles.brands}>
      <Image src="/logo.svg" alt="KiloMystery" width={104} height={57} />
      <span aria-hidden="true">×</span>
      <div>
        <strong>{mesagne.partner}</strong>
        <Image src="/events/black-sheep-store.webp" alt={mesagne.venue} width={110} height={40} />
      </div>
    </div>
  );
}

export function MesagneHeroPhoto({ priority = false }: { priority?: boolean }) {
  return (
    <figure className={styles.heroPhoto}>
      <Image src="/customer-finds/find-05.webp" alt="Clienti con i loro ritrovamenti a un precedente evento KiloMystery"
        fill sizes="(max-width: 760px) calc(100vw - 32px), 540px" preload={priority} />
      <figcaption>Da un evento KiloMystery precedente</figcaption>
    </figure>
  );
}

export function MesagnePromo() {
  if (!mesagne.enabled) return null;
  return (
    <section className={styles.home} aria-labelledby="mesagne-home-title" lang="it">
      <div className={styles.hero}>
        <div className={styles.heroCopy}>
          <div className={styles.kicker}>POP-UP · MESAGNE (BR)</div>
          <MesagneBrands />
          <h2 id="mesagne-home-title">MESAGNE, LA CACCIA AL TESORO STA PER INIZIARE!</h2>
          <p>Pacchi postali non reclamati e Mystery Box di abbigliamento. Due brand, un unico grande evento!</p>
          <p className={styles.date}><time dateTime={mesagne.startsAt}>{mesagneDay}, ore {mesagneTime}</time><br />{mesagneAddress}</p>
          <MesagneCountdown />
          <div className={styles.actions}>
            <MesagneLink className={styles.primary}>SCOPRI L’EVENTO <span aria-hidden="true">↗</span></MesagneLink>
            <MesagneDirections source="home" trackingEnabled={process.env.VERCEL_ENV !== "preview"}>COME ARRIVARE</MesagneDirections>
          </div>
        </div>
        <MesagneHeroPhoto />
      </div>
    </section>
  );
}
