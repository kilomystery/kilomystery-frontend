"use client";

export function BoxQuantity({ value, onChange, disabled }: {
  value: number; onChange: (value: number) => void; disabled?: boolean;
}) {
  return <fieldset className="mt-3 flex items-center gap-3" disabled={disabled}>
    <legend className="text-sm">Quantità</legend>
    <button className="btn btn-ghost btn-sm" type="button" aria-label="Diminuisci quantità" disabled={value <= 1} onClick={() => onChange(value - 1)}>−</button>
    <output aria-live="polite">{value}</output>
    <button className="btn btn-ghost btn-sm" type="button" aria-label="Aumenta quantità" disabled={value >= 99} onClick={() => onChange(value + 1)}>+</button>
  </fieldset>;
}
