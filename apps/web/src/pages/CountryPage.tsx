import { useMemo } from "react";
import ChangePill from "../components/ChangePill";
import MarketTable from "../components/MarketTable";
import PriceChart from "../components/PriceChart";
import StatusPill from "../components/StatusPill";
import StockHeatmap from "../components/StockHeatmap";
import StockDetails from "../components/StockDetails";
import TradingViewWidget from "../components/TradingViewWidget";
import {
  fmtPrice,
  historyPath,
  useData,
  type Bar,
  type IndicesFile,
  type QuotesFile,
} from "../lib/data";
import { sessions } from "../lib/hours";
import { countryByCode, marketWidgets } from "../lib/markets";
import { href } from "../lib/route";

type Props = { country: string; exchange: string; symbol: string | null };

/** Index charts appear once this many trading days have been collected. */
const INDEX_MIN_DAYS = 20;

export default function CountryPage({ country: cc, exchange: exId, symbol }: Props) {
  const country = countryByCode(cc)!;
  const exchange = country.exchanges.find((e) => e.id === exId)!;
  const quotes = useData<QuotesFile>("quotes.json");
  const indices = useData<IndicesFile>("indices.json");

  const idx = indices.status === "ok" ? indices.data.indices.find((i) => i.exchange === exId) : undefined;
  const idxPoints = idx ? idx.value - idx.value / (1 + idx.changePct / 100) : 0;
  const exQuotes = quotes.status === "ok" ? quotes.data.quotes.filter((q) => q.exchange === exId) : [];
  const session = useMemo(() => sessions.filter((s) => s.exchange.id === exId), [exId]);

  // Index history is collected one trading day at a time. Until there is
  // enough of it, chart the largest company instead.
  const indexHistory = useData<Bar[]>(historyPath(exId, null));
  const indexDays = indexHistory.status === "ok" ? indexHistory.data.length : 0;
  const indexReady = indexDays >= INDEX_MIN_DAYS;
  const largest = [...exQuotes].sort((a, b) => (b.marketCapUsd ?? 0) - (a.marketCapUsd ?? 0))[0];
  const chartSymbol = symbol ?? (indexReady || indexHistory.status === "loading" ? null : (largest?.symbol ?? null));
  const selected = chartSymbol ? exQuotes.find((q) => q.symbol === chartSymbol) : undefined;

  const select = (sym: string | null) => {
    window.location.hash = href(cc, exId, sym);
  };

  const noData = quotes.status !== "loading" && exQuotes.length === 0;

  return (
    <>
      <section className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6 pt-10 pb-8 lg:pt-14">
        <div>
          <StatusPill sessions={session} />
          <h1 className="mt-4 text-5xl leading-none font-bold tracking-[-0.04em] sm:text-6xl">
            {country.name}
            <span lang="ar" dir="rtl" className="ml-4 font-arabic text-3xl font-medium tracking-normal text-dim">
              {country.nameAr}
            </span>
          </h1>
          <p className="mt-3 text-mist">
            {exchange.name}. Trades {exchange.tradingDays.replace("-", " to ")}, {exchange.hours.open} to{" "}
            {exchange.hours.close} local time.{" "}
            <a href={exchange.website} target="_blank" rel="noreferrer" className="text-accent hover:underline">
              Exchange website
            </a>
          </p>
          {country.exchanges.length > 1 && (
            <div role="group" aria-label="Exchange" className="mt-5 inline-flex rounded-xl border border-line bg-frame p-1">
              {country.exchanges.map((e) => (
                <a
                  key={e.id}
                  href={href(cc, e.id)}
                  aria-current={e.id === exId ? "page" : undefined}
                  className={`rounded-lg px-4 py-1.5 text-sm font-medium ${
                    e.id === exId ? "bg-raised text-pearl" : "text-mist hover:text-pearl"
                  }`}
                >
                  {e.short}
                </a>
              ))}
            </div>
          )}
        </div>

        {idx && (
          <div className="frame hatch min-w-[17rem]">
            <div className="card px-5 py-4">
              <div className="flex items-baseline justify-between gap-6">
                <span className="text-sm font-medium">{exchange.index.name}</span>
                <span className="font-mono text-[11px] text-dim">{exchange.index.tvSymbol}</span>
              </div>
              <p className="num mt-2 text-4xl font-bold tracking-tight">{fmtPrice(idx.value)}</p>
              <div className="mt-2 flex items-center gap-2">
                <ChangePill pct={idx.changePct} size="md" />
                <span className="num text-sm text-dim">
                  {idxPoints >= 0 ? "+" : "−"}
                  {Math.abs(idxPoints).toFixed(2)} pts today
                </span>
              </div>
            </div>
          </div>
        )}
      </section>

      {noData ? (
        <div className="frame hatch">
          <div className="card px-6 py-14 text-center">
            <p className="text-xl font-semibold tracking-tight">No prices for {exchange.name} in the latest update</p>
            <p className="mx-auto mt-2 max-w-[56ch] text-sm text-mist">
              The last data run couldn't fetch this exchange. It retries about every 15 minutes during
              trading hours. Prices are also on the{" "}
              <a href={exchange.website} target="_blank" rel="noreferrer" className="text-accent hover:underline">
                exchange's own website
              </a>
              .
            </p>
          </div>
        </div>
      ) : (
        <>
          <div className="frame">
            <section className="card p-5">
              <div className="mb-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <div className="flex min-w-0 items-baseline gap-3">
                  <h2 className="truncate text-xl font-semibold tracking-tight">
                    {selected ? selected.name : `${exchange.index.name} index`}
                  </h2>
                  {selected && <span className="font-mono text-xs text-dim">{selected.symbol}</span>}
                </div>
                {selected && (
                  <div className="flex items-center gap-2">
                    <span className="num text-xl font-bold tracking-tight">
                      {fmtPrice(selected.price)}
                      <span className="ml-1 text-xs font-medium text-dim">{selected.currency}</span>
                    </span>
                    <ChangePill pct={selected.changePct} size="md" />
                  </div>
                )}
              </div>
              {!symbol && selected && (
                <p className="mb-2 text-sm text-mist">
                  Showing the largest company. The {exchange.index.name} index chart appears once we have
                  collected {INDEX_MIN_DAYS} trading days of it ({indexDays} so far).
                </p>
              )}
              <PriceChart
                key={`${exId}-${chartSymbol ?? "index"}`}
                exchange={exId}
                symbol={chartSymbol}
                label={selected ? `${selected.sector}, daily candles with volume` : "Daily close"}
              />
              {symbol && indexReady && (
                <button onClick={() => select(null)} className="mt-2 text-sm text-accent hover:underline">
                  Show the {exchange.index.name} index
                </button>
              )}
            </section>

          </div>

          <section aria-labelledby="sector-map" className="frame mt-4">
            <div className="px-4 pt-3 pb-4">
              <h2 id="sector-map" className="text-lg font-semibold tracking-tight">
                {exchange.short} heatmap
              </h2>
              <p className="text-sm text-mist">Select a tile to chart that company.</p>
            </div>
            <StockHeatmap
              quotes={exQuotes}
              height={520}
              selected={chartSymbol ?? undefined}
              onSelect={(q) => {
                select(q.symbol);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          </section>

          <section aria-labelledby="stocks" className="frame mt-4">
            <div className="px-4 pt-3 pb-3">
              <h2 id="stocks" className="text-lg font-semibold tracking-tight">
                Largest {exQuotes.length} companies
              </h2>
              <p className="text-sm text-mist">By market cap. Select one to chart it.</p>
            </div>
            <div className="card px-5 py-2">
              <MarketTable quotes={exQuotes} selected={chartSymbol} onSelect={select} />
            </div>
          </section>

          {selected && <StockDetails tvSymbol={selected.tvSymbol} name={selected.name} />}
        </>
      )}

      {marketWidgets[cc] && (
        <section aria-labelledby="whole-market" className="frame hatch mt-4">
          <div className="px-4 pt-3 pb-3">
            <h2 id="whole-market" className="text-lg font-semibold tracking-tight">
              {marketWidgets[cc].title}
            </h2>
            <p className="text-sm text-mist">From TradingView, beyond the largest companies above.</p>
          </div>
          <div className="overflow-hidden rounded-2xl border border-line bg-[var(--tv-panel)]">
            <TradingViewWidget widget={marketWidgets[cc].widget} height={560} config={marketWidgets[cc].config} />
          </div>
        </section>
      )}
    </>
  );
}
