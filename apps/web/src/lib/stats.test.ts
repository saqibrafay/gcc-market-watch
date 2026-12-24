import { describe, expect, it } from "vitest";
import type { Quote } from "./data";
import { averageMove, closestInSize } from "./stats";

const q = (tvSymbol: string, marketCapUsd?: number, perfYtd?: number) => ({ tvSymbol, marketCapUsd, perfYtd }) as Quote;
const ytd = (x: Quote) => x.perfYtd;

describe("averageMove", () => {
  it("counts bigger companies for more and skips missing figures", () => {
    expect(averageMove([q("A", 300, 10), q("B", 100, -10), q("C", 900)], ytd)).toBe(5);
  });
  it("gives one company its own figure, even without a market value", () => {
    expect(averageMove([q("A", undefined, 3)], ytd)).toBe(3);
    expect(averageMove([q("A", 5), q("B", 5)], ytd)).toBeUndefined();
  });
});

describe("closestInSize", () => {
  const all = [q("A", 1000), q("B", 210), q("C", 100), q("D", 60), q("E", 1), q("F")];
  it("goes by ratio, lists largest first, and leaves the company itself out", () => {
    expect(closestInSize(all[2]!, all, 2).map((x) => x.tvSymbol)).toEqual(["B", "D"]);
    expect(closestInSize(all[5]!, all, 2)).toEqual([]);
  });
});
