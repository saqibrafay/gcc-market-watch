import type { Bar } from "./schema.js";

/** Merge two bar series by date; `next` wins on the same date. Sorted oldest first, max ~2 years. */
export function mergeBars(prev: Bar[], next: Bar[], maxBars = 520): Bar[] {
  const byDate = new Map<string, Bar>();
  for (const b of prev) byDate.set(b.time, b);
  for (const b of next) byDate.set(b.time, b);
  return [...byDate.values()].sort((a, b) => a.time.localeCompare(b.time)).slice(-maxBars);
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "Sun-Thu" → true for Sunday..Thursday. */
export function isTradingDay(weekday: string, tradingDays: string): boolean {
  const [from, to] = tradingDays.split("-");
  const a = DAYS.indexOf(from ?? "");
  const b = DAYS.indexOf(to ?? "");
  const d = DAYS.indexOf(weekday);
  if (a < 0 || b < 0 || d < 0) return true;
  return a <= b ? d >= a && d <= b : d >= a || d <= b;
}

/** Local date ("YYYY-MM-DD") and weekday ("Sun") in an exchange's timezone. */
export function localDay(now: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, weekday: get("weekday") };
}

/**
 * Adds today's snapshot bar to a series. Skipped on non-trading days and when
 * the snapshot is identical to the last stored bar (holiday, or before the
 * open: the screener still shows the previous session).
 */
export function appendSnapshot(
  prev: Bar[],
  snapshot: Omit<Bar, "time">,
  now: Date,
  timeZone: string,
  tradingDays: string,
): Bar[] {
  const { date, weekday } = localDay(now, timeZone);
  if (!isTradingDay(weekday, tradingDays)) return prev;
  const last = prev.at(-1);
  if (
    last &&
    last.time !== date &&
    last.open === snapshot.open &&
    last.close === snapshot.close &&
    last.high === snapshot.high &&
    last.low === snapshot.low
  ) {
    return prev;
  }
  return mergeBars(prev, [{ time: date, ...snapshot }]);
}
