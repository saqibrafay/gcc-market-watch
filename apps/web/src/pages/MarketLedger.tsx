import { lazy, Suspense } from "react";
import MarketTable from "../components/MarketTable";
import Movers from "../components/Movers";
import SectorBars, { toSector } from "../components/SectorBars";
import TradingViewWidget from "../components/TradingViewWidget";
import { useStrings } from "../i18n";
import { historyPath, useData, type Bar, type Quote } from "../lib/data";
import { marketWidgets, type Country, type Exchange } from "../lib/markets";
import { fmtTime, ownZone, readClock, sameClock } from "../lib/clock";
import { nextSession, sessions, useNow, useShut } from "../lib/hours";
import { type Narrow } from "../lib/narrow";
import { href } from "../lib/route";

const PriceChart = lazy(() => import("../components/PriceChart"));

/** The index chart appears once this many trading days have been collected. */
const INDEX_MIN_DAYS = 20;

/** The same hours on the visitor's clock, when it differs from the market's. */
function InYourTime({ id }: { id: string }) {
  const now = useNow();
  const t = useStrings();
  const s = sessions.find((x) => x.exchange.id === id)!;
  const { opens, closes } = nextSession(s, now, useShut(now));
  const zone = ownZone();
  if (sameClock(opens, zone, s.exchange.timezone)) return null;
  const before = readClock(opens, zone).date < readClock(opens, s.exchange.timezone).date;
  const style = { zone, locale: t.locale };
  return <>{t.yourHours(fmtTime(opens, style), fmtTime(closes, style), before)} </>;
}

export default function MarketLedger({ country, exchange, quotes, loading, narrow, onNarrow }: { country: Country; exchange: Exchange; quotes: Quote[]; loading: boolean; narrow: Narrow; onNarrow: (n: Narrow) => void }) {
  const t = useStrings();
  const history = useData<Bar[]>(exchange.index ? historyPath(exchange.id, null) : null);
  const indexReady = history.status === "ok" && history.data.length >= INDEX_MIN_DAYS;
  const widget = marketWidgets[country.code];
  return (
    <div className="space-y-16">
      <p className="note">
        {t.trades(t.exchange(exchange), t.days(exchange.tradingDays), exchange.hours.open, exchange.hours.close)} <InYourTime id={exchange.id} />
        <a href={exchange.website} target="_blank" rel="noreferrer" className="text-accent underline underline-offset-4">
          {t.visitExchange}
        </a>
      </p>

      {quotes.length === 0 && loading && <p className="note">{t.loading}</p>}
      {quotes.length > 0 && (
        <>
          {quotes.length > 6 && (
            <>
              <Movers quotes={quotes} showMarket={false} />
              <SectorBars quotes={quotes} chosen={narrow.sector} onChoose={(sector) => onNarrow(toSector(narrow, sector))} />
            </>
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
              narrow={narrow}
              onNarrow={onNarrow}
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
    </div>
  );
}
