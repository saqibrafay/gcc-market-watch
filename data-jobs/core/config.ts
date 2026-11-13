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
  timezone: z.string(),
  tradingDays: z.string(),
  website: z.string().url(),
  hours: z.object({ open: z.string(), close: z.string() }),
  utcOffset: z.number(),
  short: z.string(),
  /** Regex selecting which screener tickers belong to this market (e.g. Nomu is 9xxx). */
  tickers: z.string().optional(),
  index: z.object({
    name: z.string(),
    tvSymbol: z.string(),
    verified: z.boolean(),
  }),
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
  return { currency: c.currency, usdPerUnit: c.usdPerUnit, tvMarket: c.tvMarket, exchange: ex };
}
