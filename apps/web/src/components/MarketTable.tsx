import { useState } from "react";
import { fmtPrice, fmtUsd, type Quote } from "../lib/data";
import ChangePill from "./ChangePill";

type SortKey = "name" | "sector" | "price" | "changePct" | "marketCapUsd";

type Props = {
  quotes: Quote[];
  selected: string | null;
  onSelect: (symbol: string) => void;
};

export default function MarketTable({ quotes, selected, onSelect }: Props) {
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "marketCapUsd", dir: -1 });

  const rows = [...quotes].sort((a, b) => {
    const va = a[sort.key] ?? -Infinity;
    const vb = b[sort.key] ?? -Infinity;
    return (va < vb ? -1 : va > vb ? 1 : 0) * sort.dir;
  });

  const th = (key: SortKey, label: string, right = false) => {
    const on = sort.key === key;
    const textKey = key === "name" || key === "sector";
    return (
      <th
        scope="col"
        aria-sort={on ? (sort.dir === 1 ? "ascending" : "descending") : "none"}
        className={`py-2 font-normal ${right ? "text-right" : "text-left"}`}
      >
        <button
          onClick={() => setSort({ key, dir: on ? (sort.dir === 1 ? -1 : 1) : textKey ? 1 : -1 })}
          className={`hover:text-pearl ${on ? "text-pearl" : ""}`}
        >
          {label}
          <span aria-hidden className="ml-1 inline-block w-2">
            {on ? (sort.dir === 1 ? "↑" : "↓") : ""}
          </span>
        </button>
      </th>
    );
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[600px] text-sm">
        <thead className="border-b border-line text-xs text-dim">
          <tr>
            {th("name", "Company")}
            {th("sector", "Sector")}
            {th("price", "Price", true)}
            {th("changePct", "Today", true)}
            {th("marketCapUsd", "Market cap", true)}
          </tr>
        </thead>
        <tbody>
          {rows.map((q) => (
            <tr
              key={q.tvSymbol}
              onClick={() => onSelect(q.symbol)}
              className={`cursor-pointer border-b border-line/60 last:border-b-0 hover:bg-raised/60 ${
                selected === q.symbol ? "bg-raised/60" : ""
              }`}
            >
              <td className="py-2.5 pr-3">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(q.symbol);
                  }}
                  className="text-left"
                >
                  <span className={selected === q.symbol ? "text-accent" : ""}>{q.name}</span>
                  <span className="ml-2 font-mono text-[11px] text-dim">{q.symbol}</span>
                </button>
              </td>
              <td className="py-2.5 pr-3 text-mist">{q.sector}</td>
              <td className="num py-2.5 text-right">{fmtPrice(q.price)}</td>
              <td className="py-2.5 text-right">
                <ChangePill pct={q.changePct} />
              </td>
              <td className="num py-2.5 text-right text-mist">{q.marketCapUsd ? fmtUsd(q.marketCapUsd) : "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
