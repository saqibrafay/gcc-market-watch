import { describe, expect, it } from "vitest";
import { buildCard } from "./build-card.js";
import { buildReplay } from "./build-replay.js";
import { isSplit, localDate, mergeBars } from "./core/bars.js";
import type { Quote } from "./core/schema.js";
import { cleanName, cleanNameAr, filterSegment, parseScan, type TvRow } from "./sources/tradingview.js";
import { parseHistory } from "./sources/yahoo.js";

describe("filterSegment", () => {
  const row = (ticker: string): TvRow => ({
    tvSymbol: `X:${ticker}`,
    ticker,
    description: ticker,
    close: 1,
    changePct: 0,
  });
  const rows = ["2222", "9510", "NBK", "KFH", "ABOB"].map(row);
  const tickers = (r: TvRow[]) => r.map((x) => x.ticker);

  it("keeps everything when no segment is given", () => {
    expect(filterSegment(rows, {})).toHaveLength(5);
  });
  it("selects by ticker pattern (Nomu is 9xxx)", () => {
    expect(tickers(filterSegment(rows, { pattern: /^9[0-9]{3}$/ }))).toEqual(["9510"]);
  });
  it("selects index constituents", () => {
    expect(tickers(filterSegment(rows, {}, new Set(["X:NBK", "X:KFH"])))).toEqual(["NBK", "KFH"]);
  });
  it("puts a listing no index has added yet on the catch-all market", () => {
    expect(tickers(filterSegment(rows, {}, null, new Set(["X:NBK", "X:KFH"])))).toEqual(["2222", "9510", "ABOB"]);
  });
  it("selects an explicit list and drops excluded tickers", () => {
    expect(tickers(filterSegment(rows, { include: ["ABOB", "NBK"] }))).toEqual(["NBK", "ABOB"]);
    expect(tickers(filterSegment(rows, { exclude: ["ABOB", "2222"] }))).toEqual(["9510", "NBK", "KFH"]);
  });
});

const q = (over: Partial<Quote>): Quote => ({
  symbol: "2222",
  tvSymbol: "TADAWUL:2222",
  name: "Aramco",
  country: "SA",
  exchange: "TADAWUL",
  sector: "Energy",
  price: 27,
  changePct: 1.234,
  currency: "SAR",
  asOf: "2026-11-12T12:00:00.000Z",
  source: "test",
  ...over,
});

const bar = (time: string, close: number) => ({ time, open: close, high: close, low: close, close });

describe("buildReplay", () => {
  const day = (i: number) => new Date(Date.parse("2026-12-24") - i * 86_400_000).toISOString().slice(0, 10);
  const year = (close: (i: number) => number, days = 370) => Array.from({ length: days }, (_, i) => bar(day(i), close(i))).reverse();
  const asOf = "2026-12-24T12:00:00.000Z";

  it("keeps one close a week, scaled so the latest is 1000", () => {
    const r = buildReplay(new Map([["X:A", year((i) => (i < 7 ? 20 : 10))]]), asOf);
    expect(r.weeks).toHaveLength(53);
    expect(r.weeks.at(-1)).toBe("2026-12-26"); // the Saturday that ends this week
    expect(r.companies["X:A"]).toHaveLength(53);
    expect(r.companies["X:A"]!.at(-1)).toBe(1000);
    expect(r.companies["X:A"]![0]).toBe(500);
  });

  it("leaves out newcomers and share splits instead of showing a false move", () => {
    const r = buildReplay(
      new Map([
        ["X:NEW", year(() => 5, 30)],
        ["X:SPLIT", year((i) => (i < 100 ? 10 : 100))],
        ["X:OK", year(() => 5)],
      ]),
      asOf,
    );
    expect(Object.keys(r.companies)).toEqual(["X:OK"]);
    expect(r.skipped).toBe(2);
  });

  it("leaves out a company whose year disagrees with the screener", () => {
    const history = new Map([["X:A", year((i) => (i < 100 ? 10 : 20))]]);
    expect(buildReplay(history, asOf, new Map([["X:A", 1]])).skipped).toBe(1);
    expect(buildReplay(history, asOf, new Map([["X:A", -50]])).skipped).toBe(0);
  });

  it("carries the last price through weeks without a trade", () => {
    const bars = year((i) => 100 - (i % 5)).filter((_, i) => i < 100 || i > 140);
    const s = buildReplay(new Map([["X:A", bars]]), asOf).companies["X:A"]!;
    expect(s.every((v) => v > 0)).toBe(true);
  });
});

describe("buildCard", () => {
  it("draws every company once and escapes names", () => {
    const svg = buildCard("A & B", [{ title: "<x>", change: -1, quotes: [q({ marketCapUsd: 1e12, name: "R&D" }), q({ tvSymbol: "X:2", marketCapUsd: 1e9, changePct: 0 })] }], "2026-12-24T12:00:00.000Z");
    expect(svg).toContain("R&amp;D");
    expect(svg).toContain("&lt;x&gt;");
    expect(svg).not.toMatch(/NaN|undefined|<x>/);
    expect(svg.match(/fill="url\(#u\)"\/>/g)).toHaveLength(2); // one pearl and the key
  });
});

