import { describe, expect, it } from "vitest";
import { buildHeatmap } from "./build-heatmap.js";
import { appendSnapshot, isTradingDay, mergeBars } from "./core/bars.js";
import type { Quote } from "./core/schema.js";
import { cleanName, parseScan } from "./sources/tradingview.js";
import { parseHistory } from "./sources/yahoo.js";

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

describe("buildHeatmap", () => {
  it("groups by country then sector and sizes equally without market caps", () => {
    const hm = buildHeatmap([q({}), q({ symbol: "1120", name: "Al Rajhi", sector: "Banks" })]);
    expect(hm.sizedBy).toBe("equal");
    const sa = hm.root.children?.[0];
    expect(sa?.name).toBe("SA");
    expect(sa?.children?.map((s) => s.name).sort()).toEqual(["Banks", "Energy"]);
    expect(sa?.children?.[0]?.children?.[0]).toMatchObject({ value: 1, changePct: 1.23 });
  });

  it("sizes by USD market cap when every quote has one", () => {
    const hm = buildHeatmap([q({ marketCapUsd: 100 }), q({ symbol: "x", marketCapUsd: 50 })]);
    expect(hm.sizedBy).toBe("marketCap");
    expect(hm.root.children?.[0]?.children?.[0]?.children?.[0]?.value).toBe(100);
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

  it("knows GCC trading weeks", () => {
    expect(isTradingDay("Sun", "Sun-Thu")).toBe(true);
    expect(isTradingDay("Fri", "Sun-Thu")).toBe(false);
    expect(isTradingDay("Fri", "Mon-Fri")).toBe(true);
    expect(isTradingDay("Sun", "Mon-Fri")).toBe(false);
  });

  // 2026-11-12 is a Thursday, 2026-11-13 a Friday.
  const thuNoon = new Date("2026-11-12T09:00:00Z");
  const friNoon = new Date("2026-11-13T09:00:00Z");
  const snap = { open: 5, high: 5, low: 5, close: 5 };

  it("appends today's bar on a trading day", () => {
    const out = appendSnapshot([bar("2026-11-11", 4)], snap, thuNoon, "Asia/Riyadh", "Sun-Thu");
    expect(out.at(-1)).toMatchObject({ time: "2026-11-12", close: 5 });
  });

  it("skips weekends and stale snapshots", () => {
    const prev = [bar("2026-11-12", 5)];
    expect(appendSnapshot(prev, snap, friNoon, "Asia/Riyadh", "Sun-Thu")).toBe(prev);
    expect(appendSnapshot(prev, snap, friNoon, "Asia/Dubai", "Mon-Fri")).toBe(prev);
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

  it("strips legal suffixes from names", () => {
    expect(cleanName("National Bank of Kuwait K.S.C.")).toBe("National Bank of Kuwait");
    expect(cleanName("Emaar Properties PJSC")).toBe("Emaar Properties");
    expect(cleanName("Bank Muscat SAOG")).toBe("Bank Muscat");
    expect(cleanName("Qatar National Bank Q.P.S.C.")).toBe("Qatar National Bank");
    expect(cleanName("Gulf Cables and Electrical Industries Group Co.(K.S.C.P)")).toBe(
      "Gulf Cables and Electrical Industries Group",
    );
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
