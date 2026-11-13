import type { MarketAdapter, QuotesResult } from "../core/adapter.js";
import { loadExchange, loadSymbols } from "../core/config.js";
import { IndexQuote, Quote, type Announcement, type Bar, type CountryCode } from "../core/schema.js";
import { cleanName, scanStocks, scanSymbols, type TvRow } from "../sources/tradingview.js";
import { fetchYahooHistory } from "../sources/yahoo.js";

/** How many stocks per exchange, largest by market cap first. */
const DEFAULT_LIMIT = 30;
const GCC = new Set(["SA", "AE", "QA", "KW", "BH", "OM"]);

/**
 * Prices for one exchange from TradingView's screener: the top N stocks by
 * market cap plus the main index, in two requests.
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
  const scaledBar = (row: TvRow): Omit<Bar, "time"> | null => {
    const k = scale(row);
    if (row.open == null || row.high == null || row.low == null) return null;
    return { open: row.open * k, high: row.high * k, low: row.low * k, close: row.close * k, volume: row.volume };
  };

  return {
    country,
    exchange: exchangeId,
    timezone: exchange.timezone,
    tradingDays: exchange.tradingDays,
    fetchAnnouncements: opts.fetchAnnouncements ?? (async () => []),

    async fetchQuotes(): Promise<QuotesResult> {
      const asOf = new Date().toISOString();
      const overrides = new Map(loadSymbols().filter((s) => s.exchange === exchangeId).map((s) => [s.tvSymbol, s]));
      const [rows, indexRows] = await Promise.all([
        scanStocks(
          tvMarket,
          exchange.tvPrefix,
          opts.limit ?? DEFAULT_LIMIT,
          exchange.tickers ? new RegExp(exchange.tickers) : undefined,
        ),
        scanSymbols([exchange.index.tvSymbol]).catch(() => [] as TvRow[]),
      ]);

      const quotes: Quote[] = [];
      const todayBars: QuotesResult["todayBars"] = {};
      const errors: string[] = [];
      for (const row of rows) {
        // A company from another GCC country (e.g. Kuwait Finance House in
        // Bahrain) is shown once, on its home exchange.
        if (row.domicile && row.domicile !== country && GCC.has(row.domicile)) {
          errors.push(`${row.ticker}: skipped, home market is ${row.domicile}`);
          continue;
        }
        const o = overrides.get(row.tvSymbol);
        const parsed = Quote.safeParse({
          symbol: row.ticker,
          tvSymbol: row.tvSymbol,
          name: o?.name ?? cleanName(row.description || row.ticker),
          nameAr: o?.nameAr,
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
          asOf,
          source: "TradingView screener (unofficial)",
        });
        if (!parsed.success) {
          errors.push(`${row.ticker}: ${parsed.error.issues[0]?.path.join(".")} ${parsed.error.issues[0]?.message}`);
          continue;
        }
        quotes.push(parsed.data);
        const bar = scaledBar(row);
        if (bar) todayBars[row.ticker] = bar;
      }

      const ir = indexRows[0];
      const index = ir
        ? IndexQuote.parse({
            country,
            exchange: exchangeId,
            name: exchange.index.name,
            value: ir.close,
            changePct: ir.changePct,
            asOf,
          })
        : null;
      if (ir) {
        const bar = scaledBar({ ...ir, currency: undefined });
        if (bar) todayBars.index = bar;
      } else {
        errors.push(`index ${exchange.index.tvSymbol}: not returned`);
      }

      if (quotes.length === 0) throw new Error(`No stocks returned for ${tvMarket}/${exchange.tvPrefix}`);
      return { quotes, index, todayBars, errors };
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
