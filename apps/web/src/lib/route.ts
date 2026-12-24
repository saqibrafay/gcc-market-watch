import { useCallback, useEffect, useState } from "react";
import type { StrandRange } from "../pearls/scenes";
import { allExchanges, countryByCode } from "./markets";
import { SIEVES, type Period } from "./scale";
import { MAX_MINE, mineHref } from "./mine";
import { ALL, MOVES, SIZES, type Narrow } from "./narrow";
import { parsePan, weighHref, type Token } from "./weigh";

// The address holds everything on show, so any view can be shared as a link:
//   #/  ·  #/sa  ·  #/ae/ADX  ·  #/sa/TADAWUL/2222  ·  #/replay
//   #/weigh/TADAWUL:2222/AE+QA  ·  #/mine/TADAWUL:2222+DFM:EMAAR
// and after a "?": by=sector|move  over=w|m|ytd  sieve=1000000000  strand=1M|1Y  week=2026-06-06  follow=TADAWUL:2222
// The company list's filters: in=NOMU  sector=Finance  size=xl|l|m|s  day=up|down|flat

export type Route =
  | { page: "overview" }
  | { page: "replay" }
  | { page: "mine"; /** Companies on the string, or null for the visitor's saved ones. */ ids: Token[] | null }
  | { page: "weigh"; left: Token[]; right: Token[]; /** Nothing chosen yet, as opposed to both pans emptied. */ fresh?: boolean }
  | { page: "country"; country: string; exchange: string; symbol: string | null };

export type Arrange = "markets" | "sectors" | "move";
export type Look = { arrange: Arrange; period: Period; mesh: number; range: StrandRange; /** Replay week, by its last day. */ week: string | null; /** Replay company being followed, as "TADAWUL:2222". */ follow: string | null; /** Filters on the company list. */ narrow: Narrow };
export type Address = { route: Route; look: Look };

export const DEFAULT_LOOK: Look = { arrange: "markets", period: "d", mesh: 0, range: "3M", week: null, follow: null, narrow: ALL };

const decode = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s; // a mangled link still opens the page
  }
};

function parseRoute(path: string): Route {
  const [cc, ex, sym] = path.replace(/^#?\/?/, "").split("/");
  if (cc === "replay") return { page: "replay" };
  if (cc === "mine") return { page: "mine", ids: ex === undefined ? null : parsePan(ex, MAX_MINE) };
  if (cc === "weigh") return ex === undefined ? { page: "weigh", left: [], right: [], fresh: true } : { page: "weigh", left: parsePan(ex), right: parsePan(sym) };
  const country = cc ? countryByCode(cc.toUpperCase()) : undefined;
  if (!country) return { page: "overview" };
  const exchange = country.exchanges.find((e) => e.id === ex?.toUpperCase()) ?? country.exchanges[0]!;
  return { page: "country", country: country.code, exchange: exchange.id, symbol: sym ? decode(sym) : null };
}

function parseLook(query: string): Look {
  const q = new URLSearchParams(query);
  const one = <T extends string>(key: string, allowed: readonly T[], fallback: T) => allowed.find((v) => v === q.get(key)) ?? fallback;
  const by = one("by", ["sector", "move"] as const, "" as "sector");
  const week = q.get("week");
  const follow = q.get("follow");
  return {
    arrange: by === "sector" ? "sectors" : by === "move" ? "move" : "markets",
    period: one("over", ["w", "m", "ytd"] as const, "d" as "w"),
    mesh: SIEVES.find((s) => s === Number(q.get("sieve"))) ?? 0,
    range: one("strand", ["1M", "1Y"] as const, "3M" as "1M"),
    week: week && /^\d{4}-\d\d-\d\d$/.test(week) ? week : null,
    follow: follow && /^\w+:[\w.&-]+$/.test(follow) ? follow : null,
    narrow: {
      market: allExchanges.some((x) => x.exchange.id === q.get("in") || x.country.code === q.get("in")) ? q.get("in") : null,
      sector: q.get("sector") || null,
      size: SIZES.find((s) => s === q.get("size")) ?? null,
      move: MOVES.find((m) => m === q.get("day")) ?? null,
    },
  };
}

const samePlace = (a: Route, b: Route) => a.page === b.page && (a.page !== "country" || (b.page === "country" && a.exchange === b.exchange));

/** Reads an address. A plain link (no "?") keeps the arrangement and period you were using. */
export function parseAddress(hash: string, old: Address = { route: { page: "overview" }, look: DEFAULT_LOOK }): Address {
  const [path = "", query] = hash.split("?");
  const route = parseRoute(path);
  if (query != null) return { route, look: parseLook(query) };
  const stay = samePlace(route, old.route);
  return { route, look: { ...old.look, week: null, follow: null, mesh: stay ? old.look.mesh : 0, narrow: stay ? old.look.narrow : ALL } };
}

export function href(country?: string, exchange?: string, symbol?: string | null) {
  if (!country) return "#/";
  return "#/" + [country.toLowerCase(), exchange, symbol && encodeURIComponent(symbol)].filter(Boolean).join("/");
}

/** The address of a view. Only choices that show on that page, and differ from the usual, are written. */
export function formatAddress({ route, look }: Address): string {
  const q: string[] = [];
  let path = "#/";
  if (route.page === "weigh") path = route.fresh ? "#/weigh" : weighHref(route.left, route.right);
  else if (route.page === "mine") {
    path = mineHref(route.ids);
    if (look.period !== "d") q.push(`over=${look.period}`);
  }
  else if (route.page === "replay") {
    path = "#/replay";
    if (look.week) q.push(`week=${look.week}`);
    if (look.follow) q.push(`follow=${encodeURIComponent(look.follow)}`);
  } else if (route.page === "country" && route.symbol) {
    path = href(route.country, route.exchange, route.symbol);
    if (look.range !== "3M") q.push(`strand=${look.range}`);
  } else {
    if (route.page === "country") path = href(route.country, route.exchange);
    if (look.arrange === "move") q.push("by=move");
    else if (look.arrange === "sectors" && route.page === "overview") q.push("by=sector");
    if (look.period !== "d") q.push(`over=${look.period}`);
    if (look.mesh) q.push(`sieve=${look.mesh}`);
    const { market, sector, size, move } = look.narrow;
    if (market && route.page === "overview") q.push(`in=${market}`);
    if (sector) q.push(`sector=${encodeURIComponent(sector)}`);
    if (size) q.push(`size=${size}`);
    if (move) q.push(`day=${move}`);
  }
  return q.length ? `${path}?${q.join("&")}` : path;
}

export function useAddress() {
  const [at, setAt] = useState(() => parseAddress(window.location.hash));
  useEffect(() => {
    const on = () => setAt((old) => parseAddress(window.location.hash, old));
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  useEffect(() => {
    const want = formatAddress(at);
    // Replaced, not pushed: Back leaves the page instead of undoing each choice.
    if (want !== (window.location.hash || "#/")) window.history.replaceState(null, "", want);
  }, [at]);
  const setLook = useCallback((patch: Partial<Look>) => setAt((old) => ({ ...old, look: { ...old.look, ...patch } })), []);
  return { ...at, setLook };
}
