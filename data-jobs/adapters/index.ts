import { loadMarkets } from "../core/config.js";
import type { CountryCode } from "../core/schema.js";
import { tradingViewAdapter } from "./tradingview-adapter.js";

/**
 * One adapter per market in config/markets.json, priced from TradingView's
 * screener. Adding a market is a config change: see docs/ADAPTERS.md.
 * Main markets run before parallel ones.
 *
 * Announcements: none yet. Each exchange's disclosure site needs its own
 * investigation (terms, robots.txt, feed or static endpoint) in Phase 3.
 */
const markets = loadMarkets().countries.flatMap((c) =>
  c.exchanges.map((e) => ({ country: c.code as CountryCode, id: e.id, parallel: e.tier === "parallel" })),
);

export const adapters = [...markets.filter((m) => !m.parallel), ...markets.filter((m) => m.parallel)].map((m) =>
  tradingViewAdapter(m.country, m.id),
);
