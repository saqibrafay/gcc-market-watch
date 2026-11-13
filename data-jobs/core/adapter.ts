import type { Announcement, Bar, CountryCode, IndexQuote, Quote } from "./schema.js";

export type QuotesResult = {
  quotes: Quote[];
  index: IndexQuote | null;
  /** Today's OHLC per stock symbol, and under "index" for the index. Used to grow history. */
  todayBars: Record<string, Omit<Bar, "time">>;
  errors: string[];
};

/** One per exchange. See docs/ADAPTERS.md. */
export interface MarketAdapter {
  country: CountryCode;
  exchange: string;
  timezone: string;
  tradingDays: string;
  fetchQuotes(): Promise<QuotesResult>;
  /** Optional backfill of daily stock history, oldest first. [] when unavailable. */
  fetchHistory(symbol: string): Promise<Bar[]>;
  fetchAnnouncements(): Promise<Announcement[]>;
}
