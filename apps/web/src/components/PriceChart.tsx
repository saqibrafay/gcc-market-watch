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
import { useStrings } from "../i18n";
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
  const t = useStrings();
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
        fontFamily: '"Instrument Sans Variable", "IBM Plex Sans Arabic", sans-serif',
        fontSize: 12,
        attributionLogo: true,
      },
      localization: { locale: t.locale },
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
      const line = css("--color-accent");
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
          upColor: css("--rise"),
          downColor: css("--fall"),
          wickUpColor: css("--rise"),
          wickDownColor: css("--fall"),
          borderUpColor: css("--rise"),
          borderDownColor: css("--fall"),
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
          color: `${css("--color-dim")}${b.close >= b.open ? "40" : "90"}`,
        })),
      );
    }
    return () => {
      chart.remove();
      chartRef.current = null;
    };
  }, [bars, symbol, theme, t.locale]);

  // Apply the selected range whenever data or range changes.
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !bars?.length) return;
    const days = RANGES.find((r) => r.id === range)!.days;
    const last = new Date(bars.at(-1)!.time);
    const from = new Date(last.getTime() - days * 86_400_000).toISOString().slice(0, 10);
    chart.timeScale().setVisibleRange({ from: from as Time, to: bars.at(-1)!.time as Time });
  }, [bars, range, theme, t.locale]);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 pb-3">
        <p className="note">{label}</p>
        <div role="group" aria-label={t.chartRange} className="flex gap-0.5">
          {RANGES.map((r) => (
            <button key={r.id} onClick={() => setRange(r.id)} aria-pressed={range === r.id} className="ctl">
              {r.id}
            </button>
          ))}
        </div>
      </div>
      <div ref={el} dir="ltr" className="h-[360px] w-full sm:h-[420px]">
        {history.status === "loading" && <p dir={t.dir} className="pt-24 text-center text-sm text-dim">{t.loadingChart}</p>}
        {(history.status === "missing" || collecting) && (
          <div dir={t.dir} className="mx-auto max-w-[46ch] pt-24 text-center">
            <p className="text-lg font-semibold text-ink">{t.chartCollecting}</p>
            <p className="mt-1 text-sm text-mist">
              {t.chartCollectingNote(MIN_BARS, all?.length ?? 0)}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
