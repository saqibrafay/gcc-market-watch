import { lazy, Suspense } from "react";
import Compare from "../components/Compare";
import StockDetails from "../components/StockDetails";
import { useStrings } from "../i18n";
import type { Quote } from "../lib/data";

const PriceChart = lazy(() => import("../components/PriceChart"));

export default function CompanyLedger({ q, quotes }: { q: Quote; quotes: Quote[] }) {
  const t = useStrings();
  return (
    <div className="space-y-16">
      <section aria-labelledby="candles">
        <h2 id="candles">{t.dayByDay(t.name(q))}</h2>
        <Suspense fallback={<div className="h-[410px] sm:h-[470px]" />}>
          <PriceChart key={q.tvSymbol} exchange={q.exchange} symbol={q.symbol} label={t.candleNote} />
        </Suspense>
      </section>
      <Compare q={q} quotes={quotes} />
      <StockDetails tvSymbol={q.tvSymbol} name={t.name(q)} />
    </div>
  );
}
