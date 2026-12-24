import { useEffect, useMemo, useState } from "react";
import { useStrings } from "../i18n";
import { fmtPrice, historyPath, useData, type Bar, type Quote } from "../lib/data";
import { spanBars } from "../lib/span";
import type { Period } from "../lib/scale";

const W = 236;
const H = 104;
/** Room on the right for the high and low. */
const AXIS = 44;
const TOP = 8;
const FLOOR = 82; // the line stays above this; volume sits below
const PLOT = W - AXIS;
const DAY_H = 74;

/** One day: from the lowest price to the highest, with the previous close and the latest price marked. */
function DayRange({ q, bar, day }: { q: Quote; bar: Bar; day: string }) {
  const t = useStrings();
  const before = q.price / (1 + (q.changePct ?? 0) / 100);
  const [low, high] = [Math.min(bar.low, q.price), Math.max(bar.high, q.price)];
  const [from, to] = [Math.min(low, before), Math.max(high, before)];
  // Keep the marks clear of the ends; a price that never moved sits in the middle.
  const x = (v: number) => (to - from < before * 1e-6 ? 50 : 3 + ((v - from) / (to - from)) * 94);
  return (
    <figure className="num text-[12px] text-[#61434a]" style={{ minHeight: DAY_H }}>
      <figcaption>{t.dayRange(day)}</figcaption>
      <div dir="ltr">
        <div className="relative mt-2.5 h-3 rounded-full bg-[#26070e]/10" aria-hidden>
          <span className="absolute inset-y-0 min-w-3 rounded-full bg-[#9c1a31]/35" style={{ left: `${x(low) - 2}%`, width: `${x(high) - x(low) + 4}%` }} />
          <span className="absolute -inset-y-1 w-0.5 -translate-x-1/2 bg-[#26070e]" style={{ left: `${x(before)}%` }} />
          <span className="absolute top-1/2 size-3.5 -translate-1/2 rounded-full border-2 border-[#fffafa] bg-[#9c1a31]" style={{ left: `${x(q.price)}%` }} />
        </div>
        <p className="mt-1.5 flex justify-between" dir="ltr">
          <span dir={t.dir}>{t.lowest(fmtPrice(low))}</span>
          <span dir={t.dir}>{t.highest(fmtPrice(high))}</span>
        </p>
      </div>
      <p className="flex items-center gap-1.5">
        <span className="h-3 w-0.5 bg-[#26070e]" aria-hidden />
        {t.closeBefore(fmtPrice(before))}
      </p>
    </figure>
  );
}

/** The price over the period the table is showing, for the card beside a pearl. */
export default function PricePreview({ q, period }: { q: Quote; period: Period }) {
  const t = useStrings();
  // Wait for the pointer to rest, so crossing the table doesn't fetch every file on the way.
  const [rested, setRested] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setRested(true), 110);
    return () => clearTimeout(id);
  }, []);
  const file = useData<Bar[]>(rested ? historyPath(q.exchange, q.symbol) : null);
  const bars = useMemo(() => (file.status === "ok" ? spanBars(file.data, period, q.listedOn) : []), [file, period, q.listedOn]);

  if (bars.length < (period === "d" ? 1 : 2)) {
    return (
      <p className="grid place-items-center text-center text-[#7f636a]" style={{ height: period === "d" ? DAY_H : H }}>
        {rested && file.status !== "loading" && t.noPast}
      </p>
    );
  }

  const day = (at: string) => new Date(at).toLocaleDateString(t.locale, { day: "numeric", month: "short", timeZone: "UTC" });
  if (period === "d") return <DayRange q={q} bar={bars[0]!} day={day(bars[0]!.time)} />;

  // The % beside the chart counts from the first day's opening price, so the line does too.
  const closes = [bars[0]!.open, ...bars.map((b) => b.close)];
  const [first, last] = [closes[0]!, closes.at(-1)!];
  const [lo, hi] = [Math.min(...closes), Math.max(...closes)];
  const most = Math.max(1, ...bars.map((b) => b.volume ?? 0));
  const x = (i: number) => (i / bars.length) * (PLOT - 5);
  const y = (v: number) => (hi === lo ? (TOP + FLOOR) / 2 : TOP + ((hi - v) / (hi - lo)) * (FLOOR - TOP));
  const line = closes.map((c, i) => `${x(i).toFixed(1)},${y(c).toFixed(1)}`).join(" ");
  const step = (PLOT - 5) / bars.length;
  return (
    <figure dir="ltr">
      <svg viewBox={`0 0 ${W} ${H}`} className="num block w-full" aria-hidden>
        <defs>
          <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#9c1a31" stopOpacity="0.3" />
            <stop offset="1" stopColor="#9c1a31" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {bars.map((b, i) => {
          const h = ((b.volume ?? 0) / most) * 17;
          return <rect key={b.time} x={x(i + 0.5) - step * 0.35} y={H - h} width={step * 0.7} height={h} fill="#26070e" opacity="0.2" />;
        })}
        <polygon points={`0,${FLOOR + 3} ${line} ${x(bars.length)},${FLOOR + 3}`} fill="url(#fade)" />
        <path d={`M0 ${y(first)}H${PLOT}`} stroke="#26070e" strokeOpacity="0.45" strokeDasharray="2 3" />
        <polyline points={line} fill="none" stroke="#9c1a31" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(bars.length)} cy={y(last)} r="3.2" fill="#9c1a31" stroke="#fffafa" strokeWidth="1.4" />
        <g fontSize="11" fill="#61434a">
          <text x={PLOT + 5} y={TOP + 4}>
            {fmtPrice(hi)}
          </text>
          {hi !== lo && (
            <text x={PLOT + 5} y={FLOOR + 3}>
              {fmtPrice(lo)}
            </text>
          )}
        </g>
      </svg>
      <p className="num flex justify-between text-[11px] text-[#61434a]" style={{ width: `${(PLOT / W) * 100}%` }}>
        <span>{day(bars[0]!.time)}</span>
        <span>{day(bars.at(-1)!.time)}</span>
      </p>
    </figure>
  );
}
