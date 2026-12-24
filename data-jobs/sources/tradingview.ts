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
  "Perf.Y",
  "time",
  "ipo_offer_date",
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
  perfYear?: number;
  /** Start of the daily bar these prices belong to, in seconds. Older than today on holidays. */
  barStart?: number;
  /** When it listed, in seconds. Missing for about one company in ten. */
  listed?: number;
};

type ScanResponse = { totalCount: number; data: { s: string; d: (string | number | null)[] }[] | null };

/** Narrows an exchange to one market segment. All parts are optional and combine with AND. */
export type Segment = {
  /** Ticker pattern, e.g. /^9\d{3}$/ for Saudi's Nomu. */
  pattern?: RegExp;
  /** Only constituents of this index, e.g. "KSE:BKM". */
  indexMembers?: string;
  /** Everyone but the constituents of this index. */
  notIndexMembers?: string;
  /** Only these tickers. */
  include?: string[];
  /** Never these tickers (claimed by a sibling market). */
  exclude?: string[];
};

/** A stock untouched for this long is suspended or gone. */
const QUIET_DAYS = 92;

/**
 * Largest `limit` common stocks of one exchange in a screener market, by
 * market cap. The screener cannot filter by market segment, so when a segment
 * is given we fetch the whole exchange (one request) and filter here.
 *
 * The list leaves out stocks that haven't traded for a couple of weeks, though
 * the screener still answers for them by name. So any of `known` it misses are
 * asked for, and kept unless their last trade was over a quarter ago.
 */
export async function scanStocks(market: string, exchange: string, limit: number, segment: Segment = {}, known: string[] = []): Promise<TvRow[]> {
  const narrowed =
    segment.pattern || segment.indexMembers || segment.notIndexMembers || segment.include?.length || segment.exclude?.length;
  const [data, members, others] = await Promise.all([
    fetchJson<ScanResponse>(`${BASE}/${market}/scan`, {
      json: {
        columns: COLUMNS,
        filter: [
          { left: "type", operation: "equal", right: "stock" },
          { left: "exchange", operation: "equal", right: exchange },
        ],
        sort: { sortBy: "market_cap_basic", sortOrder: "desc" },
        range: [0, narrowed ? 1000 : limit],
      },
    }),
    segment.indexMembers ? indexConstituents(segment.indexMembers) : null,
    segment.notIndexMembers ? indexConstituents(segment.notIndexMembers) : null,
  ]);
  const rows = parseScan(data);
  const listed = new Set((data.data ?? []).map((d) => d.s));
  const quiet = known.filter((k) => !listed.has(k));
  if (quiet.length) {
    const since = Date.now() / 1000 - QUIET_DAYS * 86_400;
    rows.push(...(await scanSymbols(quiet)).filter((r) => (r.barStart ?? 0) > since));
  }
  return filterSegment(rows, segment, members, others).slice(0, limit);
}

/** Arabic company names for every stock on an exchange, by full ticker. */
export async function scanArabic(market: string, exchange: string): Promise<Map<string, string>> {
  const data = await fetchJson<ScanResponse>(`${BASE}/${market}/scan`, {
    json: {
      columns: ["description"],
      options: { lang: "ar" },
      filter: [
        { left: "type", operation: "equal", right: "stock" },
        { left: "exchange", operation: "equal", right: exchange },
      ],
      range: [0, 1000],
    },
  });
  const names = new Map<string, string>();
  const owner = new Map<string, string>();
  for (const { s, d } of data.data ?? []) {
    // Companies without a translation come back in English; leave those out.
    if (typeof d[0] !== "string" || !/[\u0600-\u06ff]/.test(d[0])) continue;
    const name = cleanNameAr(d[0]);
    names.set(s, name);
    // Two companies under one name means at least one is wrong: trust neither.
    const twin = owner.get(name);
    if (twin) {
      names.delete(s);
      names.delete(twin);
    } else owner.set(name, s);
  }
  return names;
}

