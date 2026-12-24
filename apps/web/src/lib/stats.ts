import type { Quote } from "./data";
import { usdPerUnit } from "./markets";

export const valueTradedUsd = (q: Quote) => (q.volume ?? 0) * q.price * usdPerUnit(q.country);

/** How many rose, fell and stayed put, for any way of reading the change. */
export function breadth(quotes: Quote[], get: (q: Quote) => number | undefined = (q) => q.changePct) {
  let rose = 0;
  let fell = 0;
  for (const q of quotes) {
    const v = get(q) ?? 0;
    if (v >= 0.005) rose++;
    else if (v <= -0.005) fell++;
  }
  return { total: quotes.length, rose, fell, flat: quotes.length - rose - fell };
}

export type SectorStat = { sector: string; count: number; capUsd: number; changePct: number };

/** Market-cap-weighted change per sector, best first. */
export function sectorPerformance(quotes: Quote[]): SectorStat[] {
  const m = new Map<string, { count: number; cap: number; weighted: number }>();
  for (const q of quotes) {
    const cap = q.marketCapUsd ?? 0;
    const s = m.get(q.sector) ?? { count: 0, cap: 0, weighted: 0 };
    s.count++;
    s.cap += cap;
    s.weighted += cap * q.changePct;
    m.set(q.sector, s);
  }
  return [...m]
    .filter(([, s]) => s.cap > 0)
    .map(([sector, s]) => ({ sector, count: s.count, capUsd: s.cap, changePct: s.weighted / s.cap }))
    .sort((a, b) => b.changePct - a.changePct);
}

export const totalCapUsd = (quotes: Quote[]) => quotes.reduce((sum, q) => sum + (q.marketCapUsd ?? 0), 0);
export const totalTradedUsd = (quotes: Quote[]) => quotes.reduce((sum, q) => sum + valueTradedUsd(q), 0);
