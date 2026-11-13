// Unofficial Yahoo Finance chart endpoint, used only to backfill a year of
// daily stock history (TradingView's screener gives today's bar only).
// Undocumented: it can change or rate-limit at any time.
import { fetchJson, sleep } from "../core/http.js";
import type { Bar } from "../core/schema.js";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36";

type ChartResponse = {
  chart: {
    result:
      | {
          timestamp?: number[];
          meta: { gmtoffset?: number };
          indicators: {
            quote: {
              open: (number | null)[];
              high: (number | null)[];
              low: (number | null)[];
              close: (number | null)[];
              volume?: (number | null)[];
            }[];
          };
        }[]
      | null;
    error: { description: string } | null;
  };
};

/** Daily OHLC bars, oldest first. */
export async function fetchYahooHistory(symbol: string, range = "1y"): Promise<Bar[]> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=1d`;
  const data = await fetchJson<ChartResponse>(url, { headers: { "User-Agent": UA } });
  await sleep(150); // stay polite between history calls
  return parseHistory(symbol, data);
}

export function parseHistory(symbol: string, data: ChartResponse): Bar[] {
  if (data.chart.error) throw new Error(`${symbol}: ${data.chart.error.description}`);
  const r = data.chart.result?.[0];
  const q = r?.indicators.quote[0];
  if (!r?.timestamp || !q) throw new Error(`${symbol}: no history`);
  const offset = r.meta.gmtoffset ?? 0;
  const bars: Bar[] = [];
  r.timestamp.forEach((t, i) => {
    const [o, h, l, c] = [q.open[i], q.high[i], q.low[i], q.close[i]];
    if (o == null || h == null || l == null || c == null) return;
    const time = new Date((t + offset) * 1000).toISOString().slice(0, 10);
    const bar: Bar = { time, open: o, high: h, low: l, close: c, volume: q.volume?.[i] ?? undefined };
    // Yahoo sometimes repeats today's bar; keep the last one for each date.
    if (bars.at(-1)?.time === time) bars[bars.length - 1] = bar;
    else bars.push(bar);
  });
  return bars;
}
