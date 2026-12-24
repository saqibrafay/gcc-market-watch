import type { Quote } from "./data";

// The company list's filters. They live in the address, so a narrowed list can
// be shared and is still there after opening a company and going back.

export const SIZES = ["xl", "l", "m", "s"] as const;
export const MOVES = ["up", "down", "flat"] as const;
export type Size = (typeof SIZES)[number];
export type Move = (typeof MOVES)[number];

export type Narrow = {
  /** An exchange ("NOMU") or a whole country ("SA"). */
  market: string | null;
  sector: string | null;
  size: Size | null;
  move: Move | null;
};
export const ALL: Narrow = { market: null, sector: null, size: null, move: null };

export const narrowed = (n: Narrow) => Object.values(n).some((v) => v !== null);

/** By market value in US dollars: $10B and up, $1B to $10B, $100M to $1B, and under $100M. */
export function sizeOf(q: Quote): Size | null {
  const cap = q.marketCapUsd;
  if (!cap) return null;
  return cap >= 1e10 ? "xl" : cap >= 1e9 ? "l" : cap >= 1e8 ? "m" : "s";
}

export const moveOf = (q: Quote): Move => (q.changePct >= 0.005 ? "up" : q.changePct <= -0.005 ? "down" : "flat");

const TESTS: { [K in keyof Narrow]: (q: Quote, want: string) => boolean } = {
  market: (q, want) => q.exchange === want || q.country === want,
  sector: (q, want) => q.sector === want,
  size: (q, want) => sizeOf(q) === want,
  move: (q, want) => moveOf(q) === want,
};
const KEYS = Object.keys(TESTS) as (keyof Narrow)[];

/** Does a company pass? `except` leaves one filter out, to count what its other choices would give. */
export const passes = (q: Quote, n: Narrow, except?: keyof Narrow) => KEYS.every((k) => k === except || n[k] === null || TESTS[k](q, n[k]));
