import { z } from "zod";

export const CountryCode = z.enum(["SA", "AE", "QA", "KW", "BH", "OM"]);
export type CountryCode = z.infer<typeof CountryCode>;

export const Quote = z.object({
  symbol: z.string().min(1),
  tvSymbol: z.string().min(1),
  name: z.string().min(1),
  nameAr: z.string().optional(),
  country: CountryCode,
  exchange: z.string().min(1),
  sector: z.string().min(1),
  price: z.number().positive(),
  changePct: z.number().finite(),
  volume: z.number().nonnegative().optional(),
  marketCap: z.number().positive().optional(),
  /** Market cap converted to USD with the peg in config/markets.json. */
  marketCapUsd: z.number().positive().optional(),
  currency: z.string().length(3),
  /** TradingView logo id; the image lives at s3-symbol-logo.tradingview.com/<id>.svg. */
  logoId: z.string().optional(),
  /** % change over the last week and month, this calendar year, and the last 12 months. */
  perfWeek: z.number().finite().optional(),
  perfMonth: z.number().finite().optional(),
  perfYtd: z.number().finite().optional(),
  perfYear: z.number().finite().optional(),
  /** Date it listed, "2026-11-11", where known. */
  listedOn: z.string().optional(),
  asOf: z.string().datetime(),
  source: z.string().min(1),
});
export type Quote = z.infer<typeof Quote>;

export const Announcement = z.object({
  id: z.string().min(1),
  country: CountryCode,
  exchange: z.string().min(1),
  symbol: z.string().optional(),
  title: z.string().min(1),
  titleAr: z.string().optional(),
  url: z.string().url(),
  publishedAt: z.string().datetime(),
  source: z.string().min(1),
});
export type Announcement = z.infer<typeof Announcement>;

export const SymbolConfig = z.object({
  symbol: z.string(),
  exchange: z.string(),
  country: CountryCode,
  name: z.string(),
  nameAr: z.string().optional(),
  sector: z.string(),
  tvSymbol: z.string(),
  verified: z.boolean(),
  marketCap: z.number().positive().optional(),
});
export type SymbolConfig = z.infer<typeof SymbolConfig>;

export const IndexQuote = z.object({
  country: CountryCode,
  exchange: z.string(),
  name: z.string(),
  value: z.number().positive(),
  changePct: z.number().finite(),
  marketState: z.string().optional(),
  asOf: z.string().datetime(),
});
export type IndexQuote = z.infer<typeof IndexQuote>;

export type Bar = { time: string; open: number; high: number; low: number; close: number; volume?: number };

/** Weekly closes for the replay page. See build-replay.ts. */
export type QuotesFile = {
  asOf: string;
  /** Date each market last traded. */
  sessions?: Record<string, string>;
  /** Markets whose source failed, and when the prices shown for them were fetched. */
  stale?: Record<string, string>;
  quotes: Quote[];
};

export type Replay = {
  asOf: string;
  /** Last day (Saturday) of each week, oldest first. */
  weeks: string[];
  /** "TADAWUL:2222" → one close per week, scaled so the latest close is 1000. */
  companies: Record<string, number[]>;
  /** Companies left out: too little history, or prices that don't add up. */
  skipped: number;
};

export type AdapterHealth = {
  country: CountryCode;
  exchange: string;
  ok: boolean;
  quotes: number;
  announcements: number;
  errors: string[];
  checkedAt: string;
};
