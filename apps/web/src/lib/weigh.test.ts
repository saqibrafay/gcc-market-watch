import { describe, expect, it } from "vitest";
import { en } from "../i18n/en";
import type { Quote } from "./data";
import { panCompanies, parsePan, PRESETS, verdict, weighHref, weightOf } from "./weigh";

const quote = (country: string, exchange: string, symbol: string, name: string, marketCapUsd: number) =>
  ({ country, exchange, symbol, name, marketCapUsd, sector: "Finance" }) as unknown as Quote;

const quotes = [
  quote("SA", "TADAWUL", "2222", "Saudi Aramco", 1700),
  quote("SA", "TADAWUL", "1120", "Al Rajhi Bank", 100),
  quote("QA", "QSE", "QNBK", "QNB Group", 40),
  quote("QA", "QSE", "IQCD", "Industries Qatar", 20),
  quote("KW", "BK", "NBK", "National Bank of Kuwait", 59.5),
];

describe("weighing", () => {
  it("reads companies, countries and countries without one company", () => {
    expect(panCompanies(["TADAWUL:2222"], quotes).map((q) => q.symbol)).toEqual(["2222"]);
    expect(panCompanies(["QA"], quotes)).toHaveLength(2);
    expect(panCompanies(["SA-2222"], quotes).map((q) => q.symbol)).toEqual(["1120"]);
    expect(panCompanies(["NOPE:1"], quotes)).toEqual([]);
  });

  it("counts a company once even if it is added twice", () => {
    expect(weightOf(panCompanies(["QA", "QSE:QNBK"], quotes))).toBe(60);
  });

  it("says which side is heavier, whichever pan it is in", () => {
    const said = "Saudi Aramco weighs 28 times as much as every listed company in Qatar.";
    expect(verdict(["TADAWUL:2222"], ["QA"], quotes, en)).toBe(said);
    expect(verdict(["QA"], ["TADAWUL:2222"], quotes, en)).toBe(said);
    expect(verdict(["QA"], ["KW"], quotes, en)).toMatch(/balance almost exactly/);
    expect(verdict(["QA"], [], quotes, en)).toMatch(/right pan/);
  });

  it("keeps a weighing intact through its link", () => {
    for (const p of PRESETS) {
      const [, , left, right] = weighHref(p.left, p.right).split("/");
      expect(parsePan(left)).toEqual(p.left);
      expect(parsePan(right)).toEqual(p.right);
    }
    expect(parsePan(undefined)).toEqual([]);
  });
});
