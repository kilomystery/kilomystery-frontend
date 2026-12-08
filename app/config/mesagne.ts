export const MESAGNE_PATH = "/eventi/mesagne";

export const mesagne = {
  enabled: process.env.NEXT_PUBLIC_MESAGNE_EVENT_ENABLED !== "false",
  title: "KILOMYSTERY X BLACK MYSTERY – MESAGNE",
  partner: "BLACK MYSTERY",
  venue: "Black Sheep Store",
  startsAt: "2026-12-12T10:30:00+01:00",
  timeZone: "Europe/Rome",
  street: "Via Tito Speri 4",
  city: "Mesagne",
  province: "BR",
  availability: "Fino a esaurimento scorte",
  hours: [
    { days: "Sabato e domenica", periods: ["10:30–13:30", "17:00–21:00"] },
    { days: "Lunedì e venerdì", periods: ["17:00–21:00"] },
  ],
  raffle: {
    confirmed: false,
    prize: "iPhone 18 Pro",
    date: "23 dicembre",
    approvedRulesUrl: null as string | null,
  },
};

export const mesagneAddress = `${mesagne.street}, ${mesagne.city} (${mesagne.province})`;
export const mesagneDay = new Intl.DateTimeFormat("it-IT", {
  weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: mesagne.timeZone,
}).format(new Date(mesagne.startsAt));
export const mesagneShortDay = new Intl.DateTimeFormat("it-IT", {
  day: "numeric", month: "long", timeZone: mesagne.timeZone,
}).format(new Date(mesagne.startsAt));
export const mesagneTime = new Intl.DateTimeFormat("it-IT", {
  hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: mesagne.timeZone,
}).format(new Date(mesagne.startsAt));

export const mesagneDirections = "https://www.google.com/maps/dir/?" + new URLSearchParams({
  api: "1", destination: mesagneAddress + ", Italia",
});

export function mesagneCampaign(search: Iterable<[string, string]>) {
  const relevant = new URLSearchParams();
  for (const [key, value] of search) {
    if (key.startsWith("utm_") || key === "fbclid") relevant.append(key, value);
  }
  return relevant;
}

export function mesagneRemaining(now: number) {
  const seconds = Math.max(0, Math.ceil((Date.parse(mesagne.startsAt) - now) / 1000));
  return {
    active: seconds === 0,
    days: Math.floor(seconds / 86400),
    hours: Math.floor(seconds / 3600) % 24,
    minutes: Math.floor(seconds / 60) % 60,
    seconds: seconds % 60,
  };
}
