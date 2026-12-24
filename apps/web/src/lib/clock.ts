// The visitor's own time. The browser knows its time zone, so nothing is asked,
// looked up or sent. Every time is a real instant written out by Intl, which
// keeps summer time right in the places that have it (the Gulf has none).

export const RIYADH = "Asia/Riyadh";

/** The browser's time zone, "Asia/Kolkata". */
export const ownZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || RIYADH;

// Names some browsers still give for cities that are written differently now.
const RENAMED: Record<string, string> = { Calcutta: "Kolkata", Katmandu: "Kathmandu", Saigon: "Ho Chi Minh City", Rangoon: "Yangon", Kiev: "Kyiv", Godthab: "Nuuk" };

/** The city a time zone is named after, or null for ones like "Etc/UTC". */
export function cityOf(zone: string): string | null {
  if (!zone.includes("/") || zone.startsWith("Etc/")) return null;
  const city = zone.split("/").at(-1)!.replaceAll("_", " ");
  return RENAMED[city] ?? city;
}

/** Whether this browser's country writes 5:30 pm rather than 17:30. */
const prefers12 = () => typeof navigator !== "undefined" && Boolean(new Intl.DateTimeFormat(navigator.language, { hour: "numeric" }).resolvedOptions().hour12);

type Style = { zone: string; locale: string; hour12?: boolean };

export function fmtTime(at: Date, { zone, locale, hour12 = prefers12() }: Style) {
  return new Intl.DateTimeFormat(locale, { hour: hour12 ? "numeric" : "2-digit", minute: "2-digit", timeZone: zone, ...(hour12 ? { hour12 } : { hourCycle: "h23" }) }).format(at);
}

/** For an axis: "2 pm" or "14:00". */
export function fmtHour(at: Date, { zone, locale, hour12 = prefers12() }: Style) {
  return hour12 ? new Intl.DateTimeFormat(locale, { hour: "numeric", hour12, timeZone: zone }).format(at) : fmtTime(at, { zone, locale, hour12 });
}

export const fmtDay = (at: Date, { zone, locale }: Style) => new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: zone }).format(at);

/** Date, hour and minute on a clock in that zone. */
export function readClock(at: Date, zone: string) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: zone }).formatToParts(at).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), minute: Number(p.minute) };
}

/** Do two zones' clocks read the same at that moment? */
export function sameClock(at: Date, a: string, b: string) {
  const [x, y] = [readClock(at, a), readClock(at, b)];
  return x.date === y.date && x.hour === y.hour && x.minute === y.minute;
}
