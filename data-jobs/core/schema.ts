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
  /** % change over the last week, month and year to date. */
  perfWeek: z.number().finite().optional(),
  perfMonth: z.number().finite().optional(),
  perfYtd: z.number().finite().optional(),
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

export type AdapterHealth = {
  country: CountryCode;
  exchange: string;
  ok: boolean;
  quotes: number;
  announcements: number;
  errors: string[];
  checkedAt: string;
};

export type HeatmapNode = {
  name: string;
  children?: HeatmapNode[];
  // Leaf-only fields
  symbol?: string;
  tvSymbol?: string;
  value?: number;
  changePct?: number;
  price?: number;
  exchange?: string;
};

export type Heatmap = {
  asOf: string;
  /** "marketCap" when every leaf has a market cap, otherwise "equal". */
  sizedBy: "marketCap" | "equal";
  root: HeatmapNode;
};
