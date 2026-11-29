"use client";

import { useState } from "react";
import type { Lang } from "@/i18n/lang";
import { returnsCopy, returnsFormats } from "./copy";
import styles from "./returns.module.css";

export function ReturnsSelector({ lang }: { lang: Lang }) {
  const copy = returnsCopy[lang];
  const [selected, setSelected] = useState<(typeof returnsFormats)[number]["id"]>("M");
  const [confirmed, setConfirmed] = useState(false);
  const amount = (cents: number) => new Intl.NumberFormat(lang, { style: "currency", currency: "EUR" }).format(cents / 100);
  const format = returnsFormats.find(item => item.id === selected)!;

  return <form className={styles.selector} onSubmit={event => { event.preventDefault(); setConfirmed(true); }}>
    <fieldset>
      <legend>{copy.formats}</legend>
      <div className={styles.formats}>
        {returnsFormats.map(({ id, cents }) => <label key={id} className={styles.format} data-selected={id === selected}>
          <input type="radio" name="returns-format" value={id} checked={id === selected}
            onChange={() => { setSelected(id); setConfirmed(false); }} />
          <span className={styles.choice}><strong>{id}</strong><span>{amount(cents)}</span></span>
          {id === "M" && <small className={styles.recommended}>{copy.recommended}</small>}
        </label>)}
      </div>
    </fieldset>
    <p className={styles.selection}><span>{copy.selected}</span><strong>{selected} · {amount(format.cents)}</strong></p>
    <button className={styles.action} type="submit">{copy.confirm}<span aria-hidden="true">↗</span></button>
    <p className={styles.note} role="status">{confirmed ? copy.done : copy.noOrders}</p>
  </form>;
}
