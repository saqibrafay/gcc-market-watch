import { useEffect, useMemo, useRef, useState } from "react";
import { useStrings, type Strings } from "../i18n";
import { fmtPrice, type Quote } from "../lib/data";
import { allExchanges, countries } from "../lib/markets";
import { href } from "../lib/route";
import { fold, wordsOf } from "../lib/text";
import ChangePill from "./ChangePill";
import Logo from "./Logo";

/** Search opens a page, puts something in a weighing pan, or strings a company on My pearls. */
export type PickFor = { kind: "go" } | { kind: "pan"; side: "left" | "right" } | { kind: "mine" };

type Item =
  | { kind: "market"; key: string; label: string; sub: string; to: string }
  | { kind: "company"; key: string; q: Quote; market: string; to: string };

const markets = new Map(allExchanges.map(({ exchange }) => [exchange.id, exchange]));

const marketItems = (t: Strings): Item[] => [
  { kind: "market", key: "m-gcc", label: t.allMarkets, sub: t.everyCompany, to: "#/" },
  ...allExchanges.map(
    ({ country, exchange }): Item => ({
      kind: "market",
      key: `m-${exchange.id}`,
      label: t.exchange(exchange),
      sub: t.country(country),
      to: href(country.code, exchange.id),
    }),
  ),
];

const countryItems = (t: Strings): Item[] => countries.map((c) => ({ kind: "market", key: `c-${c.code}`, label: t.everyCompanyIn(c), sub: "", to: c.code }));

/** Rank: exact ticker, ticker prefix, name prefix, word prefix, anywhere in the name, only in its sector or market. Lower is better; -1 = no match. */
function score(q: Quote, words: string[], t: Strings) {
  const sym = q.symbol.toLowerCase();
  const name = fold(t.name(q));
  const market = markets.get(q.exchange)!;
  const hay = fold(`${q.name} ${sym} ${q.nameAr ?? ""} ${q.sector} ${t.sector(q.sector)} ${market.short} ${t.market(market)}`);
  if (!words.every((w) => hay.includes(w))) return -1;
  const first = words[0]!;
  if (sym === first) return 0;
  if (sym.startsWith(first)) return 1;
  // Someone typing two words wants the company named with both.
  const named = fold(`${q.name} ${q.nameAr ?? ""} ${sym}`);
  if (!words.every((w) => named.includes(w))) return 5;
  if (name.startsWith(first)) return 2;
  if (name.split(/\s+/).some((w) => w.startsWith(first))) return 3;
  return 4;
}

