import type { Announcement, Bar, CountryCode, IndexQuote, Quote } from "./schema.js";

export type QuotesResult = {
  quotes: Quote[];
  index: IndexQuote | null;
  /**
   * Latest daily bar per stock symbol, and under "index" for the index. Used to
   * grow history. Dated by the session it belongs to, which on a holiday or a
   * weekend is not today.
   */
  lastBars: Record<string, Bar>;
  errors: string[];
};

/** One per exchange. See docs/ADAPTERS.md. */
export interface MarketAdapter {
  country: CountryCode;
  exchange: string;
  timezone: string;
  tradingDays: string;
  /** `known`: tickers saved in earlier runs, so none is dropped for not trading lately. */
  fetchQuotes(known?: string[]): Promise<QuotesResult>;
  /** Optional backfill of daily stock history, oldest first. [] when unavailable. */
  fetchHistory(symbol: string): Promise<Bar[]>;
  fetchAnnouncements(): Promise<Announcement[]>;
}
