import { useEffect, useState } from "react";
import SiteHeader from "./components/SiteHeader";
import { fmtWhen, useData, type QuotesFile } from "./lib/data";
import { useRoute } from "./lib/route";
import CountryPage from "./pages/CountryPage";
import Overview from "./pages/Overview";

function useHeatmapHeight() {
  const pick = () => (window.innerWidth < 640 ? 560 : window.innerWidth < 1024 ? 600 : 660);
  const [h, setH] = useState(pick);
  useEffect(() => {
    const on = () => setH(pick());
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return h;
}

export default function App() {
  const route = useRoute();
  const quotes = useData<QuotesFile>("quotes.json");
  const heatmapHeight = useHeatmapHeight();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [route.page, route.page === "country" ? route.country : ""]);

  return (
    <div className="min-h-screen">
      <SiteHeader route={route} />
      <main className="mx-auto max-w-[1240px] px-4 sm:px-6">
        {route.page === "overview" ? (
          <Overview heatmapHeight={heatmapHeight} />
        ) : (
          <CountryPage
            key={`${route.country}-${route.exchange}`}
            country={route.country}
            exchange={route.exchange}
            symbol={route.symbol}
          />
        )}
      </main>
      <footer className="mx-auto mt-14 max-w-[1240px] border-t border-line px-4 py-8 text-sm leading-relaxed text-dim sm:px-6">
        <p className="max-w-[78ch]">
          For information only, not financial advice. Prices come from TradingView's screener and
          past prices from Yahoo Finance, both unofficial. They are delayed about 15 minutes and may be
          wrong.
          {quotes.status === "ok" && ` Last fetched ${fmtWhen(quotes.data.asOf)} Riyadh time.`}
        </p>
        <p className="mt-2">
          Charts drawn with TradingView Lightweight Charts. Open source under the MIT licence.
        </p>
      </footer>
    </div>
  );
}
