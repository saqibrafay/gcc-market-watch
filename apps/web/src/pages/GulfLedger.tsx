import Embed from "../components/Embed";
import IndexList from "../components/IndexList";
import MarketHours from "../components/MarketHours";
import Newcomers from "../components/Newcomers";
import MarketTable from "../components/MarketTable";
import Movers from "../components/Movers";
import SectorBars from "../components/SectorBars";
import { useStrings } from "../i18n";
import type { IndexQuote, Quote } from "../lib/data";
import { href } from "../lib/route";

export default function GulfLedger({ quotes, indices, asOf, loading }: { quotes: Quote[]; indices: IndexQuote[]; asOf?: string; loading: boolean }) {
  const t = useStrings();
  if (quotes.length === 0) return <p className="note">{loading ? t.loading : t.noneYet}</p>;
  return (
    <div className="space-y-16">
      <div className="grid grid-cols-1 gap-x-14 gap-y-14 md:grid-cols-2 xl:grid-cols-3">
        <section aria-labelledby="indices">
          <h2 id="indices" className="mb-2">
            {t.indices}
          </h2>
          <IndexList indices={indices} quotes={quotes} />
        </section>
        <Movers quotes={quotes} rows={8} />
        <section aria-labelledby="sectors" className="md:col-span-2 xl:col-span-1">
          <h2 id="sectors" className="mb-2">
            {t.sectorsToday}
          </h2>
          <SectorBars quotes={quotes} />
        </section>
      </div>

      {asOf && <Newcomers quotes={quotes} asOf={asOf} />}

      <section aria-labelledby="all">
        <h2 id="all" className="mb-3">
          {t.allCompanies(quotes.length)}
        </h2>
        <MarketTable
          quotes={quotes}
          showMarket
          selected={null}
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

      <Embed card="gulf" name={t.pictureTitle} />
    </div>
  );
}