/** Search every company and market. Opened with Ctrl/⌘ K or "/". */
export default function CommandPalette({
  mode,
  onClose,
  onPan,
  onMine,
  quotes,
}: {
  mode: PickFor | null;
  onClose: () => void;
  onPan: (side: "left" | "right", token: string) => void;
  onMine: (token: string) => void;
  quotes: Quote[];
}) {
  const t = useStrings();
  const open = mode !== null;
  const pan = mode?.kind === "pan" ? mode.side : null;
  const mine = mode?.kind === "mine";
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActive(0);
    const from = document.activeElement as HTMLElement | null;
    // Focus after the dialog has painted, and give it back afterwards.
    const id = requestAnimationFrame(() => input.current?.focus());
    return () => {
      cancelAnimationFrame(id);
      from?.focus?.({ preventScroll: true });
    };
  }, [open]);

  const items = useMemo<Item[]>(() => {
    const places = mine ? [] : pan ? countryItems(t) : marketItems(t);
    const words = wordsOf(query);
    const company = (q: Quote): Item => ({
      kind: "company",
      key: q.tvSymbol,
      q,
      market: t.market(markets.get(q.exchange)!),
      to: href(q.country, q.exchange, q.symbol),
    });
    if (words.length === 0) {
      const largest = [...quotes].sort((a, b) => (b.marketCapUsd ?? 0) - (a.marketCapUsd ?? 0)).slice(0, 6);
      return [...largest.map(company), ...places];
    }
    const found = places.filter(
      (m) => m.kind === "market" && words.every((w) => fold(`${m.label} ${m.sub}`).includes(w)),
    );
    const companies = quotes
      .map((q) => ({ q, s: score(q, words, t) }))
      .filter((x) => x.s >= 0)
      .sort((a, b) => a.s - b.s || (b.q.marketCapUsd ?? 0) - (a.q.marketCapUsd ?? 0))
      .slice(0, 40)
      .map((x) => company(x.q));
    return [...companies, ...found];
  }, [query, quotes, pan, mine, t]);

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    list.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  if (!open) return null;

  const go = (item: Item | undefined) => {
    if (!item) return;
    if (mine) item.kind === "company" && onMine(`${item.q.exchange}:${item.q.symbol}`);
    else if (pan) onPan(pan, item.kind === "company" ? `${item.q.exchange}:${item.q.symbol}` : item.to);
    else window.location.hash = item.to;
    onClose();
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") onClose();
    else if (e.key === "ArrowDown") setActive((a) => Math.min(a + 1, items.length - 1));
    else if (e.key === "ArrowUp") setActive((a) => Math.max(a - 1, 0));
    else if (e.key === "Enter") go(items[active]);
    else if (e.key === "Tab") input.current?.focus(); // the only thing to focus in here
    else return;
    e.preventDefault();
  };

  const firstMarket = items.findIndex((i) => i.kind === "market");

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-3 pt-[10vh]" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={mine ? t.addPearl : pan ? t.addToPan[pan] : t.searchLabel}
        className="pop-in w-full max-w-[620px] overflow-hidden rounded-2xl bg-surface text-ink"
        style={{ boxShadow: "var(--shadow-pop)" }}
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={onKey}
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0 text-dim" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
            <circle cx="9" cy="9" r="5.5" />
            <path d="m13.5 13.5 4 4" />
          </svg>
          <input
            ref={input}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={mine ? t.mineHint : pan ? t.panHint[pan] : t.searchHint(quotes.length)}
            aria-label={t.searchLabel}
            role="combobox"
            aria-expanded="true"
            aria-autocomplete="list"
            aria-controls="palette-list"
            aria-activedescendant={items[active] ? `palette-${active}` : undefined}
            className="h-14 w-full bg-transparent text-base outline-none placeholder:text-dim"
            autoComplete="off"
            spellCheck={false}
          />
          <kbd>Esc</kbd>
        </div>

        <ul ref={list} id="palette-list" role="listbox" className="max-h-[52vh] overflow-y-auto p-1.5">
          {items.length === 0 && (
            <li className="px-3 py-8 text-center text-sm text-mist">
              {t.noResults(query)}
            </li>
          )}
          {items.map((item, i) => (
            <li key={item.key} role="presentation">
              {i === 0 && item.kind === "company" && <Heading>{query ? t.results : t.largest}</Heading>}
              {i === firstMarket && <Heading>{pan ? t.wholeCountries : t.markets}</Heading>}
              <div
                id={`palette-${i}`}
                data-i={i}
                role="option"
                aria-selected={i === active}
                onMouseMove={() => setActive(i)}
                onClick={() => go(item)}
                className={`flex cursor-pointer items-center gap-3 rounded-md px-2.5 py-2 ${i === active ? "bg-raised" : ""}`}
              >
                {item.kind === "company" ? (
                  <>
                    <Logo q={item.q} size={24} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{t.name(item.q)}</p>
                      <p className="truncate text-xs text-dim">
                        <span className="num">{item.q.symbol}</span> · {item.market}
                      </p>
                    </div>
                    <span className="num text-sm text-mist">{fmtPrice(item.q.price)}</span>
                    <span className="flex w-[4.5rem] justify-end">
                      <ChangePill pct={item.q.changePct} />
                    </span>
                  </>
                ) : (
                  <>
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-raised text-dim" aria-hidden>
                      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M2 13V7M6 13V3M10 13V8M14 13V5" />
                      </svg>
                    </span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{item.label}</span>
                    <span className="truncate text-xs text-dim">{item.sub}</span>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-4 border-t border-line px-4 py-2 text-xs text-dim">
          <span><kbd>↑</kbd> <kbd>↓</kbd> {t.toMove}</span>
          <span><kbd>Enter</kbd> {pan || mine ? t.toAdd : t.toOpen}</span>
        </div>
      </div>
    </div>
  );
}

function Heading({ children }: { children: React.ReactNode }) {
  return <p className="px-2.5 pt-2.5 pb-1 text-xs font-medium text-dim">{children}</p>;
}
