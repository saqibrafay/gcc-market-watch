import { useEffect, useState } from "react";
import type {
  AdapterHealth,
  Bar,
  Heatmap,
  IndexQuote,
  Quote,
} from "../../../../data-jobs/core/schema";

export type { Bar, Heatmap, IndexQuote, Quote };
export type { HeatmapNode } from "../../../../data-jobs/core/schema";
export type QuotesFile = { asOf: string; quotes: Quote[] };
export type IndicesFile = { asOf: string; indices: IndexQuote[] };
export type HealthFile = { asOf: string; adapters: AdapterHealth[] };

export type Loaded<T> = { status: "loading" } | { status: "missing" } | { status: "ok"; data: T };

const cache = new Map<string, Promise<unknown>>();

function load<T>(path: string): Promise<T | null> {
  if (!cache.has(path)) {
    cache.set(
      path,
      fetch(`./data/${path}`, { cache: "no-cache" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    );
  }
  return cache.get(path) as Promise<T | null>;
}

/** Loads a JSON file written by data-jobs (cached per page load). */
export function useData<T>(path: string | null): Loaded<T> {
  const [state, setState] = useState<Loaded<T>>({ status: "loading" });
  useEffect(() => {
    if (!path) return setState({ status: "missing" });
    let live = true;
    setState({ status: "loading" });
    load<T>(path).then((d) => live && setState(d ? { status: "ok", data: d } : { status: "missing" }));
    return () => {
      live = false;
    };
  }, [path]);
  return state;
}

export const historyPath = (exchange: string, symbol: string | null) =>
  `history/${exchange}-${symbol ?? "index"}.json`;

// ---------- formatting ----------

export function fmtPct(n: number) {
  const sign = n > 0 ? "+" : n < 0 ? "−" : "";
  return `${sign}${Math.abs(n).toFixed(2)}%`;
}

export function fmtPrice(n: number) {
  const dp = n < 1 ? 3 : 2;
  return n.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp });
}

export function fmtUsd(n: number) {
  if (n >= 1e12) return `$${(n / 1e12).toFixed(2)}T`;
  if (n >= 1e9) return `$${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(0)}M`;
  return `$${Math.round(n).toLocaleString("en-US")}`;
}

export function fmtWhen(iso: string) {
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Riyadh",
  });
}

export const changeInk = (n: number) =>
  n > 0 ? "text-up-ink" : n < 0 ? "text-down-ink" : "text-mist";

/** Diverging fill for a % change, saturating at ±3%. Mixed in OKLab via CSS. */
export function changeFill(pct: number) {
  const t = Math.min(Math.abs(pct) / 3, 1);
  if (t < 0.02) return "var(--color-flat)";
  const pole = pct > 0 ? "var(--color-up)" : "var(--color-down)";
  return `color-mix(in oklab, ${pole} ${Math.round(25 + t * 75)}%, var(--color-flat))`;
}
