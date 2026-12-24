import { useStrings } from "../i18n";
import type { Quote } from "../lib/data";
import { ALL, type Narrow } from "../lib/narrow";
import { sectorPerformance } from "../lib/stats";
import ChangePill from "./ChangePill";

/** Shows one sector's companies in the list below, or all of them again if it was already chosen. */
export function toSector(now: Narrow, sector: string): Narrow {
  if (now.sector === sector) return { ...now, sector: null };
  document.getElementById("all")?.scrollIntoView({ block: "start", behavior: "smooth" });
  return { ...ALL, sector };
}

/** One bar per sector from a shared zero line, weighted by market cap: brass to the right, red to the left. Choosing one shows its companies. */
export default function SectorBars({ quotes, chosen, onChoose }: { quotes: Quote[]; chosen: string | null; onChoose: (sector: string) => void }) {
  const t = useStrings();
  const rows = sectorPerformance(quotes);
  const max = Math.max(0.5, ...rows.map((r) => Math.abs(r.changePct)));
  const half = Math.ceil(rows.length / 2);
  return (
    <section aria-labelledby="sectors">
      <h2 id="sectors">{t.sectorsToday}</h2>
      <p className="note mt-1 mb-3">{rows.length ? t.sectorNote : t.noSectors}</p>
      <div className="grid grid-cols-1 gap-x-14 lg:grid-cols-2">
        {[rows.slice(0, half), rows.slice(half)].map((part, c) => (
          <ul key={c}>
            {part.map((r) => {
              const up = r.changePct >= 0;
              return (
                <li key={r.sector} className="border-b border-line/60">
                  <button
                    type="button"
                    aria-pressed={chosen === r.sector}
                    onClick={() => onChoose(r.sector)}
                    className="group grid w-full grid-cols-[minmax(0,2fr)_minmax(0,1fr)_4rem] items-center gap-3 py-2 text-start hover:bg-raised/70 aria-pressed:bg-raised sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_4.25rem]"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-medium group-hover:underline">{t.sector(r.sector)}</span>
                      <span className="num block truncate text-[13px] text-dim">{t.inMarket(t.companies(r.count), t.usd(r.capUsd))}</span>
                    </span>
                    {/* A number line runs the same way in Arabic. */}
                    <span dir="ltr" className="relative block h-4" aria-hidden>
                      <span className="absolute inset-y-[-6px] left-1/2 w-px bg-line" />
                      {Math.abs(r.changePct) >= 0.005 && <span
                        className={`absolute inset-y-0 ${up ? "left-1/2 rounded-r-[4px]" : "right-1/2 rounded-l-[4px]"}`}
                        style={{
                          width: `${Math.max((Math.abs(r.changePct) / max) * 50, 0.8)}%`,
                          background: up ? "var(--rise)" : "var(--fall)",
                        }}
                      />}
                    </span>
                    <span className="text-end">
                      <ChangePill pct={r.changePct} ball={false} />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ))}
      </div>
    </section>
  );
}
