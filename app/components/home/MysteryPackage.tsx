import Image from "next/image";
import styles from "./home.module.css";

export function MysteryPackage({ open = false }: { open?: boolean }) {
  return <span className={`${styles.package} ${styles.gold} ${open ? styles.open : ''}`} aria-hidden="true">
    <span className={styles.packageBody}>
      <span className={styles.front}>
        <span className={styles.packageSerial}>KM</span>
        <Image src="/logo.svg" alt="" width={120} height={70} className={styles.packageLogo} />
        <span className={styles.question}>?</span>
        <span className={styles.packageTier}>BOX</span>
        <span className={styles.packageRule} /><span className={styles.packageSmall}>THE UNEXPECTED INSIDE.</span>
      </span>
      <span className={styles.side}><span>KILO<br />MYSTERY</span></span>
      <span className={styles.lid}><span>KILOMYSTERY / BOX</span></span>
      <span className={styles.light} />
    </span>
  </span>;
}
