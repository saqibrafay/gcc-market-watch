import marketsFile from "../../../../config/markets.json";

// Shape of config/markets.json. The data job validates the same file with zod
// (data-jobs/core/config.ts); keep the two in step.
export type Exchange = {
  id: string;
  name: string;
  short: string;
  tvPrefix: string;
  yahooSuffix: string | null;
  timezone: string;
  tradingDays: string;
  website: string;
  hours: { open: string; close: string };
  utcOffset: number;
  /** "parallel" for second-tier markets; absent on main markets. */
  tier?: "main" | "parallel";
  /** Null when the market has no index of its own. */
  index: { name: string; tvSymbol: string; verified: boolean } | null;
};
export type Country = {
  code: string;
  name: string;
  nameAr: string;
  currency: string;
  usdPerUnit: number;
  tvMarket: string;
  exchanges: Exchange[];
};

export const countries = marketsFile.countries as unknown as Country[];

export const countryByCode = (code: string) => countries.find((c) => c.code === code);

export const allExchanges = countries.flatMap((c) => c.exchanges.map((e) => ({ country: c, exchange: e })));

/** Second-tier markets (Nomu, Kuwait Main, MSX Parallel…). They share their parent exchange's hours. */
export const isParallel = (e: Exchange) => e.tier === "parallel";
export const mainExchangeIds = new Set(allExchanges.filter((x) => !isParallel(x.exchange)).map((x) => x.exchange.id));
/** Markets that have an index of their own; some parallel markets do not. */
export const indexedExchanges = allExchanges.filter((x) => x.exchange.index !== null);

/**
 * Whole-market TradingView widgets that render real GCC data (tested
 * 2026-11-13, see docs/FEASIBILITY.md). Other countries fall back to US data.
 */
/* Titles are `liveFrom` in the language files. */
export const marketWidgets: Record<string, { widget: string; config: Record<string, unknown> }> = {
  KW: {
    widget: "stock-heatmap",
    config: { dataSource: "AllKW", grouping: "sector", blockSize: "market_cap_basic", blockColor: "change", hasTopBar: true },
  },
  AE: {
    widget: "screener",
    config: { market: "uae", defaultScreen: "general", defaultColumn: "overview", showToolbar: true },
  },
};

export const usdPerUnit = (countryCode: string) => countryByCode(countryCode)?.usdPerUnit ?? 0;
