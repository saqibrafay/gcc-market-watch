import type { Bar } from "./schema.js";

/** Merge two bar series by date; `next` wins on the same date. Sorted oldest first, max ~2 years. */
export function mergeBars(prev: Bar[], next: Bar[], maxBars = 520): Bar[] {
  const byDate = new Map<string, Bar>();
  for (const b of prev) byDate.set(b.time, b);
  for (const b of next) byDate.set(b.time, b);
  return [...byDate.values()].sort((a, b) => a.time.localeCompare(b.time)).slice(-maxBars);
}

/** Local date ("YYYY-MM-DD") in an exchange's timezone. */
export const localDate = (at: Date, timeZone: string) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(at);

/**
 * Whether saved bars were left behind by a share split: the price just before
 * `latest`, worked out from its % change, is far from the one we saved.
 */
export function isSplit(saved: Bar[], latest: Bar, changePct: number) {
  const before = saved.filter((b) => b.time < latest.time).at(-1);
  if (!before) return false;
  const expected = latest.close / (1 + changePct / 100);
  // A missed day can look the same, and fetching the past again cures that too.
  return Math.abs(Math.log(before.close / expected)) > 0.1;
}
