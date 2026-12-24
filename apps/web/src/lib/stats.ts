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

/** Average change of a group, counting bigger companies for more. Undefined when nobody has the figure. */
export function averageMove(quotes: Quote[], get: (q: Quote) => number | undefined): number | undefined {
  if (quotes.length === 1) return get(quotes[0]!);
  let cap = 0;
  let sum = 0;
  for (const q of quotes) {
    const v = get(q);
    if (v === undefined || !q.marketCapUsd) continue;
    cap += q.marketCapUsd;
    sum += v * q.marketCapUsd;
  }
  return cap ? sum / cap : undefined;
}

/** The `n` companies nearest to one in market value, by ratio, largest first. */
export function closestInSize(q: Quote, among: Quote[], n: number): Quote[] {
  const size = q.marketCapUsd;
  if (!size) return [];
  const far = (x: Quote) => Math.abs(Math.log(x.marketCapUsd! / size));
  return among
    .filter((x) => x.marketCapUsd && x.tvSymbol !== q.tvSymbol)
    .sort((a, b) => far(a) - far(b))
    .slice(0, n)
    .sort((a, b) => b.marketCapUsd! - a.marketCapUsd!);
}
