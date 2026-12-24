import { describe, expect, it } from "vitest";
import type { Quote } from "./data";
import { ALL, moveOf, narrowed, passes, sizeOf } from "./narrow";

const q = (over: Partial<Quote>) => ({ country: "SA", exchange: "NOMU", sector: "Finance", changePct: 1, marketCapUsd: 2e9, ...over }) as Quote;

describe("filters", () => {
  it("let everything through until one is set", () => {
    expect(passes(q({}), ALL)).toBe(true);
    expect(narrowed(ALL)).toBe(false);
    expect(narrowed({ ...ALL, size: "s" })).toBe(true);
  });

  it("take a market or a whole country", () => {
    expect(passes(q({}), { ...ALL, market: "NOMU" })).toBe(true);
    expect(passes(q({}), { ...ALL, market: "SA" })).toBe(true);
    expect(passes(q({}), { ...ALL, market: "TADAWUL" })).toBe(false);
  });

  it("must all agree, except the one left out", () => {
    const n = { ...ALL, sector: "Finance", move: "down" as const };
    expect(passes(q({}), n)).toBe(false);
    expect(passes(q({}), n, "move")).toBe(true);
  });

  it("put each size in one band", () => {
    expect([1e10, 9.99e9, 1e9, 1e8, 9e7].map((c) => sizeOf(q({ marketCapUsd: c })))).toEqual(["xl", "l", "l", "m", "s"]);
    expect(sizeOf(q({ marketCapUsd: undefined }))).toBeNull();
  });

  it("call a move too small to show unchanged", () => {
    expect([0.004, 0.005, -0.004, -0.005].map((c) => moveOf(q({ changePct: c })))).toEqual(["flat", "up", "flat", "down"]);
  });
});
