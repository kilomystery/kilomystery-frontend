export const number = (value: number, digits = 2) => new Intl.NumberFormat("it-IT", { maximumFractionDigits: digits, useGrouping: "always" }).format(value);
export const kg = (grams: number) => number(grams / 1000, 3);
export const edition = (value: number) => "#" + String(value).padStart(3, "0");
export const day = (value: string | Date) => new Intl.DateTimeFormat("it-IT", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Rome" }).format(new Date(value));
export const euro = (cents: number) => new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(cents / 100);
export const states = { draft:"Bozza", scheduled:"Programmata", active:"Attiva", goal_reached:"Obiettivo raggiunto", verification:"In verifica", closed:"Chiusa", awarded:"Premio assegnato", archived:"Archiviata" };
export const ticketStates: Record<string,string> = { provisional:"Provvisorio", valid:"Valido", revoked:"Revocato", winning:"Vincente" };
