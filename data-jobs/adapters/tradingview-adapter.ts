import type { MarketAdapter, QuotesResult } from "../core/adapter.js";
import { loadExchange, loadMarkets, loadSymbols } from "../core/config.js";
import { IndexQuote, Quote, type Announcement, type Bar, type CountryCode } from "../core/schema.js";
import { localDate } from "../core/bars.js";
import { cleanName, logosByMarket, scanArabic, scanStocks, scanSymbols, type TvRow } from "../sources/tradingview.js";
import { fetchYahooHistory } from "../sources/yahoo.js";

/** Upper bound per market. The largest GCC market lists under 300 stocks, so this means all of them. */
const DEFAULT_LIMIT = 1000; // effectively "every listed stock"
const GCC = new Map(loadMarkets().countries.map((c) => [c.code, c.tvMarket]));

/**
 * Prices for one exchange from TradingView's screener: the top N stocks by
 * market cap plus the main index, and their Arabic names, in three requests.
 *
 * Optional overrides come from config/symbols.json (shorter English name,
 * Arabic name, sector). Boursa Kuwait quirk: prices are quoted in fils
 * (KWF, 1/1000 KWD) while market caps are in KWD.
 */
export function tradingViewAdapter(
  country: CountryCode,
  exchangeId: string,
  opts: { limit?: number; fetchAnnouncements?: () => Promise<Announcement[]> } = {},
): MarketAdapter {
  const cfg = loadExchange(country, exchangeId);
  const { exchange, currency, usdPerUnit, tvMarket } = cfg;
  const scale = (row: TvRow) => (row.currency === "KWF" ? 1 / 1000 : 1);
  const scaledBar = (row: TvRow, k = scale(row)): Bar | null => {
    if (row.open == null || row.high == null || row.low == null || row.barStart == null) return null;
    const time = localDate(new Date(row.barStart * 1000), exchange.timezone);
    return { time, open: row.open * k, high: row.high * k, low: row.low * k, close: row.close * k, volume: row.volume };
  };

  return {
    country,
    exchange: exchangeId,
    timezone: exchange.timezone,
    tradingDays: exchange.tradingDays,
    fetchAnnouncements: opts.fetchAnnouncements ?? (async () => []),

    async fetchQuotes(known = []): Promise<QuotesResult> {
      const asOf = new Date().toISOString();
      const indexSymbol = exchange.index?.tvSymbol; // some parallel markets have no index
      const overrides = new Map(loadSymbols().filter((s) => s.exchange === exchangeId).map((s) => [s.tvSymbol, s]));
      const [rows, indexRows, arabic, logos] = await Promise.all([
        scanStocks(tvMarket, exchange.tvPrefix, opts.limit ?? DEFAULT_LIMIT, {
          pattern: exchange.tickers ? new RegExp(exchange.tickers) : undefined,
          indexMembers: exchange.indexMembers,
          notIndexMembers: exchange.notIndexMembers,
          include: exchange.tickerList,
          exclude: cfg.exclude,
        }, [...new Set([...known.map((k) => `${exchange.tvPrefix}:${k}`), ...overrides.keys()])]),
        indexSymbol ? scanSymbols([indexSymbol]).catch(() => [] as TvRow[]) : ([] as TvRow[]),
        // Nice to have: a market without Arabic names still publishes.
        exchange.arabicNames === false ? new Map<string, string>() : scanArabic(tvMarket, exchange.tvPrefix).catch(() => null),
        logosByMarket([...GCC.values()]).catch(() => null),
      ]);

      const quotes: Quote[] = [];
      const lastBars: QuotesResult["lastBars"] = {};
      const errors: string[] = arabic ? [] : ["Arabic names: not returned"];
      for (const row of rows) {
        // A company from another Gulf country (Kuwait Finance House in Bahrain,
        // say) is shown once, on its home exchange, if it is listed there.
        const home = row.domicile && row.domicile !== country && GCC.get(row.domicile);
        if (home && !(row.logoId && logos && !logos.get(home)!.has(row.logoId))) {
          errors.push(`${row.ticker}: skipped, home market is ${row.domicile}`);
          continue;
        }
        const o = overrides.get(row.tvSymbol);
        const parsed = Quote.safeParse({
          symbol: row.ticker,
          tvSymbol: row.tvSymbol,
          name: o?.name ?? cleanName(row.description || row.ticker),
          nameAr: o?.nameAr ?? arabic?.get(row.tvSymbol),
          country,
          exchange: exchangeId,
          sector: row.sector ?? o?.sector ?? "Other",
          price: row.close * scale(row),
          changePct: row.changePct,
          volume: row.volume,
          marketCap: row.marketCap,
          marketCapUsd: row.marketCap ? row.marketCap * usdPerUnit : undefined,
          currency,
          logoId: row.logoId,
          perfWeek: row.perfWeek,
          perfMonth: row.perfMonth,
          perfYtd: row.perfYtd,
          perfYear: row.perfYear,
          listedOn: row.listed == null ? undefined : new Date(row.listed * 1000).toISOString().slice(0, 10),
          asOf,
          source: "TradingView screener (unofficial)",
        });
        if (!parsed.success) {
          errors.push(`${row.ticker}: ${parsed.error.issues[0]?.path.join(".")} ${parsed.error.issues[0]?.message}`);
          continue;
        }
        quotes.push(parsed.data);
        const bar = scaledBar(row);
        if (bar) lastBars[row.ticker] = bar;
      }

      // The screener's change belongs to the last day a stock traded. If the market
      // has traded since, its change today is nothing.
      const session = Object.values(lastBars).map((b) => b.time).sort().at(-1);
      for (const q of quotes) if (session && lastBars[q.symbol] && lastBars[q.symbol]!.time < session) q.changePct = 0;

      const ir = indexRows[0];
      const index = ir
        ? IndexQuote.parse({
            country,
            exchange: exchangeId,
            name: exchange.index?.name ?? exchange.short,
            value: ir.close,
            changePct: ir.changePct,
            asOf,
          })
        : null;
      if (ir) {
        const bar = scaledBar(ir, 1);
        if (bar) lastBars.index = bar;
      } else if (indexSymbol) {
        errors.push(`index ${indexSymbol}: not returned`);
      }

      if (quotes.length === 0) throw new Error(`No stocks returned for ${tvMarket}/${exchange.tvPrefix}`);
      if (Object.keys(lastBars).length === 0) errors.push("no dated bars returned, so history did not grow");
      return { quotes, index, lastBars, errors };
    },

    async fetchHistory(symbol) {
      if (!exchange.yahooSuffix) return [];
      const bars = await fetchYahooHistory(symbol + exchange.yahooSuffix);
      if (country !== "KW") return bars;
      // Yahoo also quotes Kuwaiti stocks in fils.
      return bars.map((b) => ({ ...b, open: b.open / 1000, high: b.high / 1000, low: b.low / 1000, close: b.close / 1000 }));
    },
  };
}
