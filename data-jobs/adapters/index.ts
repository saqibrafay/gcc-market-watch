import { tradingViewAdapter } from "./tradingview-adapter.js";

/**
 * Enabled adapters: every GCC exchange plus Saudi's Nomu parallel market, priced from TradingView's screener.
 *
 * Announcements: none yet. Each exchange's disclosure site needs its own
 * investigation (terms, robots.txt, feed or static endpoint) in Phase 3.
 */
export const adapters = [
  tradingViewAdapter("SA", "TADAWUL"),
  tradingViewAdapter("SA", "NOMU"), // Saudi parallel market
  tradingViewAdapter("AE", "DFM"),
  tradingViewAdapter("AE", "ADX"),
  tradingViewAdapter("QA", "QSE"),
  tradingViewAdapter("KW", "BK"),
  tradingViewAdapter("BH", "BHB"),
  tradingViewAdapter("OM", "MSX"),
];
