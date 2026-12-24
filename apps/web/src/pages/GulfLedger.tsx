import IndexList from "../components/IndexList";
import MarketHours from "../components/MarketHours";
import Newcomers from "../components/Newcomers";
import MarketTable from "../components/MarketTable";
import Movers from "../components/Movers";
import SectorBars, { toSector } from "../components/SectorBars";
import { useStrings } from "../i18n";
import type { IndexQuote, Quote } from "../lib/data";
import { type Narrow } from "../lib/narrow";
import { href } from "../lib/route";

export default function GulfLedger({ quotes, indices, asOf, loading, narrow, onNarrow }: { quotes: Quote[]; indices: IndexQuote[]; asOf?: string; loading: boolean; narrow: Narrow; onNarrow: (n: Narrow) => void }) {
  const t = useStrings();
  if (quotes.length === 0) return <p className="note">{loading ? t.loading : t.noneYet}</p>;
  return (
    <div className="space-y-16">
      <section aria-labelledby="indices">
        <h2 id="indices">{t.indices}</h2>
        <p className="note mt-1 mb-2">{t.splitNote}</p>
        <IndexList indices={indices} quotes={quotes} />
      </section>
      <Movers quotes={quotes} />
      <SectorBars quotes={quotes} chosen={narrow.sector} onChoose={(sector) => onNarrow(toSector(narrow, sector))} />

      {asOf && <Newcomers quotes={quotes} asOf={asOf} />}

      <section aria-labelledby="all">
        <h2 id="all" className="mb-3">
          {t.allCompanies(quotes.length)}
        </h2>
        <MarketTable
          quotes={quotes}
          showMarket
          narrow={narrow}
          onNarrow={onNarrow}
          onSelect={(q) => {
            window.location.hash = href(q.country, q.exchange, q.symbol);
          }}
        />
      </section>

      <div className="grid grid-cols-1 gap-x-14 gap-y-14 lg:grid-cols-2">
        <MarketHours />
        <section aria-labelledby="why" className="max-w-[62ch]">
          <h2 id="why">{t.whyTitle}</h2>
          <div className="note mt-3 space-y-3 !text-[15px]">
            {t.why.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
