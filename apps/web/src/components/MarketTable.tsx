import { useEffect, useMemo, useRef, useState } from "react";
import { useStrings } from "../i18n";
import { fmtPrice, type Quote } from "../lib/data";
import { allExchanges } from "../lib/markets";
import { ALL, narrowed, passes, type Narrow } from "../lib/narrow";
import { valueTradedUsd } from "../lib/stats";
import { fold, wordsOf } from "../lib/text";
import ChangePill from "./ChangePill";
import Filters from "./Filters";
import Logo from "./Logo";

type SortKey = "name" | "sector" | "price" | "changePct" | "perfWeek" | "perfMonth" | "perfYtd" | "marketCapUsd" | "traded";

const COLUMNS: { key: SortKey; text?: boolean; hide?: string }[] = [
  { key: "name", text: true },
  { key: "sector", text: true, hide: "hidden md:table-cell" },
  { key: "price" },
  { key: "changePct" },
  { key: "perfWeek", hide: "hidden sm:table-cell" },
  { key: "perfMonth", hide: "hidden sm:table-cell" },
  { key: "perfYtd", hide: "hidden lg:table-cell" },
  { key: "marketCapUsd", hide: "hidden md:table-cell" },
  { key: "traded", hide: "hidden xl:table-cell" },
];

const PAGE = 25;
/** A list this short needs no search or filters. */
const FEW = 8;
const markets = new Map(allExchanges.map(({ exchange }) => [exchange.id, exchange]));

type Props = { quotes: Quote[]; /** The menus; left out, there are none. */ narrow?: Narrow; onNarrow?: (n: Narrow) => void; onSelect: (q: Quote) => void; /** Name each company's market, for lists that span several. */ showMarket?: boolean };

