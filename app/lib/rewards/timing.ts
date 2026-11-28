export const defaultDurationDays = 30;
export const defaultGoalGrams = 2_000_000;
export const milestoneGrams = [500_000, 1_000_000, 1_500_000, 1_800_000, 1_900_000, 2_000_000];
const dayMs = 86_400_000;
const romeFormatter = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome",
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

export function romeInput(value: Date | string | null) {
  return value ? romeFormatter.format(new Date(value)).replace(" ", "T") : "";
}

export function fromRomeInput(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) throw new RangeError("Inserisci una data e un orario validi.");
  const assumed = Date.parse(value + ":00Z");
  if (!Number.isFinite(assumed) || new Date(assumed).toISOString().slice(0, 16) !== value) throw new RangeError("Data non valida.");
  const offsets = new Set([-dayMs, 0, dayMs].map(delta => {
    const probe = assumed + delta;
    return Date.parse(romeInput(new Date(probe)) + ":00Z") - probe;
  }));
  const matches = [...offsets].map(offset => new Date(assumed - offset)).filter(candidate => romeInput(candidate) === value);
  if (matches.length !== 1) throw new RangeError("Questo orario è inesistente o ambiguo per il cambio d’ora. Scegli un altro orario.");
  return matches[0];
}

export function closeInRome(opens: Date, days: number) {
  const local = romeInput(opens);
  const date = new Date(local + ":00Z");
  date.setUTCDate(date.getUTCDate() + days);
  return fromRomeInput(date.toISOString().slice(0, 16));
}

export function daysBetweenRome(opens: Date | string | null, ends: Date | string | null) {
  return opens && ends ? Math.round((Date.parse(romeInput(ends) + ":00Z") - Date.parse(romeInput(opens) + ":00Z")) / dayMs) : 0;
}

export function campaignPace(grams: number, goal: number, starts: number, ends: number, now: number) {
  const remaining = Math.max(0, goal - grams);
  const daysLeft = Math.max(0, ends - now) / dayMs;
  const elapsed = (now - starts) / dayMs;
  const forecast = elapsed > 0 && daysLeft > 0 && grams > 0 && remaining > 0 ? now + remaining / grams * elapsed * dayMs : null;
  return { daysLeft, gramsPerDay: daysLeft > 0 ? remaining / daysLeft : null,
    forecast: forecast !== null && Number.isFinite(forecast) && forecast < 8.64e15 ? forecast : null };
}
