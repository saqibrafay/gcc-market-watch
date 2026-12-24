import { useStrings } from "../i18n";
import { fmtPrice, type IndexQuote, type Quote } from "../lib/data";
import { indexedExchanges } from "../lib/markets";
import { href } from "../lib/route";
import ChangePill from "./ChangePill";

/** Every market that has an index: its level, move and number of companies. */
export default function IndexList({ indices, quotes }: { indices: IndexQuote[]; quotes: Quote[] }) {
  const t = useStrings();
  const by = new Map(indices.map((i) => [i.exchange, i]));
  return (
    <table className="w-full text-[15px]">
      <thead className="sr-only">
        <tr>
          {t.indexCols.map((c) => (
            <th key={c} scope="col">
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {indexedExchanges.map(({ country, exchange }) => {
          const i = by.get(exchange.id);
          if (!i) return null;
          const n = quotes.filter((q) => q.exchange === exchange.id).length;
          return (
            <tr key={exchange.id} className="border-t border-line first:border-t-0">
              <th scope="row" className="py-2 pe-3 text-start font-normal">
                <a href={href(country.code, exchange.id)} className="font-medium hover:underline">
                  {t.market(exchange)}
                </a>
                <span className="block text-[13px] text-dim">
                  {t.indexOf(i.name, n)}
                </span>
              </th>
              <td className="num py-2 text-end">{fmtPrice(i.value)}</td>
              <td className="w-[6.5rem] py-2 text-end">
                <ChangePill pct={i.changePct} />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
