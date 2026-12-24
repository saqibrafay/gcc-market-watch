import { useMemo, useState } from "react";
import { useStrings } from "../i18n";
import { fmtPrice, type Quote } from "../lib/data";
import { allExchanges } from "../lib/markets";
import { href } from "../lib/route";
import { valueTradedUsd } from "../lib/stats";
import ChangePill from "./ChangePill";
import Logo from "./Logo";

const TABS = ["up", "down", "active"] as const;
type Tab = (typeof TABS)[number];

const markets = new Map(allExchanges.map(({ exchange }) => [exchange.id, exchange]));

/** Three short lists behind one heading. `showMarket` names the market when the list spans several. */
export default function Movers({ quotes, rows = 8, showMarket = true }: { quotes: Quote[]; rows?: number; showMarket?: boolean }) {
  const t = useStrings();
  const words = { up: [t.roseMost, t.noneRose], down: [t.fellMost, t.noneFell], active: [t.tradedMost, t.noneTraded] } as const;
  const [tab, setTab] = useState<Tab>("up");
  const list = useMemo(() => {
    if (tab === "active") return [...quotes].sort((a, b) => valueTradedUsd(b) - valueTradedUsd(a)).slice(0, rows);
    const sorted = [...quotes].sort((a, b) => b.changePct - a.changePct);
    return tab === "up"
      ? sorted.filter((q) => q.changePct > 0).slice(0, rows)
      : sorted.filter((q) => q.changePct < 0).reverse().slice(0, rows);
  }, [quotes, tab, rows]);

  return (
    <section aria-labelledby="movers">
      <h2 id="movers">{t.biggest}</h2>
      <div role="group" aria-label={t.whichMoves} className="-ms-1 mt-2 mb-1 flex gap-0.5">
        {TABS.map((id) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)} className="ctl">
            {words[id][0]}
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <p className="note py-3">{words[tab][1]}</p>
      ) : (
        <ol>
          {list.map((q) => (
            <li key={q.tvSymbol} className="border-t border-line first:border-t-0">
              <a href={href(q.country, q.exchange, q.symbol)} className="group flex items-center gap-3 py-2">
                <Logo q={q} size={26} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium group-hover:underline">{t.name(q)}</span>
                  {showMarket && <span className="block truncate text-[13px] text-dim">{t.market(markets.get(q.exchange)!)}</span>}
                </span>
                <span className="num text-sm text-mist">{tab === "active" ? t.usd(valueTradedUsd(q)) : fmtPrice(q.price)}</span>
                <span className="flex w-[5.25rem] justify-end">
                  <ChangePill pct={q.changePct} />
                </span>
              </a>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
