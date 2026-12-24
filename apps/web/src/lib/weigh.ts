import type { Strings } from "../i18n";
import type { Quote } from "./data";
import { countries, countryByCode } from "./markets";

// What can go in a weighing pan: a company ("TADAWUL:2222"), a whole country
// ("QA"), or a country without one company ("SA-2222"). Tokens live in the URL
// so any weighing can be shared as a link.

export type Token = string;

export const isCountry = (t: Token) => /^[A-Z]{2}$/.test(t) && Boolean(countryByCode(t));
const minus = (t: Token) => /^([A-Z]{2})-(.+)$/.exec(t);

export function companiesIn(token: Token, quotes: Quote[]): Quote[] {
  if (isCountry(token)) return quotes.filter((q) => q.country === token);
  const m = minus(token);
  if (m && countryByCode(m[1]!)) return quotes.filter((q) => q.country === m[1] && q.symbol !== m[2]);
  const i = token.indexOf(":");
  const [ex, sym] = [token.slice(0, i), token.slice(i + 1)];
  return quotes.filter((q) => q.exchange === ex && q.symbol === sym);
}

/** All companies in a pan, each counted once even if tokens overlap. */
export function panCompanies(tokens: Token[], quotes: Quote[]): Quote[] {
  const seen = new Map<string, Quote>();
  for (const t of tokens) for (const q of companiesIn(t, quotes)) seen.set(`${q.exchange}:${q.symbol}`, q);
  return [...seen.values()];
}

export const weightOf = (quotes: Quote[]) => quotes.reduce((s, q) => s + (q.marketCapUsd ?? 0), 0);

export function tokenLabel(token: Token, quotes: Quote[], t: Strings): string {
  if (isCountry(token)) return t.allOf(countryByCode(token)!);
  const m = minus(token);
  const country = m && countryByCode(m[1]!);
  if (country) {
    const q = quotes.find((x) => x.country === m[1] && x.symbol === m[2]);
    return t.without(country, q ? t.name(q) : m[2]!);
  }
  const q = companiesIn(token, quotes)[0];
  return q ? t.name(q) : token;
}

/** A pan as a noun phrase: "Saudi Aramco", "every listed company in Qatar and Oman". */
export function panPhrase(tokens: Token[], quotes: Quote[], t: Strings): string {
  const whole = tokens.filter(isCountry);
  const parts = tokens.filter((x) => !isCountry(x)).map((x) => tokenLabel(x, quotes, t));
  if (whole.length) parts.push(t.everyIn(whole.map((c) => countryByCode(c)!), whole.length === countries.length));
  return t.list(parts);
}

export function verdict(left: Token[], right: Token[], quotes: Quote[], t: Strings): string {
  const l = weightOf(panCompanies(left, quotes));
  const r = weightOf(panCompanies(right, quotes));
  if (l === 0 && r === 0) return t.emptyPans;
  if (l === 0) return t.emptyLeft;
  if (r === 0) return t.emptyRight;
  const [heavy, light, ratio] = l >= r ? [left, right, l / r] : [right, left, r / l];
  const h = cap(panPhrase(heavy, quotes, t));
  const o = panPhrase(light, quotes, t);
  // Several countries read as one ("every listed company in…"), several companies as many.
  const plural = heavy.length > 1 && !heavy.every(isCountry);
  if (ratio < 1.02) return t.balance(h, o);
  if (ratio < 1.05) return t.justOver(h, o, plural);
  return t.outweighs(h, o, ratio < 10 ? ratio.toFixed(1) : Math.round(ratio).toLocaleString("en-US"), plural);
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export type Weighing = { left: Token[]; right: Token[] };

/** Ready-made weighings; their titles are `presets` in the language files, in the same order. */
export const PRESETS: Weighing[] = [
  { left: ["TADAWUL:2222"], right: ["AE", "QA", "KW", "BH", "OM"] },
  { left: ["TADAWUL:2222"], right: ["SA-2222"] },
  { left: ["AE"], right: ["SA-2222"] },
  { left: ["TADAWUL:1120"], right: ["OM", "BH"] },
  { left: ["QA"], right: ["KW"] },
];

export const weighHref = (left: Token[], right: Token[]) =>
  `#/weigh/${left.map(encodeURIComponent).join("+")}/${right.map(encodeURIComponent).join("+")}`;

export function parsePan(s: string | undefined, max = 12): Token[] {
  try {
    return (s ?? "").split("+").map(decodeURIComponent).filter(Boolean).slice(0, max);
  } catch {
    return []; // a mangled link opens an empty pan
  }
}
