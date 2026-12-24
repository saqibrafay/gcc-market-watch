import { useStrings } from "../i18n";
import type { Quote } from "../lib/data";
import { countries } from "../lib/markets";
import { ALL, MOVES, narrowed, passes, SIZES, sizeOf, moveOf, type Narrow } from "../lib/narrow";

type Option = { value: string; word: string; n: number };

/** Four menus over the company list. Each choice shows how many companies it would leave. */
export default function Filters({ quotes, value, onChange, markets }: { /** Already matching the typed search. */ quotes: Quote[]; value: Narrow; onChange: (n: Narrow) => void; /** Offer the market menu. */ markets: boolean }) {
  const t = useStrings();
  const tally = (key: keyof Narrow, of: (q: Quote) => (string | null)[]) => {
    const m = new Map<string, number>();
    for (const q of quotes) if (passes(q, value, key)) for (const v of of(q)) if (v) m.set(v, (m.get(v) ?? 0) + 1);
    return m;
  };
  const inMarket = tally("market", (q) => [q.exchange, q.country]);
  const inSector = tally("sector", (q) => [q.sector]);
  const inSize = tally("size", (q) => [sizeOf(q)]);
  const inMove = tally("move", (q) => [moveOf(q)]);
  // The chosen one stays on the menu even when nothing is left in it.
  const sectors = [...new Set([...inSector.keys(), ...(value.sector ? [value.sector] : [])])].sort((a, b) => t.sector(a).localeCompare(t.sector(b), t.code));

  const menu = (key: keyof Narrow, label: string, every: string, options: Option[], groups?: { name: string; options: Option[] }[]) => {
    const on = value[key] !== null;
    const item = (o: Option) => (
      <option key={o.value} className="bg-surface font-normal text-ink disabled:text-dim" value={o.value} disabled={o.n === 0 && value[key] !== o.value}>
        {t.withCount(o.word, o.n)}
      </option>
    );
    return (
      <span className="relative">
        <select
          aria-label={label}
          value={value[key] ?? ""}
          onChange={(e) => onChange({ ...value, [key]: e.target.value || null })}
          className={`h-10 w-full cursor-pointer appearance-none truncate rounded-full border text-ink ps-4 pe-9 text-[14px] sm:w-auto sm:max-w-[15rem] ${on ? "border-ink bg-raised font-medium" : "border-line bg-surface hover:bg-raised"}`}
        >
          <option value="" className="bg-surface font-normal text-ink">{every}</option>
          {options.map(item)}
          {groups?.map((g) => (
            <optgroup key={g.name} className="bg-surface text-ink" label={g.name}>
              {g.options.map(item)}
            </optgroup>
          ))}
        </select>
        <svg viewBox="0 0 12 12" className={`pointer-events-none absolute end-3.5 top-1/2 size-3 -translate-y-1/2 text-mist`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m2.5 4.5 3.5 3.5 3.5-3.5" />
        </svg>
      </span>
    );
  };

  return (
    <div role="group" aria-label={t.filterLabel} className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
      {markets &&
        menu("market", t.marketWord, t.everyMarket, [], countries.map((c) => ({
          name: t.country(c),
          options: [
            ...(c.exchanges.length > 1 ? [{ value: c.code, word: t.everyCompanyIn(c), n: inMarket.get(c.code) ?? 0 }] : []),
            ...c.exchanges.map((e) => ({ value: e.id, word: t.market(e), n: inMarket.get(e.id) ?? 0 })),
          ],
        })))}
      {menu("sector", t.cols.sector!, t.everySector, sectors.map((s) => ({ value: s, word: t.sector(s), n: inSector.get(s) ?? 0 })))}
      {menu("size", t.cols.marketCapUsd!, t.anySize, SIZES.map((s) => ({ value: s, word: t.sizes[s], n: inSize.get(s) ?? 0 })))}
      {menu("move", t.cols.changePct!, t.anyMove, MOVES.map((m) => ({ value: m, word: t.dayMoves[m], n: inMove.get(m) ?? 0 })))}
      {narrowed(value) && (
        <button type="button" className="ctl h-10 underline underline-offset-4 max-sm:col-span-2 max-sm:justify-self-start" onClick={() => onChange(ALL)}>
          {t.clearFilters}
        </button>
      )}
    </div>
  );
}