const LEGAL_AR = /[\s,(-]+(ش\s?\.?\s?م\s?\.?\s?(ب|خ|ع|ق|ك)(\s?\.?\s?(ع|م|عامة|مقفلة))*|بي\s?[أا]ل\s?سي|بي جيه [إا]س سي)[\s.)]*$/;

/** Drops the Arabic for "PJSC", "KSC" and friends from the end of a name. */
export function cleanNameAr(raw: string) {
  // NFKC turns presentation forms like "ﻻ" back into plain letters.
  const name = raw.normalize("NFKC").replace(/\s+/g, " ").trim();
  return name.replace(LEGAL_AR, "").trim() || name;
}

export function filterSegment(rows: TvRow[], segment: Segment, members: Set<string> | null = null, others: Set<string> | null = null): TvRow[] {
  const include = segment.include?.length ? new Set(segment.include) : null;
  const exclude = new Set(segment.exclude ?? []);
  return rows.filter(
    (r) =>
      (!segment.pattern || segment.pattern.test(r.ticker)) &&
      (!members || members.has(r.tvSymbol)) &&
      !others?.has(r.tvSymbol) &&
      (!include || include.has(r.ticker)) &&
      !exclude.has(r.ticker),
  );
}

/** Full tickers ("KSE:NBK") of the stocks in an index. */
async function indexConstituents(index: string): Promise<Set<string>> {
  const data = await fetchJson<ScanResponse>(`${BASE}/global/scan`, {
    json: {
      columns: ["name"],
      symbols: { query: { types: [] }, tickers: [], groups: [{ type: "index", values: [index] }] },
      range: [0, 1000],
    },
  });
  const set = new Set((data.data ?? []).map((d) => d.s));
  if (set.size === 0) throw new Error(`Index ${index} has no constituents in the screener`);
  return set;
}

let gulf: Promise<Map<string, Set<string>>> | undefined;
/**
 * Logos of the companies listed in each of these screener markets, to recognise
 * one company under two tickers. Fetched once per run.
 */
export function logosByMarket(markets: string[]) {
  return (gulf ??= Promise.all(
    markets.map(async (m): Promise<[string, Set<string>]> => {
      const data = await fetchJson<ScanResponse>(`${BASE}/${m}/scan`, {
        json: { columns: ["logoid"], filter: [{ left: "type", operation: "equal", right: "stock" }], range: [0, 1000] },
      });
      return [m, new Set((data.data ?? []).flatMap(({ d }) => (typeof d[0] === "string" && d[0] ? [d[0]] : [])))];
    }),
  ).then((all) => new Map(all)));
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
      perfYear: num("Perf.Y"),
      barStart: num("time"),
      listed: num("ipo_offer_date"),
    });
  }
  return rows;
}

// Company forms, however they are spaced or dotted: "K.S.C.", "Q. S. C", "SAKC".
const FORMS = ["KSCC", "KSCP", "KSC", "KPSC", "KCSC", "KSHC", "SAKC", "SAKP", "SAK", "CSC", "PRJSC", "PJSC", "PSC", "QPSC", "QSPC", "PQSC", "QSC", "SAOG", "SAOC", "BSC", "PLC", "LLC"];
const LEGAL_SUFFIX = new RegExp(`(?:[\\s,.]+|(?<=Company))(?:${FORMS.map((f) => [...f].join("[.\\s]*")).join("|")}|Limited|Closed|Class A|Co|Company|Corp|Ltd)\\.?$`, "i");
const LOOSE_END = /[\s,–-]+$/;
const PARENTHETICAL = /\s*\([^)]*\)\s*$/;

/** "Kuwait Finance House K.S.C." → "Kuwait Finance House"; ALL-CAPS names → Title Case. */
export function cleanName(description: string): string {
  let name = description.trim();
  for (let i = 0; i < 6; i++) {
    const next = name.replace(LOOSE_END, "").replace(PARENTHETICAL, "").replace(LEGAL_SUFFIX, "").trim();
    if (next === name || !next) break;
    name = next;
  }
  if (/[A-Z]{4}/.test(name) && name === name.toUpperCase()) {
    name = name.toLowerCase().replace(/\b([a-z])/g, (c) => c.toUpperCase());
  }
  return name;
}
