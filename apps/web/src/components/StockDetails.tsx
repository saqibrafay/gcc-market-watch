import { useStrings } from "../i18n";
import TradingViewWidget from "./TradingViewWidget";

/**
 * Company information from TradingView's free widgets. These non-price widgets
 * work for every GCC exchange we tested (price widgets do not).
 */
export default function StockDetails({ tvSymbol, name }: { tvSymbol: string; name: string }) {
  const t = useStrings();
  const panels = [
    { key: "ta", widget: "technical-analysis", config: { symbol: tvSymbol, interval: "1D", showIntervalTabs: true } },
    { key: "fin", widget: "financials", config: { symbol: tvSymbol, displayMode: "regular" } },
    { key: "prof", widget: "symbol-profile", config: { symbol: tvSymbol } },
    { key: "news", widget: "timeline", config: { feedMode: "symbol", symbol: tvSymbol, displayMode: "regular" } },
  ];
  return (
    <section aria-labelledby="details">
      <h2 id="details">{t.about(name)}</h2>
      <p className="note mt-1 mb-4">{t.aboutNote}</p>
      <div className="grid gap-px overflow-hidden rounded-lg border border-line bg-line lg:grid-cols-2">
        {panels.map((p) => (
          <div key={p.key} className="overflow-hidden bg-[var(--tv-panel)]">
            <TradingViewWidget key={`${p.key}-${tvSymbol}`} widget={p.widget} height={400} config={p.config} />
          </div>
        ))}
      </div>
    </section>
  );
}
