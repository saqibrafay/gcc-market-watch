import { useEffect, useMemo, useState } from "react";
import { useStrings } from "../i18n";
import { fmtPct, fmtPrice, historyPath, useData, type Bar, type Quote } from "../lib/data";
import { MIN_BEADS } from "../pearls/scenes";

const DAYS = 92;
const W = 236;
const H = 104;
/** Room on the right for the high and low. */
const AXIS = 44;
const TOP = 8;
const FLOOR = 82; // the line stays above this; volume sits below
const PLOT = W - AXIS;

/** Three months of closing prices and volume, for the card beside a pearl. */
export default function PricePreview({ q }: { q: Quote }) {
  const t = useStrings();
  // Wait for the pointer to rest, so crossing the table doesn't fetch every file on the way.
  const [rested, setRested] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setRested(true), 110);
    return () => clearTimeout(id);
  }, []);
  const file = useData<Bar[]>(rested ? historyPath(q.exchange, q.symbol) : null);
  const bars = useMemo(() => {
    if (file.status !== "ok") return [];
    const from = Date.parse(file.data.at(-1)?.time ?? "") - DAYS * 86_400_000;
    return file.data.filter((b) => Date.parse(b.time) >= from);
  }, [file]);

  if (bars.length < MIN_BEADS) {
    return (
      <p className="grid place-items-center text-center text-[#7f636a]" style={{ height: H }}>
        {rested && file.status !== "loading" && t.noPast}
      </p>
    );
  }

  const closes = bars.map((b) => b.close);
  const [first, last] = [closes[0]!, closes.at(-1)!];
  const [lo, hi] = [Math.min(...closes), Math.max(...closes)];
  const most = Math.max(1, ...bars.map((b) => b.volume ?? 0));
  const x = (i: number) => (i / (bars.length - 1)) * (PLOT - 5);
  const y = (v: number) => (hi === lo ? (TOP + FLOOR) / 2 : TOP + ((hi - v) / (hi - lo)) * (FLOOR - TOP));
  const line = closes.map((c, i) => `${x(i).toFixed(1)},${y(c).toFixed(1)}`).join(" ");
  const day = (at: string) => new Date(at).toLocaleDateString(t.locale, { day: "numeric", month: "short", timeZone: "UTC" });
  const step = (PLOT - 5) / (bars.length - 1);
  return (
    <figure dir="ltr">
      <figcaption dir={t.dir} className="num mb-1 font-semibold">
        {t.spanChange["3M"](fmtPct((last / first - 1) * 100))}
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="num block w-full" aria-hidden>
        <defs>
          <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#9c1a31" stopOpacity="0.3" />
            <stop offset="1" stopColor="#9c1a31" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {bars.map((b, i) => {
          const h = ((b.volume ?? 0) / most) * 17;
          return <rect key={b.time} x={x(i) - step * 0.35} y={H - h} width={step * 0.7} height={h} fill="#26070e" opacity="0.2" />;
        })}
        <polygon points={`0,${FLOOR + 3} ${line} ${x(bars.length - 1)},${FLOOR + 3}`} fill="url(#fade)" />
        <path d={`M0 ${y(first)}H${PLOT}`} stroke="#26070e" strokeOpacity="0.45" strokeDasharray="2 3" />
        <polyline points={line} fill="none" stroke="#9c1a31" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(bars.length - 1)} cy={y(last)} r="3.2" fill="#9c1a31" stroke="#fffafa" strokeWidth="1.4" />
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
