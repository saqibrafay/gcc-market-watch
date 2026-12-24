import type { Bar, Replay } from "./core/schema.js";

const WEEKS = 53;
/** A weekly close this many times the last one is a share split or a bad record, not a move. */
const BREAK = 2.5;
/** Skip a company when its year differs from the screener's own one-year figure by more than this: some past prices ignore splits and new shares. */
const TRUST = 0.15;
/** Skip companies that only appear for the last few weeks: they can't show a year. */
const MIN_SHARE = 0.9;

const DAY = 86_400_000;
/** Weeks since 1970, starting on Sunday like the Gulf's trading week. */
const weekOf = (date: string) => Math.floor((Date.parse(date) / DAY + 4) / 7);
const lastDayOf = (week: number) => new Date((week * 7 - 4 + 6) * DAY).toISOString().slice(0, 10);

/**
 * One close per company per week for the last year, for the site's replay page.
 * Prices are scaled so that each company's latest close is 1000: with today's
 * market value, that gives its value in any week (assuming the same number of
 * shares), in far fewer bytes than prices would take.
 */
export function buildReplay(history: Map<string, Bar[]>, asOf: string, perfYear: Map<string, number> = new Map()): Replay {
  const lastWeek = weekOf(asOf.slice(0, 10));
  const weeks = Array.from({ length: WEEKS }, (_, i) => lastWeek - WEEKS + 1 + i);
  const companies: Replay["companies"] = {};
  const yearAgo = new Date(Date.parse(asOf) - 365 * DAY).toISOString().slice(0, 10);
  let skipped = 0;
  for (const [id, bars] of history) {
    const closes = new Map<number, number>();
    for (const b of bars) closes.set(weekOf(b.time), b.close);
    const base = bars.at(-1)?.close;
    const first = weeks.findIndex((w) => closes.has(w));
    if (!base || first < 0 || first > WEEKS * (1 - MIN_SHARE)) {
      skipped++;
      continue;
    }
    // Weeks without a trade keep the last price; the start borrows the first one.
    let last = closes.get(weeks[first]!)!;
    let broken = false;
    const series = weeks.map((w) => {
      const c = closes.get(w) ?? last;
      if (c / last > BREAK || last / c > BREAK) broken = true;
      last = c;
      return Math.round((c / base) * 1e5) / 100;
    });
    const said = perfYear.get(id);
    const start = (bars.filter((b) => b.time <= yearAgo).at(-1) ?? bars[0]!).close;
    if (said != null && Math.abs(Math.log(base / start / (1 + said / 100))) > TRUST) broken = true;
    if (broken) skipped++;
    else companies[id] = series;
  }
  return { asOf, weeks: weeks.map(lastDayOf), companies, skipped };
}
