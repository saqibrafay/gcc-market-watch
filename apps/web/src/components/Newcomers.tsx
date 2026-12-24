import { useStrings } from "../i18n";
import type { Quote } from "../lib/data";
import { allExchanges } from "../lib/markets";
import { href } from "../lib/route";
import ChangePill from "./ChangePill";
import Logo from "./Logo";

const YEAR = 366 * 86_400_000;

/** Companies that listed in the last year, newest first. They arrive with the data; nobody adds them. */
export default function Newcomers({ quotes, asOf }: { quotes: Quote[]; asOf: string }) {
  const t = useStrings();
  const since = new Date(Date.parse(asOf) - YEAR).toISOString().slice(0, 10);
  const rows = quotes.filter((q) => q.listedOn && q.listedOn >= since).sort((a, b) => b.listedOn!.localeCompare(a.listedOn!)).slice(0, 8);
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="new">
      <h2 id="new">{t.newTitle}</h2>
      <p className="note mt-1 mb-2">{t.newNote}</p>
      <ol className="grid grid-cols-1 gap-x-14 md:grid-cols-2">
        {rows.map((q) => (
          <li key={q.tvSymbol} className="border-t border-line">
            <a href={href(q.country, q.exchange, q.symbol)} className="group flex items-center gap-3 py-2">
              <Logo q={q} size={26} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium group-hover:underline">{t.name(q)}</span>
                <span className="num block text-xs text-dim">
                  {t.inMarket(new Date(q.listedOn!).toLocaleDateString(t.locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }), t.market(allExchanges.find((x) => x.exchange.id === q.exchange)!.exchange))}
                </span>
              </span>
              <ChangePill pct={q.changePct} />
            </a>
          </li>
        ))}
      </ol>
    </section>
  );
}
