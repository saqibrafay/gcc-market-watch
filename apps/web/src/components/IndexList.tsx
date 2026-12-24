import { useStrings } from "../i18n";
import { fmtPrice, type IndexQuote, type Quote } from "../lib/data";
import { indexedExchanges } from "../lib/markets";
import { href } from "../lib/route";
import { breadth, totalCapUsd, totalTradedUsd } from "../lib/stats";
import ChangePill from "./ChangePill";
import SplitBar from "./SplitBar";

/** Every market that has an index: its level and move, and how many of its companies went each way. */
export default function IndexList({ indices, quotes }: { indices: IndexQuote[]; quotes: Quote[] }) {
  const t = useStrings();
  const by = new Map(indices.map((i) => [i.exchange, i]));
  const rows = indexedExchanges.flatMap(({ country, exchange }) => {
    const index = by.get(exchange.id);
    const own = quotes.filter((q) => q.exchange === exchange.id);
    return index ? [{ country, exchange, index, own, b: breadth(own) }] : [];
  });
  const widest = Math.max(0.01, ...rows.map(({ b }) => Math.max(b.rose, b.fell) / (b.total || 1)));
  const th = "border-b border-line px-2 py-2 font-normal first:ps-0 last:pe-0";
  return (
    <table className="w-full text-[15px]">
      <thead className="text-[13px] text-mist">
        <tr>
          <th scope="col" className={`${th} text-start`}>{t.marketWord}</th>
          <th scope="col" className={`${th} text-end`}>{t.indexWord}</th>
          <th scope="col" className={`${th} text-end`}>{t.cols.changePct}</th>
          <th scope="col" className={`${th} hidden md:table-cell md:ps-8`}>
            <span className="grid grid-cols-2" dir="ltr">
              <span className="pe-3 text-end">{t.fellCol}</span>
              <span className="ps-3 text-start">{t.roseCol}</span>
            </span>
          </th>
          <th scope="col" className={`${th} hidden text-end md:table-cell`}>{t.unchangedAxis}</th>
          <th scope="col" className={`${th} hidden text-end lg:table-cell`}>{t.cols.marketCapUsd}</th>
          <th scope="col" className={`${th} hidden text-end lg:table-cell`}>{t.cols.traded}</th>
        </tr>
      </thead>
      {rows.map(({ country, exchange, index, own, b }) => (
        <tbody key={exchange.id} className="border-b border-line/60 last:border-b-0 hover:bg-raised/70">
          <tr>
            <th scope="row" className="py-2.5 pe-2 text-start font-normal">
              <a href={href(country.code, exchange.id)} className="font-medium hover:underline">
                {t.market(exchange)}
              </a>
              <span className="block text-[13px] text-dim">{t.indexOf(index.name, own.length)}</span>
            </th>
            <td className="num px-2 py-2.5 text-end">{fmtPrice(index.value)}</td>
            <td className="py-2.5 ps-2 text-end md:pe-2">
              <ChangePill pct={index.changePct} />
            </td>
            <td className="hidden w-[36%] py-2.5 ps-8 pe-2 md:table-cell">
              <SplitBar {...b} widest={widest} />
            </td>
            <td className="num hidden px-2 py-2.5 text-end text-mist md:table-cell">{b.flat}</td>
            <td className="num hidden px-2 py-2.5 text-end text-mist lg:table-cell">{t.usd(totalCapUsd(own))}</td>
            <td className="num hidden py-2.5 ps-2 text-end text-mist lg:table-cell">{t.usd(totalTradedUsd(own))}</td>
          </tr>
          {/* Phones have no room for the bar beside the figures, so it goes under them. */}
          <tr className="md:hidden">
            <td colSpan={3} className="pb-3">
              <SplitBar {...b} widest={widest} />
            </td>
          </tr>
        </tbody>
      ))}
    </table>
  );
}
