import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { SymbolConfig, type CountryCode } from "./schema.js";

const configDir = fileURLToPath(new URL("../../config/", import.meta.url));

const ExchangeConfig = z.object({
  id: z.string(),
  name: z.string(),
  tvPrefix: z.string(),
  yahooSuffix: z.string().nullable(),
  /** False when the screener's Arabic names are wrong for this exchange. Bahrain's are shifted by a row. */
  arabicNames: z.boolean().optional(),
  timezone: z.string(),
  tradingDays: z.string(),
  website: z.string().url(),
  hours: z.object({ open: z.string(), close: z.string() }),
  utcOffset: z.number(),
  short: z.string(),
  /** Regex selecting which screener tickers belong to this market (e.g. Nomu is 9xxx). */
  tickers: z.string().optional(),
  /** Select the constituents of this index, e.g. "KSE:BKM" for Kuwait's Main Market. */
  indexMembers: z.string().optional(),
  /** Everyone on the exchange except this index's constituents, so a new listing shows up before any index adds it. */
  notIndexMembers: z.string().optional(),
  /** Explicit tickers, for markets the screener cannot tell apart. Keep `tickerListSource` beside it. */
  tickerList: z.array(z.string()).optional(),
  tickerListSource: z.string().optional(),
  /** Tickers that are on the exchange but not on this market (e.g. MSX Under Monitoring, funds). */
  excludeTickers: z.array(z.string()).optional(),
  /** "parallel" markets share a parent exchange's hours and are left out of the hours board. */
  tier: z.enum(["main", "parallel"]).optional(),
  /** Null when the market has no index of its own. */
  index: z
    .object({
      name: z.string(),
      tvSymbol: z.string(),
      verified: z.boolean(),
    })
    .nullable(),
});
const MarketsFile = z.object({
  countries: z.array(
    z.object({
      code: z.string(),
      name: z.string(),
      nameAr: z.string(),
      currency: z.string(),
      usdPerUnit: z.number().positive(),
      tvMarket: z.string(),
      exchanges: z.array(ExchangeConfig),
    }),
  ),
});
export type ExchangeConfig = z.infer<typeof ExchangeConfig>;

function readJson(file: string): unknown {
  return JSON.parse(readFileSync(configDir + file, "utf8"));
}

export function loadMarkets() {
  return MarketsFile.parse(readJson("markets.json"));
}

export function loadSymbols(): SymbolConfig[] {
  return z.object({ symbols: z.array(SymbolConfig) }).parse(readJson("symbols.json")).symbols;
}

export function loadExchange(country: CountryCode, exchangeId: string) {
  const c = loadMarkets().countries.find((x) => x.code === country);
  const ex = c?.exchanges.find((x) => x.id === exchangeId);
  if (!c || !ex) throw new Error(`Exchange ${country}/${exchangeId} missing from markets.json`);
  // Tickers claimed by a sibling market's explicit list (same screener prefix)
  // do not belong to this one: DFM's main market excludes its Second Market.
  const exclude = c.exchanges
    .filter((x) => x.id !== ex.id && x.tvPrefix === ex.tvPrefix)
    .flatMap((x) => x.tickerList ?? [])
    .concat(ex.excludeTickers ?? []);
  return { currency: c.currency, usdPerUnit: c.usdPerUnit, tvMarket: c.tvMarket, exchange: ex, exclude };
}
