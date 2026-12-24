import type { Quote } from "./data";

export type Period = "d" | "w" | "m" | "ytd";

/** `full`: the % move that makes a pearl fully white or black. `domain`: where the "By move" axis ends. */
export const PERIODS: Record<Period, { full: number; domain: number; get: (q: Quote) => number | undefined }> = {
  d: { full: 3, domain: 5, get: (q) => q.changePct },
  w: { full: 6, domain: 10, get: (q) => q.perfWeek },
  m: { full: 12, domain: 20, get: (q) => q.perfMonth },
  ytd: { full: 30, domain: 50, get: (q) => q.perfYtd },
};

/** Mesh sizes, smallest hole first. A company stays if its market cap (USD) is at least this. */
export const SIEVES = [0, 1e8, 5e8, 1e9, 5e9, 2e10, 1e11] as const;
