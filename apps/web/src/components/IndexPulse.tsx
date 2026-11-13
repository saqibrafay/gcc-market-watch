import { fmtPrice, historyPath, useData, type Bar, type IndexQuote } from "../lib/data";
import { allExchanges } from "../lib/markets";
import { href } from "../lib/route";
import ChangePill from "./ChangePill";

/** One card per exchange's main index. */
export default function IndexPulse({ indices }: { indices: IndexQuote[] }) {
  return (
    <section aria-labelledby="pulse" className="frame hatch">
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-4 pt-3 pb-3">
        <div>
          <h2 id="pulse" className="text-lg font-semibold tracking-tight">
            Index pulse
          </h2>
          <p className="text-sm text-mist">The main index of each Gulf market, including Saudi's Nomu parallel market</p>
        </div>
        <p className="text-sm text-dim">Delayed 15 minutes</p>
      </div>

      <ul className="grid grid-cols-2 gap-2 md:grid-cols-4">
        {allExchanges.map(({ country, exchange }) => {
          const q = indices.find((i) => i.exchange === exchange.id);
          const points = q ? q.value - q.value / (1 + q.changePct / 100) : 0;
          return (
            <li key={exchange.id}>
              <a href={href(country.code, exchange.id)} className="card block h-full p-4 hover:bg-raised">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-sm font-medium">{exchange.short}</span>
                  <span className="font-mono text-[11px] text-dim">{exchange.index.tvSymbol.split(":")[1]}</span>
                </div>
                {q ? (
                  <>
                    <p className="num mt-3 text-2xl font-bold tracking-tight">{fmtPrice(q.value)}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <ChangePill pct={q.changePct} />
                      <span className="num text-xs text-dim">
                        {points >= 0 ? "+" : "−"}
                        {Math.abs(points).toFixed(2)} pts
                      </span>
                    </div>
                    <Sparkline exchange={exchange.id} up={q.changePct >= 0} />
                  </>
                ) : (
                  <p className="mt-3 text-sm text-dim">Not in the latest update</p>
                )}
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Sparkline({ exchange, up }: { exchange: string; up: boolean }) {
  const h = useData<Bar[]>(historyPath(exchange, null));
  // Index history is collected day by day; draw only once there is a shape to show.
  if (h.status !== "ok" || h.data.length < 5) return null;
  const closes = h.data.slice(-60).map((b) => b.close);
  const min = Math.min(...closes);
  const max = Math.max(...closes);
  const pts = closes
    .map((c, i) => `${(i / (closes.length - 1)) * 100},${26 - ((c - min) / (max - min || 1)) * 24}`)
    .join(" ");
  return (
    <svg viewBox="0 0 100 28" preserveAspectRatio="none" className="mt-3 h-8 w-full" aria-hidden>
      <polyline
        points={pts}
        fill="none"
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
        className={up ? "stroke-up-ink" : "stroke-down-ink"}
      />
    </svg>
  );
}
