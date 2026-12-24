import { useEffect, useState } from "react";
import { fmtTime, ownZone } from "./clock";
import type { Bar, IndexQuote, Quote, QuotesFile, Replay } from "../../../../data-jobs/core/schema";

export type { Bar, IndexQuote, Quote, QuotesFile, Replay };
export type IndicesFile = { asOf: string; indices: IndexQuote[] };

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
  const [got, setGot] = useState<{ path: string; value: Loaded<T> }>();
  useEffect(() => {
    if (!path) return;
    let live = true;
    load<T>(path).then((d) => live && setGot({ path, value: d ? { status: "ok", data: d } : MISSING }));
    return () => {
      live = false;
    };
  }, [path]);
  if (!path) return MISSING;
  return got?.path === path ? got.value : LOADING;
}
const MISSING = { status: "missing" } as const;
const LOADING = { status: "loading" } as const;

export const historyPath = (exchange: string, symbol: string | null) =>
  `history/${exchange}-${symbol ?? "index"}.json`;

// ---------- formatting ----------

/** Keeps "+1.20%" in that order inside Arabic text, which would otherwise move the sign. */
export const ltr = (s: string) => (typeof document !== "undefined" && document.documentElement.dir === "rtl" ? `\u200e${s}` : s);

export function fmtPct(n: number) {
  const sign = n > 0 ? "+" : n < 0 ? "−" : "";
  return ltr(`${sign}${Math.abs(n).toFixed(2)}%`);
}

export function fmtPrice(n: number) {
  const dp = n < 1 ? 3 : 2;
  return n.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp });
}

/** "24 Dec, 11:21 pm", on the visitor's clock. */
export function fmtWhen(iso: string, locale: string) {
  const at = new Date(iso);
  const day = at.toLocaleDateString(locale, { day: "numeric", month: "short" });
  return `${day}, ${fmtTime(at, { zone: ownZone(), locale })}`.replace(", ", locale.startsWith("ar") ? "، " : ", ");
}

