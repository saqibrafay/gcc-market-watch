import { useStrings } from "../i18n";
import type { Quote } from "../lib/data";
import { allExchanges } from "../lib/markets";
import { averageMove, closestInSize } from "../lib/stats";
import ChangePill from "./ChangePill";
import CompanyRow from "./CompanyRow";

const SPANS = [
  ["d", (q: Quote) => q.changePct],
  ["w", (q: Quote) => q.perfWeek],
  ["m", (q: Quote) => q.perfMonth],
  ["ytd", (q: Quote) => q.perfYtd],
] as const;

const exchangeOf = (q: Quote) => allExchanges.find((x) => x.exchange.id === q.exchange)!.exchange;

/** One company beside the rest of its sector and market, and the companies most like it. */
export default function Compare({ q, quotes }: { q: Quote; quotes: Quote[] }) {
  const t = useStrings();
  const others = quotes.filter((x) => x.tvSymbol !== q.tvSymbol);
  const sector = others.filter((x) => x.sector === q.sector);
  const market = others.filter((x) => x.exchange === q.exchange);
  const rows = [
    { name: t.name(q), of: [q], strong: true },
    { name: t.restOfSector(t.sector(q.sector)), of: sector, strong: false },
    { name: t.restOfMarket, of: market, strong: false },
  ].filter((r) => r.of.length > 0);
  const near = closestInSize(q, sector, 6);
  const rest = averageMove(sector, (x) => x.perfYtd);
  return (
    <div className="grid grid-cols-1 gap-x-14 gap-y-16 lg:grid-cols-2">
      <section aria-labelledby="compare">
        <h2 id="compare">{t.compareTitle}</h2>
        <p className="note mt-1 mb-2">{q.perfYtd != null && rest != null ? t.versus(q.perfYtd - rest) : t.compareNote}</p>
        <table className="w-full text-[15px]">
          <thead className="text-[13px] text-mist">
            <tr className="border-b border-line">
              <td />
              {SPANS.map(([id]) => (
                <th key={id} scope="col" className={`py-2 ps-3 text-end font-normal ${id === "w" ? "max-sm:hidden" : ""}`}>
                  {t.period[id].short}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name} className="border-b border-line/60 last:border-b-0">
                <th scope="row" className={`py-3 text-start ${r.strong ? "font-semibold" : "font-normal text-mist"}`}>{r.name}</th>
                {SPANS.map(([id, get]) => (
                  <td key={id} className={`py-3 ps-3 text-end ${r.strong ? "font-semibold" : ""} ${id === "w" ? "max-sm:hidden" : ""}`}>
                    <ChangePill pct={averageMove(r.of, get)} ball={false} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {q.perfYtd != null && rest != null && <p className="note mt-3">{t.compareNote}</p>}
      </section>
      {near.length > 0 && (
        <section aria-labelledby="near">
          <h2 id="near">{t.nearTitle}</h2>
          <p className="note mt-1 mb-2">{t.nearNote(t.sector(q.sector))}</p>
          <ol>
            {near.map((x) => (
              <CompanyRow key={x.tvSymbol} q={x} under={t.market(exchangeOf(x))} figure={t.usd(x.marketCapUsd ?? 0)} small={<ChangePill pct={x.changePct} ball={false} />} />
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
