import { useState } from "react";
import { useStrings } from "../i18n";
import { fmtPct } from "../lib/data";
import type { YearWeek } from "../pearls/drift";

const H = 64;
const PAD = 9;

/** The year on a string: one bead a week, hung at what the companies were worth together. Drag along it. */
export function YearStrand({ year, weeks, week, onSeek }: { year: YearWeek[]; /** Last day of each week. */ weeks: string[]; week: number; onSeek: (week: number) => void }) {
  const t = useStrings();
  const [over, setOver] = useState<number | null>(null);
  const last = year.length - 1;
  const day = (w: number) => (weeks[w] ? new Date(weeks[w]!).toLocaleDateString(t.locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "");
  const totals = year.map((w) => w.total);
  const lo = Math.min(...totals);
  const hi = Math.max(...totals);
  const x = (w: number) => (w / Math.max(1, last)) * 100;
  const y = (w: number) => PAD + (1 - (totals[w]! - lo) / (hi - lo || 1)) * (H - PAD * 2);
  const line = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => `${x(from + i)},${y(from + i)}`).join(" ");
  const o = over === null ? undefined : year[over];
  return (
    <div>
      {/* Its own line, so the date under the pointer never covers anything. */}
      <div className="num relative mb-1 h-7 text-sm leading-7 text-[#ffdcd5] [@media(hover:none)]:hidden">
        {o ? (
          <span
            dir={t.dir}
            className="absolute rounded-full bg-[#fffafa] px-3 text-[13px] whitespace-nowrap text-[#26070e]"
            style={{ left: `${x(over!)}%`, transform: `translateX(-${x(over!)}%)` }}
          >
            <span className="font-semibold">{day(over!)}</span>&ensp;{t.weekTip(t.usd(o.total), fmtPct(o.change))}
          </span>
        ) : (
          t.replayWorth(t.usd(year[week]!.total), fmtPct((year[week]!.total / year[0]!.total - 1) * 100))
        )}
      </div>
      <div dir="ltr" className="year-strand relative" style={{ height: H }}>
        <div className="absolute inset-x-[11px] inset-y-0" aria-hidden>
          <svg viewBox={`0 0 100 ${H}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" fill="none" strokeWidth="1.6">
            <polyline points={line(week, last)} stroke="rgb(255 233 228 / 0.4)" vectorEffect="non-scaling-stroke" />
            <polyline points={line(0, week)} stroke="#f3c56f" vectorEffect="non-scaling-stroke" />
          </svg>
          <svg className="absolute inset-0 h-full w-full overflow-visible">
            {year.map((w, i) => (
              <circle key={i} cx={`${x(i)}%`} cy={y(i)} r="2.4" fill={w.change >= 0.005 ? "#fff6f2" : w.change <= -0.005 ? "#170a0f" : "#a08f92"} opacity={i > week ? 0.55 : 1} />
            ))}
          </svg>
          <span className="ball ball-up absolute !size-[18px] -translate-1/2" style={{ left: `${x(week)}%`, top: y(week), boxShadow: "0 2px 6px rgb(20 0 5 / 0.7)" }} />
          {over !== null && o && (
            <>
              <span className="absolute inset-y-0 w-px bg-white/60" style={{ left: `${x(over)}%` }} />
              <span className="absolute size-2.5 -translate-1/2 rounded-full bg-[#ffd98a] ring-2 ring-[#26070e]" style={{ left: `${x(over)}%`, top: y(over) }} />
            </>
          )}
        </div>
        <input
          type="range"
          className="thread absolute inset-0 h-full w-full opacity-0"
          min={0}
          max={last}
          value={week}
          aria-label={t.week}
          aria-valuetext={t.weekEnding(day(week))}
          onPointerMove={(e) => {
            const b = e.currentTarget.getBoundingClientRect();
            if (e.pointerType === "mouse") setOver(Math.round(Math.max(0, Math.min(1, (e.clientX - b.left - 11) / (b.width - 22))) * last));
          }}
          onPointerLeave={() => setOver(null)}
          onPointerCancel={() => setOver(null)}
          onChange={(e) => onSeek(Number(e.target.value))}
        />
      </div>
    </div>
  );
}
