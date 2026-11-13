// Runs every adapter in isolation and writes JSON for the static site.
// Output dir: $OUT_DIR or apps/web/public/data (gitignored).
//
//   quotes.json         all stock quotes
//   indices.json        main index per exchange
//   heatmap.json        country → sector → stock tree
//   history/<EX>-<symbol>.json, history/<EX>-index.json   daily bars
//   announcements.json, health.json
//
// History: the screener only gives today's bar, so every series is grown one
// trading day at a time on top of the previously published file. A stock that
// has little history yet is backfilled with a year from Yahoo where Yahoo has it.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { adapters } from "./adapters/index.js";
import { buildHeatmap } from "./build-heatmap.js";
import { appendSnapshot, mergeBars } from "./core/bars.js";
import { mapLimit } from "./core/http.js";
import type { AdapterHealth, Announcement, Bar, IndexQuote, Quote } from "./core/schema.js";

const outDir =
  process.env.OUT_DIR ?? fileURLToPath(new URL("../apps/web/public/data/", import.meta.url));
const skipHistory = process.env.SKIP_HISTORY === "1";
/** Below this many bars, try a Yahoo backfill. */
const BACKFILL_BELOW = 30;

async function main() {
  const now = new Date();
  const asOf = now.toISOString();
  const quotes: Quote[] = [];
  const indices: IndexQuote[] = [];
  const announcements: Announcement[] = [];
  const health: AdapterHealth[] = [];
  mkdirSync(outDir + "history", { recursive: true });
  const write = (name: string, data: unknown) => writeFileSync(outDir + name, JSON.stringify(data));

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
    let todayBars: Record<string, Omit<Bar, "time">> = {};
    try {
      const r = await adapter.fetchQuotes();
      // Cross-GCC listings are dropped in the adapter. This catches a company
      // listed on both exchanges of one country (DFM and ADX).
      const key = (q: Quote) => `${q.country}|${q.name.toLowerCase()}`;
      const seen = new Set(quotes.map(key));
      for (const d of r.quotes.filter((q) => seen.has(key(q)))) {
        delete r.todayBars[d.symbol];
        r.errors.push(`${d.symbol}: skipped, also listed on another ${d.country} exchange`);
      }
      r.quotes = r.quotes.filter((q) => !seen.has(key(q)));
      quotes.push(...r.quotes);
      if (r.index) indices.push(r.index);
      todayBars = r.todayBars;
      h.quotes = r.quotes.length;
      h.errors.push(...r.errors);
    } catch (err) {
      h.ok = false;
      h.errors.push(`quotes: ${(err as Error).message}`);
    }

    if (!skipHistory && h.ok) {
      const targets = Object.keys(todayBars);
      const results = await mapLimit(targets, 3, async (key) => {
        const file = `history/${adapter.exchange}-${key}.json`;
        let bars = await loadPrevious(file);
        if (key !== "index" && bars.length < BACKFILL_BELOW) {
          const backfill = await adapter.fetchHistory(key).catch(() => [] as Bar[]);
          bars = mergeBars(backfill, bars);
        }
        bars = appendSnapshot(bars, todayBars[key]!, now, adapter.timezone, adapter.tradingDays);
        if (bars.length) write(file, bars);
      });
      results.forEach((r, i) => {
        if (r.status === "rejected") h.errors.push(`history ${targets[i]}: ${(r.reason as Error).message}`);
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

  announcements.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  write("quotes.json", { asOf, quotes });
  write("indices.json", { asOf, indices });
  write("heatmap.json", buildHeatmap(quotes, asOf));
  write("announcements.json", { asOf, announcements });
  write("health.json", { asOf, adapters: health });
  console.log(`Wrote ${quotes.length} quotes, ${indices.length} indices to ${outDir}`);
}

/**
 * Previously published copy of a data file: the local output dir first, then
 * $PREVIOUS_DATA_URL (the deployed site's /data/ URL, set in CI).
 */
async function loadPrevious(file: string): Promise<Bar[]> {
  try {
    return JSON.parse(readFileSync(outDir + file, "utf8")) as Bar[];
  } catch {
    /* not local */
  }
  const base = process.env.PREVIOUS_DATA_URL;
  if (!base) return [];
  try {
    const res = await fetch(base.replace(/\/?$/, "/") + file, { signal: AbortSignal.timeout(10_000) });
    return res.ok ? ((await res.json()) as Bar[]) : [];
  } catch {
    return [];
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
