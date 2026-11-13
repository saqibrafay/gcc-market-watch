import marketsFile from "../../../../config/markets.json";

export type Country = (typeof marketsFile.countries)[number];
export type Exchange = Country["exchanges"][number];

export const countries: Country[] = marketsFile.countries;

export const countryByCode = (code: string) => countries.find((c) => c.code === code);

export const allExchanges = countries.flatMap((c) => c.exchanges.map((e) => ({ country: c, exchange: e })));

/**
 * Whole-market TradingView widgets that render real GCC data (tested
 * 2026-11-13, see docs/FEASIBILITY.md). Other countries fall back to US data.
 */
export const marketWidgets: Record<string, { title: string; widget: string; config: Record<string, unknown> }> = {
  KW: {
    title: "Every Boursa Kuwait stock",
    widget: "stock-heatmap",
    config: { dataSource: "AllKW", grouping: "sector", blockSize: "market_cap_basic", blockColor: "change", hasTopBar: true },
  },
  AE: {
    title: "Every UAE stock, DFM and ADX",
    widget: "screener",
    config: { market: "uae", defaultScreen: "general", defaultColumn: "overview", showToolbar: true },
  },
};

export const usdPerUnit = (countryCode: string) => countryByCode(countryCode)?.usdPerUnit ?? 0;
