import { useMemo, useState } from "react";
import Copy from "../components/Copy";
import MarketTable from "../components/MarketTable";
import { useStrings } from "../i18n";
import { fmtPct, type Quote } from "../lib/data";
import { loadMine, mineHref, same, saveMine } from "../lib/mine";
import { href } from "../lib/route";
import { PERIODS, type Period } from "../lib/scale";
import { breadth } from "../lib/stats";
import type { Token } from "../lib/weigh";
import { idOf } from "../pearls/scenes";
import { Pick, Tally } from "./Rails";

/** The companies on the string: those in the address, or else the visitor's own. */
export function useMine(on: boolean, ids: Token[] | null, quotes: Quote[]) {
  const [saved, setSaved] = useState<Token[]>(loadMine);
  // A company page can add one too, so read again on arrival.
  const [was, setWas] = useState(on);
  if (was !== on) {
    setWas(on);
    if (on) setSaved(loadMine());
  }
  const shown = ids ?? saved;
  const mine = useMemo(() => {
    const by = new Map(quotes.map((q) => [idOf(q), q]));
    return [...new Set(shown)].flatMap((id) => by.get(id) ?? []);
  }, [shown, quotes]);
  const gone = quotes.length ? new Set(shown).size - mine.length : 0;
  const change = (next: Token[]) => {
    saveMine(next);
    setSaved(next);
    window.location.hash = mineHref(next);
  };
  return { ids: shown, quotes: mine, /** On the list but no longer in the data. */ gone, saved, change, /** Looking at a string that isn't the visitor's own. */ theirs: ids !== null && !same(ids, saved) };
}
export type Mine = ReturnType<typeof useMine>;

export function MineHead({ m, period, ready }: { m: Mine; period: Period; ready: boolean }) {
  const t = useStrings();
  const { get } = PERIODS[period];
  const known = m.quotes.flatMap((q) => get(q) ?? []);
  const mean = known.reduce((s, v) => s + v, 0) / known.length;
  return (
    <div className="space-y-4 lg:space-y-5">
      <h1>{m.theirs ? t.sharedTitle : t.mineTitle}</h1>
      {!ready ? null : m.quotes.length === 0 ? (
        <p className="max-w-[38ch] text-pretty text-[#ffe9e4]">{t.mineEmpty}</p>
      ) : (
        <>
          {known.length > 0 && <p className="num max-w-[38ch] text-lg text-pretty">{t.mineMean(known.length, fmtPct(mean), t.period[period].phrase)}</p>}
          <Tally {...breadth(m.quotes, get)} label={t.changes(t.period[period].phrase)} />
        </>
      )}
    </div>
  );
}

export function MineMore({ m, all, period, onPeriod, onAdd }: { m: Mine; all: Quote[]; period: Period; onPeriod: (p: Period) => void; onAdd: () => void }) {
  const t = useStrings();
  const empty = m.quotes.length === 0;
  return (
    <div className="space-y-4">
      {!empty && <Pick label={t.periodLabel} value={period} onChange={onPeriod} options={(Object.keys(PERIODS) as Period[]).map((k) => [k, t.period[k].short])} />}
      {!empty && (
        <ul className="flex max-h-[176px] lg:max-h-[min(264px,30vh)] flex-wrap gap-1.5 overflow-y-auto" aria-label={t.mineList}>
          {m.quotes.map((q) => (
            <li key={idOf(q)} className="flex max-w-full items-center rounded-full bg-black/25 ps-3 text-sm">
              <span className="truncate">{t.name(q)}</span>
              <button type="button" className="grid size-8 shrink-0 place-items-center rounded-full hover:bg-black/30" aria-label={t.takeOff(t.name(q))} onClick={() => m.change(m.ids.filter((x) => x !== idOf(q)))}>
                <svg viewBox="0 0 12 12" className="size-3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
                  <path d="m2.5 2.5 7 7m0-7-7 7" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}
      {m.gone > 0 && <p className="max-w-[40ch] text-sm text-pretty text-[#ffdcd5]">{t.mineGone(m.gone)}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={onAdd} className="h-11 rounded-full bg-[#fff6f3] px-5 text-[15px] font-semibold text-[#26070e]">
          {t.addPearl}
        </button>
        {empty && (
          <button
            type="button"
            className="h-11 rounded-full bg-black/30 px-5 text-[15px] hover:bg-black/45"
            onClick={() => m.change([...all].sort((a, b) => (b.marketCapUsd ?? 0) - (a.marketCapUsd ?? 0)).slice(0, 9).map(idOf))}
          >
            {t.startLargest}
          </button>
        )}
      </div>
      {!empty && (
        <p className="flex flex-wrap gap-x-5 gap-y-2">
          <Copy className="cloth-link" text={() => `${window.location.href.split("#")[0]}${mineHref(m.quotes.map(idOf))}`}>
            {t.copyLink}
          </Copy>
          {m.theirs && (
            <a className="cloth-link" href="#/mine">
              {t.backToMine}
            </a>
          )}
        </p>
      )}
      <p className="max-w-[40ch] text-sm text-pretty text-[#ffdcd5]">{m.theirs ? t.theirsNote : t.mineNote}</p>
    </div>
  );
}

export function MineLedger({ m }: { m: Mine }) {
  const t = useStrings();
  if (m.quotes.length === 0) return null;
  return (
    <section aria-labelledby="mine">
      <h2 id="mine" className="mb-3">
        {t.mineList}
      </h2>
      <MarketTable
        quotes={m.quotes}
        showMarket
        selected={null}
        onSelect={(q) => {
          window.location.hash = href(q.country, q.exchange, q.symbol);
        }}
      />
    </section>
  );
}
