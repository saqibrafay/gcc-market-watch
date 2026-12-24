// Runs every adapter in isolation and writes JSON for the static site.
// Output dir: $OUT_DIR or apps/web/public/data (gitignored).
//
//   quotes.json         all stock quotes
//   indices.json        main index per exchange
//   replay.json         one close per company per week for a year
//   cards/*.svg         today's table as a picture, for the Gulf and each market
//   history/<EX>-<symbol>.json, history/<EX>-index.json   daily bars
//   files.json          every history file, so none is forgotten
//   announcements.json, health.json
//
// History: the screener only gives the latest bar, so every series is grown one
// trading day at a time on top of the previously published file. A stock that
// has little history yet is backfilled with a year from Yahoo where Yahoo has it.
//
// Each run replaces the whole published site, so whatever isn't written is lost.
// A market that fails keeps its last published prices, history and picture, and
// if the published copy can't be read the job stops, leaving the site as it was.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { adapters } from "./adapters/index.js";
import { gulfCard, marketCard } from "./build-card.js";
import { buildReplay } from "./build-replay.js";
import { isSplit, mergeBars } from "./core/bars.js";
import { loadMarkets } from "./core/config.js";
import { mapLimit, sleep } from "./core/http.js";
import type { AdapterHealth, Announcement, Bar, IndexQuote, Quote, QuotesFile } from "./core/schema.js";

const outDir =
  process.env.OUT_DIR ?? fileURLToPath(new URL("../apps/web/public/data/", import.meta.url));
const skipHistory = process.env.SKIP_HISTORY === "1";
/** Below this many bars, try a Yahoo backfill. */
const BACKFILL_BELOW = 30;
/** Backfill too when the last saved bar is this much older than the new one, so a paused job leaves no hole in the chart. */
const BACKFILL_AFTER_DAYS = 7;
/** Compared with the latest session, not with today: a long holiday leaves no hole. */
const hasGap = (bars: Bar[], latest: Bar) =>
  !bars.length || Date.parse(latest.time) - Date.parse(bars.at(-1)!.time) > BACKFILL_AFTER_DAYS * 86_400_000;

