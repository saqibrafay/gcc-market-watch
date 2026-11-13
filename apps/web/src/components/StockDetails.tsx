import TradingViewWidget from "./TradingViewWidget";

/**
 * Company information from TradingView's free widgets. These non-price widgets
 * work for every GCC exchange we tested (price widgets do not).
 */
export default function StockDetails({ tvSymbol, name }: { tvSymbol: string; name: string }) {
  const panels = [
    { key: "ta", widget: "technical-analysis", config: { symbol: tvSymbol, interval: "1D", showIntervalTabs: true } },
    { key: "fin", widget: "financials", config: { symbol: tvSymbol, displayMode: "regular" } },
    { key: "prof", widget: "symbol-profile", config: { symbol: tvSymbol } },
    { key: "news", widget: "timeline", config: { feedMode: "symbol", symbol: tvSymbol, displayMode: "regular" } },
  ];
  return (
    <section aria-labelledby="details" className="frame hatch mt-4">
      <div className="px-4 pt-3 pb-3">
        <h2 id="details" className="text-lg font-semibold tracking-tight">
          About {name}
        </h2>
        <p className="text-sm text-mist">Technical rating, financials, profile and news from TradingView.</p>
      </div>
      <div className="grid gap-2 lg:grid-cols-2">
        {panels.map((p) => (
          <div key={p.key} className="overflow-hidden rounded-2xl border border-line bg-[var(--tv-panel)]">
            <TradingViewWidget key={`${p.key}-${tvSymbol}`} widget={p.widget} height={400} config={p.config} />
          </div>
        ))}
      </div>
    </section>
  );
}
