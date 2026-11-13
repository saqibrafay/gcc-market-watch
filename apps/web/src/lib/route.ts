import { useEffect, useState } from "react";
import { countryByCode } from "./markets";

/** Hash routes: #/  ·  #/sa  ·  #/ae/ADX  ·  #/sa/TADAWUL/2222 */
export type Route =
  | { page: "overview" }
  | { page: "country"; country: string; exchange: string; symbol: string | null };

export function parseRoute(hash: string): Route {
  const [cc, ex, sym] = hash.replace(/^#\/?/, "").split("/");
  const country = cc ? countryByCode(cc.toUpperCase()) : undefined;
  if (!country) return { page: "overview" };
  const exchange = country.exchanges.find((e) => e.id === ex?.toUpperCase()) ?? country.exchanges[0]!;
  return { page: "country", country: country.code, exchange: exchange.id, symbol: sym ? decodeURIComponent(sym) : null };
}

export function href(country?: string, exchange?: string, symbol?: string | null) {
  if (!country) return "#/";
  return "#/" + [country.toLowerCase(), exchange, symbol].filter(Boolean).join("/");
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash));
  useEffect(() => {
    const on = () => {
      setRoute(parseRoute(window.location.hash));
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return route;
}