/** Every company in a market: search by typing, narrow by menu, sort by any column. */
export default function MarketTable({ quotes, narrow = ALL, onNarrow, onSelect, showMarket = false }: Props) {
  const t = useStrings();
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "marketCapUsd", dir: -1 });
  const [filter, setFilter] = useState("");
  const [shown, setShown] = useState(PAGE);

  const box = useRef<HTMLDivElement>(null);

  // Coming back from a company, or by a link with filters, lands on the list they were for.
  useEffect(() => {
    if (narrowed(narrow)) box.current?.parentElement?.scrollIntoView({ block: "start", behavior: "instant" });
    // Only on arriving.
  }, []);
  useEffect(() => setShown(PAGE), [narrow, filter]);

  const found = useMemo(() => {
    const words = wordsOf(filter);
    if (words.length === 0) return quotes;
    return quotes.filter((q) => {
      const m = markets.get(q.exchange)!;
      const hay = fold(`${q.name} ${q.symbol} ${q.sector} ${t.sector(q.sector)} ${q.nameAr ?? ""} ${m.short} ${t.market(m)}`);
      return words.every((w) => hay.includes(w));
    });
  }, [quotes, filter, t]);

  const rows = useMemo(() => {
    const value = (q: Quote): string | number =>
      sort.key === "traded"
        ? valueTradedUsd(q)
        : sort.key === "name"
          ? t.name(q)
          : sort.key === "sector"
            ? t.sector(q.sector)
            : (q[sort.key] ?? -Infinity);
    return found
      .filter((q) => passes(q, narrow))
      .sort((a, b) => {
        const va = value(a);
        const vb = value(b);
        if (typeof va === "string") return va.localeCompare(String(vb), t.code) * sort.dir;
        return (va < (vb as number) ? -1 : va > (vb as number) ? 1 : 0) * sort.dir;
      });
  }, [found, narrow, sort, t]);

  const visible = rows.slice(0, shown);

  return (
    <div ref={box}>
      <div className={quotes.length > FEW || narrowed(narrow) ? "flex flex-wrap items-center gap-x-3 gap-y-2 pb-3" : "hidden"}>
        <label className="flex h-10 min-w-0 basis-full items-center gap-2.5 rounded-full border border-line px-4 focus-within:border-accent sm:basis-72">
          <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 shrink-0 text-dim" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <circle cx="9" cy="9" r="5.5" />
            <path d="m13.5 13.5 4 4" />
          </svg>
          <input
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value);
            }}
            placeholder={t.filter}
            aria-label={t.filterLabel}
            className="w-full min-w-0 bg-transparent text-[15px] outline-none placeholder:text-dim"
          />
        </label>
        {onNarrow && <Filters quotes={found} value={narrow} onChange={onNarrow} markets={showMarket} />}
        <p className="num ms-auto text-sm text-mist" aria-live="polite">
          {rows.length === quotes.length ? t.companies(quotes.length) : t.shownOf(rows.length, quotes.length)}
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-[13px] text-mist">
              {COLUMNS.map((c) => {
                const on = sort.key === c.key;
                return (
                  <th
                    key={c.key}
                    scope="col"
                    title={t.colTitles[c.key]}
                    aria-sort={on ? (sort.dir === 1 ? "ascending" : "descending") : "none"}
                    className={`border-b border-line px-2 py-2 font-normal first:ps-0 last:pe-0  ${
                      c.text ? "text-start" : "text-end"
                    } ${c.hide ?? ""}`}
                  >
                    <button
                      onClick={() => setSort({ key: c.key, dir: on ? (sort.dir === 1 ? -1 : 1) : c.text ? 1 : -1 })}
                      className={`whitespace-nowrap hover:text-ink ${on ? "text-ink" : ""}`}
                    >
                      {t.cols[c.key]}
                      <span aria-hidden className="inline-block w-3 text-accent">
                        {on ? (sort.dir === 1 ? "↑" : "↓") : ""}
                      </span>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visible.map((q) => {
              return (
                <tr
                  key={q.tvSymbol}
                  onClick={() => onSelect(q)}
                  className="cursor-pointer border-b border-line/60 last:border-b-0 hover:bg-raised/70"
                >
                  <td className="relative w-full max-w-0 py-[7px] pe-2 sm:w-[34%]">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelect(q);
                      }}
                      className="flex w-full items-center gap-2.5 text-start"
                    >
                      <Logo q={q} size={28} />
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{t.name(q)}</span>
                        <span className="num block truncate text-[13px] text-dim">
                          {q.symbol}
                          {showMarket && ` · ${t.market(markets.get(q.exchange)!)}`}
                        </span>
                      </span>
                    </button>
                  </td>
                  <td className="hidden max-w-0 w-[16%] truncate px-2 py-[7px] text-mist md:table-cell">{t.sector(q.sector)}</td>
                  <td className="num px-2 py-[7px] text-end">{fmtPrice(q.price)}</td>
                  <td className="px-2 py-[7px] text-end">
                    <ChangePill pct={q.changePct} />
                  </td>
                  <td className="hidden px-2 py-[7px] text-end sm:table-cell">
                    <ChangePill pct={q.perfWeek} ball={false} />
                  </td>
                  <td className="hidden px-2 py-[7px] text-end sm:table-cell">
                    <ChangePill pct={q.perfMonth} ball={false} />
                  </td>
                  <td className="hidden px-2 py-[7px] text-end lg:table-cell">
                    <ChangePill pct={q.perfYtd} ball={false} />
                  </td>
                  <td className="num hidden px-2 py-[7px] text-end text-mist md:table-cell">
                    {q.marketCapUsd ? t.usd(q.marketCapUsd) : "–"}
                  </td>
                  <td className="num hidden py-[7px] ps-2 text-end text-mist xl:table-cell">
                    {q.volume ? t.usd(valueTradedUsd(q)) : "–"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {rows.length === 0 && (
        <div className="note space-y-3 py-10 text-center">
          <p>{filter ? t.noMatch(filter) : t.noneFit}</p>
          <button
            type="button"
            className="ctl border border-line"
            onClick={() => {
              setFilter("");
              onNarrow?.(ALL);
            }}
          >
            {t.clearFilters}
          </button>
        </div>
      )}
      {rows.length > shown && (
        <div className="flex gap-2 border-t border-line pt-4">
          <button onClick={() => setShown((s) => s + PAGE)} className="ctl border border-line">
            {t.showMore(Math.min(PAGE, rows.length - shown))}
          </button>
          <button onClick={() => setShown(rows.length)} className="ctl">
            {t.showAll(rows.length)}
          </button>
        </div>
      )}
    </div>
  );
}
