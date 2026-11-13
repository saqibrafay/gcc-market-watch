import { useEffect, useState } from "react";
import { allExchanges, type Exchange } from "./markets";

// Scheduled trading sessions, expressed in Riyadh time (UTC+3, no DST anywhere
// in the GCC). Public holidays are not modelled.

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const RIYADH_OFFSET = 3;

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

export type Session = { exchange: Exchange; countryCode: string; open: number; close: number };

export const sessions: Session[] = allExchanges.map(({ country, exchange }) => {
  const shift = (exchange.utcOffset - RIYADH_OFFSET) * 60;
  return {
    exchange,
    countryCode: country.code,
    open: toMin(exchange.hours.open) - shift,
    close: toMin(exchange.hours.close) - shift,
  };
});

function tradesOn(day: number, tradingDays: string) {
  const [from, to] = tradingDays.split("-");
  const a = DAYS.indexOf(from ?? "");
  const b = DAYS.indexOf(to ?? "");
  if (a < 0 || b < 0) return true;
  return a <= b ? day >= a && day <= b : day >= a || day <= b;
}

/** Day of week (0 = Sunday) and minutes since midnight in Riyadh. */
export function riyadhClock(now: Date) {
  const t = new Date(now.getTime() + RIYADH_OFFSET * 3_600_000);
  return { day: t.getUTCDay(), minutes: t.getUTCHours() * 60 + t.getUTCMinutes() };
}

export function isOpen(s: Session, now: Date) {
  const { day, minutes } = riyadhClock(now);
  return tradesOn(day, s.exchange.tradingDays) && minutes >= s.open && minutes < s.close;
}

/** Minutes until this session next opens (0 if open now). */
export function minutesToOpen(s: Session, now: Date) {
  if (isOpen(s, now)) return 0;
  const { day, minutes } = riyadhClock(now);
  for (let d = 0; d <= 7; d++) {
    if (!tradesOn((day + d) % 7, s.exchange.tradingDays)) continue;
    if (d === 0 && minutes >= s.open) continue;
    return d * 1440 + s.open - minutes;
  }
  return Infinity;
}

export function fmtDuration(mins: number) {
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export const fmtClock = (mins: number) =>
  `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;

/** One-line market status, e.g. "3 of 7 markets open" or "Markets closed, Kuwait opens in 1d 17h". */
export function marketStatus(now: Date, only?: Session[]) {
  const list = only ?? sessions;
  const open = list.filter((s) => isOpen(s, now));
  if (open.length > 0) {
    const text =
      list.length === 1 ? "Market open" : `${open.length} of ${list.length} markets open`;
    return { open: true, text };
  }
  const next = [...list].sort((a, b) => minutesToOpen(a, now) - minutesToOpen(b, now))[0]!;
  const wait = fmtDuration(minutesToOpen(next, now));
  const text =
    list.length === 1 ? `Market closed, opens in ${wait}` : `Markets closed, ${next.exchange.short} opens in ${wait}`;
  return { open: false, text };
}

/** Current time, refreshed every 30 seconds. */
export function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}
