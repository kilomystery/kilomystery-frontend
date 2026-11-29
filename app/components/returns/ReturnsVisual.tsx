import Image from "next/image";
import type { Lang } from "@/i18n/lang";
import { returnsCopy } from "./copy";
import styles from "./returns.module.css";

export function ReturnsVisual({ lang, priority = false }: { lang: Lang; priority?: boolean }) {
  return <figure className={styles.visual}>
    <Image src="/amazon-returns/open-box.webp" alt="" width={1200} height={800}
      sizes="(max-width: 820px) 92vw, 620px" preload={priority} />
    <figcaption>{returnsCopy[lang].imageNote}</figcaption>
  </figure>;
}
