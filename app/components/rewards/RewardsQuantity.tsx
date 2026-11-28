"use client";

import styles from "./campaign.module.css";

export function RewardsQuantity({ value, onChange, disabled }: { value: number; onChange: (value: number) => void; disabled?: boolean }) {
  return <fieldset className={styles.quantity} disabled={disabled}>
    <legend>Quantità</legend>
    <button type="button" aria-label="Diminuisci quantità" disabled={value <= 1} onClick={() => onChange(value - 1)}>−</button>
    <output aria-live="polite">{value}</output>
    <button type="button" aria-label="Aumenta quantità" disabled={value >= 99} onClick={() => onChange(value + 1)}>+</button>
  </fieldset>;
}
