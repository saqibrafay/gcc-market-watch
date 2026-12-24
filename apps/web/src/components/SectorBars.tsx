import { useStrings } from "../i18n";
import type { Quote } from "../lib/data";
import { sectorPerformance } from "../lib/stats";
import ChangePill from "./ChangePill";

/** One bar per sector from a shared zero line, weighted by market cap: white to the right, black to the left. */
export default function SectorBars({ quotes }: { quotes: Quote[] }) {
  const t = useStrings();
  const rows = sectorPerformance(quotes);
  if (rows.length === 0) return <p className="note">{t.noSectors}</p>;
  const max = Math.max(0.5, ...rows.map((r) => Math.abs(r.changePct)));
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">{t.sectorCaption}</caption>
      <tbody>
        {rows.map((r) => {
          const up = r.changePct >= 0;
          return (
            <tr key={r.sector} title={t.inMarket(t.companies(r.count), t.usd(r.capUsd))}>
              <th scope="row" className="max-w-0 w-[46%] truncate py-[5px] pe-3 text-start font-normal">
                {t.sector(r.sector)}
              </th>
              <td className="py-[5px]">
                <div className="relative h-3.5" aria-hidden>
                  <div className="absolute inset-y-[-5px] left-1/2 w-px bg-line" />
                  <div
                    className={`absolute inset-y-0 border ${up ? "left-1/2 rounded-r-full" : "right-1/2 rounded-l-full"}`}
                    style={{
                      width: `${Math.max((Math.abs(r.changePct) / max) * 48, 0.8)}%`,
                      background: up ? "var(--rise)" : "var(--fall)",
                      borderColor: "var(--edge)",
                    }}
                  />
                </div>
              </td>
              <td className="w-[4.5rem] py-[5px] text-end">
                <ChangePill pct={r.changePct} ball={false} />
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