describe("bars", () => {
  it("merges by date, newer wins", () => {
    const out = mergeBars([bar("2026-11-10", 1), bar("2026-11-11", 2)], [bar("2026-11-11", 3), bar("2026-11-12", 4)]);
    expect(out.map((b) => [b.time, b.close])).toEqual([
      ["2026-11-10", 1],
      ["2026-11-11", 3],
      ["2026-11-12", 4],
    ]);
  });

  it("adds a holiday's prices to the session they came from, not to today", () => {
    const prev = [bar("2026-11-11", 4), bar("2026-11-12", 5)];
    expect(mergeBars(prev, [bar("2026-11-12", 5)])).toEqual(prev);
  });

  it("notices a share split, but not an ordinary move", () => {
    const saved = [bar("2026-11-11", 100)];
    expect(isSplit(saved, bar("2026-11-12", 51), 2)).toBe(true);
    expect(isSplit(saved, bar("2026-11-12", 90), -10)).toBe(false);
    expect(isSplit([], bar("2026-11-12", 90), 1)).toBe(false);
  });

  it("dates a bar in the exchange's own time", () => {
    expect(localDate(new Date("2026-11-12T21:30:00Z"), "Asia/Riyadh")).toBe("2026-11-13");
  });
});

describe("tradingview parsing", () => {
  it("maps rows and drops rows without a price", () => {
    const rows = parseScan({
      totalCount: 2,
      data: [
        { s: "KSE:NBK", d: ["NBK", "National Bank of Kuwait K.S.C.", 875, 874, 875, 869, 0.11, 100, 8e9, "Finance", "KWF", "KW"] },
        { s: "KSE:X", d: ["X", "X", null, null, null, null, null, null, null, null, null, null] },
      ],
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ tvSymbol: "KSE:NBK", ticker: "NBK", close: 875, currency: "KWF", sector: "Finance" });
  });

  it("strips legal suffixes from Arabic names", () => {
    expect(cleanNameAr("الامارات دبي الوطني ش.م.ع.")).toBe("الامارات دبي الوطني");
    expect(cleanNameAr("الشركة العالمية القابضة ش م ع")).toBe("الشركة العالمية القابضة");
    expect(cleanNameAr("أدنوك للغاز بي أل سي")).toBe("أدنوك للغاز");
    expect(cleanNameAr("بنك الكويت الوطني")).toBe("بنك الكويت الوطني");
  });

  it("strips legal suffixes from names", () => {
    expect(cleanName("National Bank of Kuwait K.S.C.")).toBe("National Bank of Kuwait");
    expect(cleanName("Trolley General Trading Company K.S.C.C.")).toBe("Trolley General Trading");
    expect(cleanName("DIP Holding PLC")).toBe("DIP Holding");
    expect(cleanName("Emaar Properties PJSC")).toBe("Emaar Properties");
    expect(cleanName("Bank Muscat SAOG")).toBe("Bank Muscat");
    expect(cleanName("Qatar National Bank Q.P.S.C.")).toBe("Qatar National Bank");
    expect(cleanName("Gulf Cables and Electrical Industries Group Co.(K.S.C.P)")).toBe(
      "Gulf Cables and Electrical Industries Group",
    );
    for (const [raw, clean] of [
      ["Tamdeen Investment Co.,", "Tamdeen Investment"],
      ["Mair Group - ", "Mair Group"],
      ["Dubai Insurance CompanyPSC", "Dubai Insurance"],
      ["Widam Food Company Q. S. C", "Widam Food"],
      ["Arab Banking Corporation B S C", "Arab Banking Corporation"],
      ["Osoul Investment Co. (K.S.C.) Closed", "Osoul Investment"],
      ["PALMS SPORTS PrJSC", "Palms Sports"],
      ["BBK", "BBK"],
    ] as const)
      expect(cleanName(raw)).toBe(clean);
    expect(cleanName("Silah Gulf B.S.C.(c)")).toBe("Silah Gulf");
    expect(cleanName("DHOFAR INTERNATIONAL DEVELOPMENT & INVESTMENT.SAOG")).toBe(
      "Dhofar International Development & Investment",
    );
  });
});

describe("yahoo history parser", () => {
  it("drops null bars and dedupes repeated dates", () => {
    const bars = parseHistory("X", {
      chart: {
        error: null,
        result: [
          {
            timestamp: [86400 * 10, 86400 * 11, 86400 * 11 + 60, 86400 * 12],
            meta: { gmtoffset: 0 },
            indicators: {
              quote: [{ open: [1, 2, 3, null], high: [1, 2, 3, 4], low: [1, 2, 3, 4], close: [1, 2, 3, 4] }],
            },
          },
        ],
      },
    });
    expect(bars.map((b) => [b.time, b.close])).toEqual([
      ["1970-01-11", 1],
      ["1970-01-12", 3],
    ]);
  });
});