async function main() {
  const now = new Date();
  const asOf = now.toISOString();
  const quotes: Quote[] = [];
  const indices: IndexQuote[] = [];
  const announcements: Announcement[] = [];
  const health: AdapterHealth[] = [];
  /** Date of each market's latest session, so the site can tell a holiday from a trading day. */
  const sessions: Record<string, string> = {};
  /** Markets showing older prices because their source failed, with when those were fetched. */
  const stale: Record<string, string> = {};
  const stockHistory = new Map<string, Bar[]>();
  const before = await loadPrevious<QuotesFile>("quotes.json");
  const indicesBefore = await loadPrevious<{ indices: IndexQuote[] }>("indices.json");
  /** Every history file so far, as "TADAWUL-2222". */
  const known = (await loadPrevious<string[]>("files.json")) ?? before?.quotes.map((q) => `${q.exchange}-${q.symbol}`) ?? [];
  const files = new Set<string>();
  mkdirSync(outDir + "history", { recursive: true });
  mkdirSync(outDir + "cards", { recursive: true });
  const write = (name: string, data: unknown) => writeFileSync(outDir + name, JSON.stringify(data));

  const keep = (file: string, bars: Bar[]) => {
    write(`history/${file}.json`, bars.map(compactBar));
    files.add(file);
    if (!file.endsWith("-index")) stockHistory.set(file.replace("-", ":"), bars);
  };

  for (const adapter of adapters) {
    const h: AdapterHealth = {
      country: adapter.country,
      exchange: adapter.exchange,
      ok: true,
      quotes: 0,
      announcements: 0,
      errors: [],
      checkedAt: asOf,
    };
    let lastBars: Record<string, Bar> = {};
    try {
      const r = await adapter.fetchQuotes(known.flatMap((f) => (f.startsWith(`${adapter.exchange}-`) && !f.endsWith("-index") ? [f.slice(adapter.exchange.length + 1)] : [])));
      // Cross-GCC listings are dropped in the adapter. This catches a company
      // listed on both exchanges of one country (DFM and ADX).
      const key = (q: Quote) => `${q.country}|${q.name.toLowerCase()}`;
      const seen = new Set(quotes.map(key));
      for (const d of r.quotes.filter((q) => seen.has(key(q)))) {
        delete r.lastBars[d.symbol];
        r.errors.push(`${d.symbol}: skipped, also listed on another ${d.country} exchange`);
      }
      r.quotes = r.quotes.filter((q) => !seen.has(key(q)));
      quotes.push(...r.quotes);
      if (r.index) indices.push(r.index);
      lastBars = r.lastBars;
      const session = Object.values(lastBars).map((b) => b.time).sort().at(-1);
      if (session) sessions[adapter.exchange] = session;
      h.quotes = r.quotes.length;
      h.errors.push(...r.errors);
    } catch (err) {
      h.ok = false;
      h.errors.push(`quotes: ${(err as Error).message}`);
      const old = before?.quotes.filter((q) => q.exchange === adapter.exchange) ?? [];
      const oldIndex = indicesBefore?.indices.find((i) => i.exchange === adapter.exchange);
      if (old.length) {
        quotes.push(...old);
        stale[adapter.exchange] = old[0]!.asOf;
        h.errors.push(`showing ${old.length} quotes from ${old[0]!.asOf}`);
      }
      if (oldIndex) indices.push(oldIndex);
    }

    if (!skipHistory && h.ok) {
      const targets = Object.keys(lastBars);
      const change = new Map(
        quotes
          .filter((q) => q.exchange === adapter.exchange && lastBars[q.symbol]?.time === sessions[adapter.exchange])
          .map((q) => [q.symbol, q.changePct]),
      );
      const results = await mapLimit(targets, 6, async (key) => {
        const latest = lastBars[key]!;
        const file = `${adapter.exchange}-${key}`;
        let bars = (await loadPrevious<Bar[]>(`history/${file}.json`)) ?? [];
        if (key !== "index") {
          const pct = change.get(key);
          const split = pct != null && isSplit(bars, latest, pct);
          if (split || bars.length < BACKFILL_BELOW || hasGap(bars, latest)) {
            const backfill = await adapter.fetchHistory(key).catch(() => [] as Bar[]);
            // After a split the saved prices are the wrong ones.
            bars = split ? mergeBars(bars, backfill) : mergeBars(backfill, bars);
          }
        }
        keep(file, mergeBars(bars, [latest]));
      });
      results.forEach((r, i) => {
        if (r.status === "rejected") throw new Error(`history ${targets[i]}: ${(r.reason as Error).message}`);
      });
    }

    try {
      const a = await adapter.fetchAnnouncements();
      announcements.push(...a);
      h.announcements = a.length;
    } catch (err) {
      h.errors.push(`announcements: ${(err as Error).message}`);
    }
    health.push(h);
    console.log(
      `${h.ok ? "ok  " : "FAIL"} ${h.country}/${h.exchange}: ${h.quotes} quotes` +
        (h.errors.length ? `\n     ${h.errors.join("\n     ")}` : ""),
    );
  }

  if (before) {
    const then = new Set(before.quotes.map((q) => q.tvSymbol));
    for (const q of quotes) if (!then.has(q.tvSymbol)) console.log(`new  ${q.tvSymbol} ${q.name}${q.listedOn ? `, listed ${q.listedOn}` : ""}`);
    const now = new Set(quotes.map((q) => q.tvSymbol));
    for (const q of before.quotes) if (!now.has(q.tvSymbol)) console.log(`gone ${q.tvSymbol} ${q.name}`);
  }
  if (health.every((h) => !h.ok)) throw new Error("every source failed; leaving the published site as it is");

  if (!skipHistory) {
    // Series that got no new bar this time: failed markets, suspended companies.
    const kept = await mapLimit(known.filter((f) => !files.has(f)), 6, async (file) => {
      const bars = await loadPrevious<Bar[]>(`history/${file}.json`);
      if (bars) keep(file, bars);
    });
    const lost = kept.find((r) => r.status === "rejected");
    if (lost) throw lost.reason;
    write("files.json", [...files].sort());
  }

  announcements.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  write("quotes.json", { asOf, sessions, stale, quotes } satisfies QuotesFile);
  write("indices.json", { asOf, indices });
  if (!skipHistory) write("replay.json", buildReplay(listedHistory(stockHistory, quotes), asOf, new Map(quotes.flatMap((q) => (q.perfYear == null ? [] : [[`${q.exchange}:${q.symbol}`, q.perfYear]])))));
  const markets = loadMarkets().countries.flatMap((c) => c.exchanges);
  writeFileSync(outDir + "cards/gulf.svg", gulfCard(quotes, indices, markets, asOf));
  for (const m of markets) {
    const own = quotes.filter((q) => q.exchange === m.id);
    if (own.length) writeFileSync(`${outDir}cards/${m.id}.svg`, marketCard(m.name, own, stale[m.id] ?? asOf));
  }
  write("announcements.json", { asOf, announcements });
  write("health.json", { asOf, adapters: health });
  console.log(`Wrote ${quotes.length} quotes, ${indices.length} indices to ${outDir}`);
}

/** History of companies still on the site. */
const listedHistory = (all: Map<string, Bar[]>, quotes: Quote[]) => {
  const listed = new Set(quotes.map((q) => `${q.exchange}:${q.symbol}`));
  return new Map([...all].filter(([id]) => listed.has(id)));
};

/**
 * Previously published copy of a data file: the local output dir first, then
 * $PREVIOUS_DATA_URL (the deployed site's /data/ URL, set in CI). Null only when
 * there is none; anything else that goes wrong throws, because a failed read
 * taken for "no history" would publish an empty file over a good one.
 */
async function loadPrevious<T>(file: string): Promise<T | null> {
  if (existsSync(outDir + file)) return JSON.parse(readFileSync(outDir + file, "utf8")) as T;
  const base = process.env.PREVIOUS_DATA_URL;
  if (!base) return null;
  let why: unknown;
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) await sleep(500 * 2 ** attempt);
    try {
      const res = await fetch(base.replace(/\/?$/, "/") + file, { signal: AbortSignal.timeout(10_000) });
      if (res.ok) return (await res.json()) as T;
      if (res.status === 404) return null;
      why = `HTTP ${res.status}`;
    } catch (err) {
      why = (err as Error).message;
    }
  }
  throw new Error(`could not read the published ${file}: ${why}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

/** Six significant digits is plenty for a daily chart and roughly halves the history files. */
function compactBar(b: Bar): Bar {
  const r = (n: number) => Number(n.toPrecision(6));
  return { time: b.time, open: r(b.open), high: r(b.high), low: r(b.low), close: r(b.close), volume: b.volume };
}
