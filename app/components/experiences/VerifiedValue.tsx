import type { Lang } from "@/i18n/lang";
import { money } from "./copy";

type ApprovedValue = { observedNewRetailCents:number; samples:number; evidenceLabel:string };

export function VerifiedValue({lang,evidence}:{lang:Lang;evidence?:ApprovedValue}) {
  if(!evidence || evidence.samples<1 || evidence.observedNewRetailCents<1 || !evidence.evidenceLabel.trim()) return null;
  const label = {it:"Valore medio di riferimento dei prodotti nuovi",en:"Average reference value for items when new",
    es:"Valor medio de referencia de los productos nuevos",fr:"Valeur moyenne de référence des produits neufs",
    de:"Durchschnittlicher Referenzwert der Neuware"}[lang];
  return <dl><dt>{label}</dt><dd>{money(lang,evidence.observedNewRetailCents)}</dd><dd>{evidence.evidenceLabel}</dd></dl>;
}
