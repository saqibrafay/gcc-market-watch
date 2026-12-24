import { lazy, Suspense } from "react";
import Embed from "../components/Embed";
import MarketTable from "../components/MarketTable";
import Movers from "../components/Movers";
import SectorBars from "../components/SectorBars";
import TradingViewWidget from "../components/TradingViewWidget";
import { useStrings } from "../i18n";
import { historyPath, useData, type Bar, type Quote } from "../lib/data";
import { marketWidgets, type Country, type Exchange } from "../lib/markets";
import { href } from "../lib/route";

const PriceChart = lazy(() => import("../components/PriceChart"));

/** The index chart appears once this many trading days have been collected. */
const INDEX_MIN_DAYS = 20;

export default function MarketLedger({ country, exchange, quotes, loading }: { country: Country; exchange: Exchange; quotes: Quote[]; loading: boolean }) {
  const t = useStrings();
  const history = useData<Bar[]>(exchange.index ? historyPath(exchange.id, null) : null);
  const indexReady = history.status === "ok" && history.data.length >= INDEX_MIN_DAYS;
  const widget = marketWidgets[country.code];
  return (
    <div className="space-y-16">
      <p className="note">
        {t.trades(t.exchange(exchange), t.days(exchange.tradingDays), exchange.hours.open, exchange.hours.close)}{" "}
        <a href={exchange.website} target="_blank" rel="noreferrer" className="text-accent underline underline-offset-4">
          {t.visitExchange}
        </a>
      </p>

      {quotes.length === 0 && loading && <p className="note">{t.loading}</p>}
      {quotes.length > 0 && (
        <>
          {quotes.length > 6 && (
            <div className="!mt-10 grid grid-cols-1 gap-x-14 gap-y-14 md:grid-cols-2">
              <Movers quotes={quotes} rows={12} showMarket={false} />
              <section aria-labelledby="sectors">
                <h2 id="sectors" className="mb-2">
                  {t.sectorsToday}
                </h2>
                <SectorBars quotes={quotes} />
              </section>
            </div>
          )}
          {indexReady && exchange.index && (
            <section aria-labelledby="index-chart">
              <h2 id="index-chart">{t.indexChart(exchange.index.name)}</h2>
              <Suspense fallback={<div className="h-[410px] sm:h-[470px]" />}>
                <PriceChart exchange={exchange.id} symbol={null} label={t.dailyClose} />
              </Suspense>
            </section>
          )}
          <section aria-labelledby="all">
            <h2 id="all" className="mb-3">
              {t.allCompanies(quotes.length)}
            </h2>
            <MarketTable
              quotes={quotes}
              selected={null}
              onSelect={(q) => {
                window.location.hash = href(q.country, q.exchange, q.symbol);
              }}
            />
          </section>
        </>
      )}

      {widget && (
        <section aria-labelledby="live">
          <h2 id="live" className="mb-3">
            {t.liveFrom[country.code]}
          </h2>
          <div className="overflow-hidden rounded-lg border border-line bg-[var(--tv-panel)]">
            <TradingViewWidget widget={widget.widget} height={560} config={widget.config} />
          </div>
        </section>
      )}

      {quotes.length > 6 && <Embed card={exchange.id} name={t.exchange(exchange)} />}
    </div>
  );
}
