import {
  AreaSeries,
  CandlestickSeries,
  ColorType,
  createChart,
  HistogramSeries,
  type IChartApi,
  type Time,
} from "lightweight-charts";
import { useEffect, useRef, useState } from "react";
import { historyPath, useData, type Bar } from "../lib/data";
import { useTheme } from "../lib/theme";

const RANGES = [
  { id: "1M", days: 31 },
  { id: "3M", days: 92 },
  { id: "6M", days: 183 },
  { id: "1Y", days: 366 },
] as const;
type RangeId = (typeof RANGES)[number]["id"];

const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

type Props = { exchange: string; symbol: string | null; label: string };

/** Daily chart from our own history files. Index → area, stock → candles + volume. */
export default function PriceChart({ exchange, symbol, label }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const [range, setRange] = useState<RangeId>("6M");
  const theme = useTheme(); // colours are read from CSS variables when the chart is built
  const history = useData<Bar[]>(historyPath(exchange, symbol));
  // A handful of bars makes a misleading chart; wait until there's a shape.
  const MIN_BARS = 5;
  const all = history.status === "ok" ? history.data : null;
  const bars = all && all.length >= MIN_BARS ? all : null;
  const collecting = all !== null && all.length < MIN_BARS;

  useEffect(() => {
    if (!el.current || !bars?.length) return;
    const chart = createChart(el.current, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: css("--color-dim"),
        fontFamily: "Plus Jakarta Sans Variable, sans-serif",
        fontSize: 12,
        attributionLogo: true,
      },
      grid: {
        vertLines: { visible: false },
        horzLines: { color: css("--color-line") },
      },
      rightPriceScale: { borderVisible: false },
      timeScale: { borderVisible: false },
      crosshair: {
        vertLine: { color: css("--color-dim"), labelBackgroundColor: css("--color-raised") },
        horzLine: { color: css("--color-dim"), labelBackgroundColor: css("--color-raised") },
      },
    });
    chartRef.current = chart;
    const time = (b: Bar) => b.time as Time;

    if (symbol === null) {
      const up = bars.at(-1)!.close >= bars[0]!.close;
      const line = up ? css("--color-up-ink") : css("--color-down-ink");
      chart
        .addSeries(AreaSeries, {
          lineColor: line,
          lineWidth: 2,
          topColor: `color-mix(in srgb, ${line} 28%, transparent)`,
          bottomColor: "transparent",
          priceLineVisible: false,
        })
        .setData(bars.map((b) => ({ time: time(b), value: b.close })));
    } else {
      chart
        .addSeries(CandlestickSeries, {
          upColor: css("--color-up-ink"),
          downColor: css("--color-down-ink"),
          wickUpColor: css("--color-up-ink"),
          wickDownColor: css("--color-down-ink"),
          borderVisible: false,
          priceLineVisible: false,
        })
        .setData(bars.map((b) => ({ time: time(b), open: b.open, high: b.high, low: b.low, close: b.close })));
      const vol = chart.addSeries(HistogramSeries, {
        priceFormat: { type: "volume" },
        priceScaleId: "",
        lastValueVisible: false,
        priceLineVisible: false,
      });
      vol.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
      vol.setData(
        bars.map((b) => ({
          time: time(b),
          value: b.volume ?? 0,
          color: b.close >= b.open ? `${css("--color-up")}99` : `${css("--color-down")}99`,
        })),
      );
    }
    return () => {
      chart.remove();
      chartRef.current = null;
    };
  }, [bars, symbol, theme]);

  // Apply the selected range whenever data or range changes.
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !bars?.length) return;
    const days = RANGES.find((r) => r.id === range)!.days;
    const last = new Date(bars.at(-1)!.time);
    const from = new Date(last.getTime() - days * 86_400_000).toISOString().slice(0, 10);
    chart.timeScale().setVisibleRange({ from: from as Time, to: bars.at(-1)!.time as Time });
  }, [bars, range, theme]);

  return (
    <div>
      <div className="flex items-center justify-between gap-3 pb-2">
        <p className="text-sm text-mist">{label}</p>
        <div role="group" aria-label="Chart range" className="flex rounded-lg bg-night p-0.5">
          {RANGES.map((r) => (
            <button
              key={r.id}
              onClick={() => setRange(r.id)}
              aria-pressed={range === r.id}
              className={`num rounded px-2.5 py-1 text-xs ${
                range === r.id ? "bg-raised text-pearl" : "text-dim hover:text-pearl"
              }`}
            >
              {r.id}
            </button>
          ))}
        </div>
      </div>
      <div ref={el} className="h-[360px] w-full sm:h-[420px]">
        {history.status === "loading" && <p className="pt-24 text-center text-sm text-dim">Loading chart…</p>}
        {(history.status === "missing" || collecting) && (
          <div className="mx-auto max-w-[46ch] pt-24 text-center">
            <p className="text-lg font-semibold text-pearl">Price history is still being collected</p>
            <p className="mt-1 text-sm text-mist">
              No free source has past prices for this one, so we save one trading day at a time. The chart
              appears after {MIN_BARS} days ({all?.length ?? 0} so far).
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
