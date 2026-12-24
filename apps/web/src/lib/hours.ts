import { useEffect, useMemo, useState } from "react";
import type { Strings } from "../i18n";
import { useData, type QuotesFile } from "./data";
import { allExchanges, isParallel, type Exchange } from "./markets";

// Scheduled trading sessions, expressed in Riyadh time (UTC+3, no DST anywhere
// in the GCC). There is no holiday calendar: if prices fetched well into a
// session are still from an earlier day, the market is taken to be shut.

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const RIYADH_OFFSET = 3;

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

export type Session = { exchange: Exchange; countryCode: string; open: number; close: number };

/** Every market, parallel ones included (they follow their parent exchange's hours). */
export const sessions: Session[] = allExchanges.map(({ country, exchange }) => {
  const shift = (exchange.utcOffset - RIYADH_OFFSET) * 60;
  return {
    exchange,
    countryCode: country.code,
    open: toMin(exchange.hours.open) - shift,
    close: toMin(exchange.hours.close) - shift,
  };
});

/** The seven main exchanges: what the hours board and the overall status use. */
export const mainSessions = sessions.filter((s) => !isParallel(s.exchange));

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

/** Countries whose markets should have traded by now today but haven't. */
export type Shut = ReadonlySet<string>;
const NOBODY: Shut = new Set();
/** Prices arrive 15 minutes late and thin markets start slowly, so allow this long after the open. */
const GRACE = 60;

const riyadhDate = (d: Date) => new Date(d.getTime() + RIYADH_OFFSET * 3_600_000).toISOString().slice(0, 10);

export function shutToday(now: Date, file: Pick<QuotesFile, "asOf" | "sessions">): Shut {
  const fetched = new Date(file.asOf);
  const today = riyadhDate(now);
  if (!file.sessions || riyadhDate(fetched) !== today) return NOBODY;
  const { day, minutes } = riyadhClock(fetched);
  const shut = new Set<string>();
  for (const s of mainSessions) {
    if (!tradesOn(day, s.exchange.tradingDays) || minutes < s.open + GRACE) continue;
    // A main market that couldn't be fetched says nothing about today.
    if (!file.sessions[s.exchange.id]) continue;
    // One country, one holiday: a small market with no trades isn't a sign by itself.
    const last = sessions.filter((x) => x.countryCode === s.countryCode).map((x) => file.sessions![x.exchange.id] ?? "").sort().at(-1);
    if (last && last < today) shut.add(s.countryCode);
  }
  return shut;
}

export function useShut(now: Date): Shut {
  const file = useData<QuotesFile>("quotes.json");
  return useMemo(() => (file.status === "ok" ? shutToday(now, file.data) : NOBODY), [now, file]);
}

export function isOpen(s: Session, now: Date, shut: Shut = NOBODY) {
  const { day, minutes } = riyadhClock(now);
  return !shut.has(s.countryCode) && tradesOn(day, s.exchange.tradingDays) && minutes >= s.open && minutes < s.close;
}

/** Minutes until this session next opens (0 if open now). */
export function minutesToOpen(s: Session, now: Date, shut: Shut = NOBODY) {
  if (isOpen(s, now, shut)) return 0;
  const { day, minutes } = riyadhClock(now);
  for (let d = 0; d <= 7; d++) {
    if (!tradesOn((day + d) % 7, s.exchange.tradingDays)) continue;
    if (d === 0 && minutes >= s.open) continue;
    return d * 1440 + s.open - minutes;
  }
  return Infinity;
}

/** The start of that day in Riyadh, in milliseconds. */
export const riyadhMidnight = (at: Date) => Date.parse(`${riyadhDate(at)}T00:00:00Z`) - RIYADH_OFFSET * 3_600_000;

/** The session running now, or the next one, as moments in time. */
export function nextSession(s: Session, now: Date, shut: Shut = NOBODY) {
  const midnight = riyadhMidnight(now);
  const { day } = riyadhClock(now);
  let d = 0;
  for (; d <= 7; d++) {
    if (!tradesOn((day + d) % 7, s.exchange.tradingDays)) continue;
    if (d === 0 && (shut.has(s.countryCode) || now.getTime() >= midnight + s.close * 60_000)) continue;
    break;
  }
  const at = (min: number) => new Date(midnight + (d * 1440 + min) * 60_000);
  return { opens: at(s.open), closes: at(s.close) };
}

/** One-line market status, e.g. "3 of 7 markets open" or "Markets closed, Kuwait opens in 1d 17h". */
export function marketStatus(now: Date, t: Strings, list: Session[] = mainSessions, shut: Shut = NOBODY) {
  const open = list.filter((s) => isOpen(s, now, shut)).length;
  if (open > 0) return list.length === 1 ? t.open : t.openOf(open, list.length);
  if (list.length === 1 && shut.has(list[0]!.countryCode)) return t.noTrading;
  const next = [...list].sort((a, b) => minutesToOpen(a, now, shut) - minutesToOpen(b, now, shut))[0]!;
  const wait = t.duration(minutesToOpen(next, now, shut));
  return list.length === 1 ? t.closed(wait) : t.allClosed(t.market(next.exchange), wait);
}

/** Current time, refreshed as each minute begins. */
export function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setTimeout(() => setNow(new Date()), 60_000 - (Date.now() % 60_000) + 20);
    return () => clearTimeout(id);
  }, [now]);
  return now;
}
