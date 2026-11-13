import { useRef } from "react";
import IndexPulse from "../components/IndexPulse";
import MarketHours from "../components/MarketHours";
import Movers from "../components/Movers";
import StatusPill from "../components/StatusPill";
import StockHeatmap from "../components/StockHeatmap";
import { useData, type IndicesFile, type QuotesFile } from "../lib/data";
import { allExchanges } from "../lib/markets";
import { href } from "../lib/route";

export default function Overview({ heatmapHeight }: { heatmapHeight: number }) {
  const quotes = useData<QuotesFile>("quotes.json");
  const indices = useData<IndicesFile>("indices.json");
  const heatmapRef = useRef<HTMLElement>(null);

  const quoteList = quotes.status === "ok" ? quotes.data.quotes : [];
  const live = new Set(quoteList.map((q) => q.exchange)).size;

  return (
    <>
      <section className="grid items-center gap-10 pt-12 pb-14 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:pt-20 lg:pb-20">
        <div>
          <StatusPill />
          <h1 className="mt-5 text-5xl leading-[1.02] font-bold tracking-[-0.045em] sm:text-6xl lg:text-7xl">
            Every Gulf market, on one screen.
          </h1>
          <p className="mt-5 max-w-[52ch] text-lg leading-relaxed text-mist">
            A free, open-source board for the Saudi, Dubai, Abu Dhabi, Qatar, Kuwait, Bahrain and
            Oman exchanges, plus Saudi's Nomu parallel market. No login and no paywall.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <button
              onClick={() => heatmapRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
              className="rounded-xl bg-accent px-5 py-2.5 font-semibold text-accent-ink shadow-[0_0_24px_-6px] shadow-accent/60 hover:brightness-110"
            >
              See today's heatmap
            </button>
            <a
              href={href("SA")}
              className="rounded-xl border border-line bg-surface px-5 py-2.5 font-semibold hover:bg-raised"
            >
              Open Saudi Arabia
            </a>
          </div>
        </div>
        <MarketHours />
      </section>

      <IndexPulse indices={indices.status === "ok" ? indices.data.indices : []} />

      <section ref={heatmapRef} aria-labelledby="hm-title" className="frame mt-4 scroll-mt-20">
        <div className="px-4 pt-3 pb-4">
          <h2 id="hm-title" className="text-lg font-semibold tracking-tight">
            Stock heatmap
          </h2>
          <p className="max-w-[70ch] text-sm text-mist">
            The largest {quoteList.length} companies on{" "}
            {live === allExchanges.length ? `all ${live}` : `${live} of ${allExchanges.length}`} Gulf markets.
            Select a tile to open its chart, or a group name to zoom in.
          </p>
        </div>
        {quotes.status === "ok" ? (
          <StockHeatmap
            quotes={quoteList}
            height={heatmapHeight}
            showSource
            onSelect={(q) => {
              window.location.hash = href(q.country, q.exchange, q.symbol);
            }}
          />
        ) : (
          <div className="grid place-items-center text-sm text-dim" style={{ height: heatmapHeight }}>
            {quotes.status === "loading" ? "Loading heatmap…" : "No market data yet. Run npm run data to fetch it."}
          </div>
        )}
      </section>

      <section aria-label="Movers" className="frame hatch mt-4">
        <Movers quotes={quoteList} />
      </section>
    </>
  );
}
