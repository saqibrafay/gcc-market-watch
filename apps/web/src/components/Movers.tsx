import { useState } from "react";
import { useStrings } from "../i18n";
import { fmtPrice, type Quote } from "../lib/data";
import { allExchanges } from "../lib/markets";
import { valueTradedUsd } from "../lib/stats";
import ChangePill from "./ChangePill";
import CompanyRow from "./CompanyRow";

const LISTS = ["up", "down", "active"] as const;
type List = (typeof LISTS)[number];

const markets = new Map(allExchanges.map(({ exchange }) => [exchange.id, exchange]));

function pick(quotes: Quote[], list: List, rows: number) {
  if (list === "active") return quotes.filter((q) => valueTradedUsd(q) > 0).sort((a, b) => valueTradedUsd(b) - valueTradedUsd(a)).slice(0, rows);
  const way = list === "up" ? 1 : -1;
  return quotes.filter((q) => q.changePct * way > 0).sort((a, b) => (b.changePct - a.changePct) * way).slice(0, rows);
}

/** Rose, fell and traded most: side by side where there is room, one at a time where there isn't. */
export default function Movers({ quotes, rows = 6, showMarket = true }: { quotes: Quote[]; rows?: number; /** Names each market, when the lists span several. */ showMarket?: boolean }) {
  const t = useStrings();
  const words = { up: [t.roseMost, t.noneRose], down: [t.fellMost, t.noneFell], active: [t.tradedMost, t.noneTraded] } as const;
  const [open, setOpen] = useState<List>("up");
  return (
    <section aria-labelledby="movers">
      <h2 id="movers">{t.biggest}</h2>
      <div role="group" aria-label={t.whichMoves} className="-ms-1 mt-2 mb-1 flex gap-0.5 lg:hidden">
        {LISTS.map((id) => (
          <button key={id} type="button" aria-pressed={open === id} onClick={() => setOpen(id)} className="ctl">
            {words[id][0]}
          </button>
        ))}
      </div>
      <div className="grid-cols-3 gap-x-14 lg:mt-3 lg:grid">
        {LISTS.map((id) => {
          const list = pick(quotes, id, rows);
          return (
            <div key={id} className={open === id ? "" : "hidden lg:block"}>
              <h3 className="hidden border-b border-line pb-2 !font-sans text-[13px] text-mist lg:block">{words[id][0]}</h3>
              {list.length === 0 ? (
                <p className="note py-3">{words[id][1]}</p>
              ) : (
                <ol>
                  {list.map((q) => (
                    <CompanyRow
                      key={q.tvSymbol}
                      q={q}
                      under={showMarket ? t.market(markets.get(q.exchange)!) : q.symbol}
                      figure={id === "active" ? t.usd(valueTradedUsd(q)) : <ChangePill pct={q.changePct} />}
                      small={id === "active" ? <ChangePill pct={q.changePct} ball={false} /> : fmtPrice(q.price)}
                    />
                  ))}
                </ol>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
