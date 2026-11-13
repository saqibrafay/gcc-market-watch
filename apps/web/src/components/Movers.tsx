import { fmtPrice, fmtUsd, type Quote } from "../lib/data";
import { usdPerUnit } from "../lib/markets";
import { href } from "../lib/route";
import ChangePill from "./ChangePill";

const valueTradedUsd = (q: Quote) => (q.volume ?? 0) * q.price * usdPerUnit(q.country);

export default function Movers({ quotes }: { quotes: Quote[] }) {
  const byChange = [...quotes].sort((a, b) => b.changePct - a.changePct);
  const lists = [
    { title: "Biggest gains", rows: byChange.filter((q) => q.changePct > 0).slice(0, 5), metric: "price" },
    { title: "Biggest falls", rows: byChange.filter((q) => q.changePct < 0).reverse().slice(0, 5), metric: "price" },
    {
      title: "Most traded by value",
      rows: [...quotes].sort((a, b) => valueTradedUsd(b) - valueTradedUsd(a)).slice(0, 5),
      metric: "value",
    },
  ] as const;

  return (
    <div className="grid gap-2 md:grid-cols-3">
      {lists.map((l) => (
        <section key={l.title} className="card p-4">
          <h3 className="mb-2 text-base font-semibold tracking-tight">{l.title}</h3>
          {l.rows.length === 0 ? (
            <p className="py-3 text-sm text-dim">No stocks in this list today.</p>
          ) : (
            <ol>
              {l.rows.map((q) => (
                <li key={q.tvSymbol} className="border-t border-line first:border-t-0">
                  <a
                    href={href(q.country, q.exchange, q.symbol)}
                    className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-raised"
                  >
                    <span className="w-6 shrink-0 font-mono text-[11px] text-dim">{q.country}</span>
                    <span className="min-w-0 flex-1 truncate text-sm">{q.name}</span>
                    <span className="num text-sm text-mist">
                      {l.metric === "value" ? fmtUsd(valueTradedUsd(q)) : fmtPrice(q.price)}
                    </span>
                    <span className="flex w-[4.75rem] justify-end">
                      <ChangePill pct={q.changePct} />
                    </span>
                  </a>
                </li>
              ))}
            </ol>
          )}
        </section>
      ))}
    </div>
  );
}
