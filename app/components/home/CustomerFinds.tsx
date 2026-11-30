"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";
import type { Lang } from "@/i18n/lang";
import { customerFinds } from "./customer-finds-photos";
import styles from "./customer-finds.module.css";

const copy = {
  it: {
    title: "GUARDA COSA HANNO TROVATO I NOSTRI CLIENTI",
    subtitle: "Ritrovamenti reali. Vere sorprese. La prossima potrebbe essere la tua.",
    cta: "Scegli la tua Mystery Box",
    note: "I ritrovamenti mostrati non garantiscono il contenuto delle future box.",
    previous: "Foto precedenti", next: "Foto successive", photo: "Ritrovamento fotografato a un evento KiloMystery",
  },
  en: {
    title: "SEE WHAT OUR CUSTOMERS FOUND",
    subtitle: "Real finds. Real surprises. The next one could be yours.",
    cta: "Choose your Mystery Box",
    note: "These finds do not guarantee what future boxes will contain.",
    previous: "Previous photos", next: "Next photos", photo: "A find photographed at a KiloMystery event",
  },
  es: {
    title: "MIRA LO QUE HAN ENCONTRADO NUESTROS CLIENTES",
    subtitle: "Hallazgos reales. Sorpresas de verdad. La próxima podría ser la tuya.",
    cta: "Elige tu Mystery Box",
    note: "Los hallazgos que se muestran no garantizan el contenido de las próximas cajas.",
    previous: "Fotos anteriores", next: "Fotos siguientes", photo: "Un hallazgo fotografiado en un evento de KiloMystery",
  },
  fr: {
    title: "DÉCOUVRE CE QUE NOS CLIENTS ONT TROUVÉ",
    subtitle: "De vraies trouvailles. De vraies surprises. La prochaine pourrait être la tienne.",
    cta: "Choisis ta Mystery Box",
    note: "Les trouvailles présentées ne garantissent pas le contenu des prochaines box.",
    previous: "Photos précédentes", next: "Photos suivantes", photo: "Une trouvaille photographiée lors d’un événement KiloMystery",
  },
  de: {
    title: "SIEH DIR AN, WAS UNSERE KUNDEN GEFUNDEN HABEN",
    subtitle: "Echte Funde. Echte Überraschungen. Die nächste könnte deine sein.",
    cta: "Wähle deine Mystery Box",
    note: "Die gezeigten Funde sind keine Garantie für den Inhalt künftiger Boxen.",
    previous: "Vorherige Fotos", next: "Nächste Fotos", photo: "Ein Fund, fotografiert bei einem KiloMystery-Event",
  },
} satisfies Record<Lang, Record<string, string>>;

export function CustomerFinds({ lang }: { lang: Lang }) {
  const text = copy[lang];
  const gallery = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  function updateEdges() {
    const rail = gallery.current;
    if (!rail) return;
    setEdges({
      start: rail.scrollLeft < 2,
      end: rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 2,
    });
  }

  function scroll(direction: number) {
    const rail = gallery.current;
    if (!rail) return;
    rail.scrollBy({ left: rail.clientWidth * 0.85 * direction });
  }

  return (
    <section id="ritrovamenti" className={styles.section} aria-labelledby="customer-finds-title">
      <div className={styles.header}>
        <div>
          <h2 id="customer-finds-title">{text.title}</h2>
          <p>{text.subtitle}</p>
        </div>
        <div className={styles.controls}>
          <button type="button" onClick={() => scroll(-1)} aria-controls="customer-finds-photos" aria-label={text.previous} disabled={edges.start}>
            <span aria-hidden="true">←</span>
          </button>
          <button type="button" onClick={() => scroll(1)} aria-controls="customer-finds-photos" aria-label={text.next} disabled={edges.end}>
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
      <ul id="customer-finds-photos" ref={gallery} className={styles.rail} tabIndex={0} aria-labelledby="customer-finds-title" onScroll={updateEdges} onFocus={updateEdges}>
        {customerFinds.map(({ file, width, height }, index) => (
          <li key={file} className={styles.card}>
            <Image src={`/customer-finds/${file}.webp`} width={width} height={height} sizes="(max-width: 640px) 75vw, 340px"
              alt={`${text.photo} ${index + 1}`} loading="lazy" />
          </li>
        ))}
      </ul>
      <div className={styles.footer}>
        <p>{text.note}</p>
        <Link className={styles.cta} href={`/${lang}/products`}>{text.cta} <span aria-hidden="true">↗</span></Link>
      </div>
    </section>
  );
}
