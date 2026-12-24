import CompanyRow from "../components/CompanyRow";
import { useStrings } from "../i18n";
import type { Quote } from "../lib/data";
import { allExchanges } from "../lib/markets";
import { panCompanies, weightOf, type Weighing } from "../lib/weigh";

const TOP = 8;
const markets = new Map(allExchanges.map(({ exchange }) => [exchange.id, exchange]));

/** What is in each pan: its heaviest companies, and how much of the pan each one is. */
export default function WeighLedger({ pans, quotes }: { pans: Weighing; quotes: Quote[] }) {
  const t = useStrings();
  const sides = (["left", "right"] as const).map((side) => ({ side, list: panCompanies(pans[side], quotes).sort((a, b) => (b.marketCapUsd ?? 0) - (a.marketCapUsd ?? 0)) }));
  if (sides.every((s) => s.list.length === 0)) return null;
  const heaviest = Math.max(1, ...sides.map((s) => s.list[0]?.marketCapUsd ?? 0));
  return (
    <div className="grid grid-cols-1 gap-x-14 gap-y-16 lg:grid-cols-2">
      {sides.map(({ side, list }) => {
        const all = weightOf(list);
        const rest = list.slice(TOP);
        return (
          <section key={side} aria-labelledby={side}>
            <h2 id={side}>{t.pan[side]}</h2>
            <p className="note mt-1 mb-2">{list.length ? t.panNote(list.length, t.usd(all)) : side === "left" ? t.emptyLeft : t.emptyRight}</p>
            <ol>
              {list.slice(0, TOP).map((q) => {
                const cap = q.marketCapUsd ?? 0;
                return (
                  <CompanyRow key={q.tvSymbol} q={q} under={t.market(markets.get(q.exchange)!)} figure={t.usd(cap)} small={t.ofPan(all ? (cap / all) * 100 : 0)}>
                    <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-raised">
                      <span className="block h-full rounded-full bg-ink" style={{ width: `${(cap / heaviest) * 100}%` }} />
                    </span>
                  </CompanyRow>
                );
              })}
            </ol>
            {rest.length > 0 && <p className="note mt-3">{t.panRest(rest.length, t.usd(weightOf(rest)))}</p>}
          </section>
        );
      })}
    </div>
  );
}
