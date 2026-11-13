// TradingView's screener endpoint (the one the `tvscreener` Python library
// wraps). Undocumented and unofficial: it can change or block us at any time,
// and its use is subject to TradingView's terms. See docs/FEASIBILITY.md.
// Data is delayed ~15 minutes ("delayed_streaming_900").
import { fetchJson } from "../core/http.js";

const BASE = "https://scanner.tradingview.com";
const COLUMNS = [
  "name",
  "description",
  "close",
  "open",
  "high",
  "low",
  "change",
  "volume",
  "market_cap_basic",
  "sector",
  "currency",
  "country_code_fund",
  "logoid",
  "Perf.W",
  "Perf.1M",
  "Perf.YTD",
] as const;

export type TvRow = {
  tvSymbol: string;
  ticker: string;
  description: string;
  close: number;
  open?: number;
  high?: number;
  low?: number;
  changePct: number;
  volume?: number;
  marketCap?: number;
  sector?: string;
  currency?: string;
  /** ISO country code of the company's home, e.g. "KW" for a Kuwaiti bank listed in Bahrain. */
  domicile?: string;
  /** TradingView logo id, e.g. "saudi-arabian-oil". */
  logoId?: string;
  perfWeek?: number;
  perfMonth?: number;
  perfYtd?: number;
};

type ScanResponse = { totalCount: number; data: { s: string; d: (string | number | null)[] }[] | null };

/**
 * Largest `limit` common stocks of one exchange in a screener market, by market cap.
 * `tickers` narrows to one segment of an exchange (e.g. Saudi's Nomu, whose
 * tickers are 9xxx); the screener cannot filter that itself, so we fetch the
 * whole exchange and filter here.
 */
export async function scanStocks(market: string, exchange: string, limit: number, tickers?: RegExp): Promise<TvRow[]> {
  const data = await fetchJson<ScanResponse>(`${BASE}/${market}/scan`, {
    json: {
      columns: COLUMNS,
      filter: [
        { left: "type", operation: "equal", right: "stock" },
        { left: "exchange", operation: "equal", right: exchange },
      ],
      sort: { sortBy: "market_cap_basic", sortOrder: "desc" },
      range: [0, tickers ? 1000 : limit],
    },
  });
  const rows = parseScan(data);
  return tickers ? rows.filter((r) => tickers.test(r.ticker)).slice(0, limit) : rows;
}

/** Specific symbols (e.g. indices) by full ticker, "TADAWUL:TASI". */
export async function scanSymbols(tickers: string[]): Promise<TvRow[]> {
  const data = await fetchJson<ScanResponse>(`${BASE}/global/scan`, {
    json: { symbols: { tickers }, columns: COLUMNS },
  });
  return parseScan(data);
}

export function parseScan(data: ScanResponse): TvRow[] {
  const rows: TvRow[] = [];
  for (const { s, d } of data.data ?? []) {
    const get = (c: (typeof COLUMNS)[number]) => d[COLUMNS.indexOf(c)];
    const num = (c: (typeof COLUMNS)[number]) => {
      const v = get(c);
      return typeof v === "number" && Number.isFinite(v) ? v : undefined;
    };
    const close = num("close");
    const changePct = num("change");
    if (close == null || changePct == null) continue;
    rows.push({
      tvSymbol: s,
      ticker: String(get("name") ?? s.split(":")[1]),
      description: String(get("description") ?? ""),
      close,
      open: num("open"),
      high: num("high"),
      low: num("low"),
      changePct,
      volume: num("volume"),
      marketCap: num("market_cap_basic"),
      sector: typeof get("sector") === "string" ? (get("sector") as string) : undefined,
      currency: typeof get("currency") === "string" ? (get("currency") as string) : undefined,
      domicile: typeof get("country_code_fund") === "string" ? (get("country_code_fund") as string) : undefined,
      logoId: typeof get("logoid") === "string" && get("logoid") ? (get("logoid") as string) : undefined,
      perfWeek: num("Perf.W"),
      perfMonth: num("Perf.1M"),
      perfYtd: num("Perf.YTD"),
    });
  }
  return rows;
}

const LEGAL_SUFFIX =
  /[\s,.]+(K\.?S\.?C\.?P?|P\.?J\.?S\.?C\.?|Q\.?P\.?S\.?C\.?|Q\.?S\.?C\.?|S\.?A\.?O\.?G\.?|S\.?A\.?O\.?C\.?|B\.?S\.?C\.?|PJSC|PSC|Co|Company|Corp|Ltd)\.?$/i;
const PARENTHETICAL = /\s*\([^)]*\)\s*$/;

/** "Kuwait Finance House K.S.C." → "Kuwait Finance House"; ALL-CAPS names → Title Case. */
export function cleanName(description: string): string {
  let name = description.trim();
  for (let i = 0; i < 4; i++) {
    const next = name.replace(PARENTHETICAL, "").replace(LEGAL_SUFFIX, "").trim();
    if (next === name || !next) break;
    name = next;
  }
  if (/[A-Z]{4}/.test(name) && name === name.toUpperCase()) {
    name = name.toLowerCase().replace(/\b([a-z])/g, (c) => c.toUpperCase());
  }
  return name;
}
