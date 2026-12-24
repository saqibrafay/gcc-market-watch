import { useState, type ReactNode } from "react";
import ChangePill from "../components/ChangePill";
import Logo from "../components/Logo";
import StatusPill from "../components/StatusPill";
import { useStrings } from "../i18n";
import { fmtPct, fmtPrice, fmtWhen, type IndexQuote, type Loaded, type Quote } from "../lib/data";
import { sessions } from "../lib/hours";
import { addMine, loadMine, saveMine } from "../lib/mine";
import type { Country, Exchange } from "../lib/markets";
import { href, type Arrange } from "../lib/route";
import { PERIODS, type Period } from "../lib/scale";
import { breadth, totalCapUsd, valueTradedUsd } from "../lib/stats";
import { panCompanies, PRESETS, tokenLabel, verdict, weighHref, weightOf, type Token } from "../lib/weigh";
import { idOf, MIN_BEADS, STRANDS, type StrandRange } from "../pearls/scenes";

// The words and controls that sit on the cloth beside the pearls. Each page has
// a Head (above the pearls on a phone) and a More (below them).

type Status = "loading" | "empty" | "ok";

export function Pick<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="pick">
      {options.map(([v, text]) => (
        <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>
          {text}
        </button>
      ))}
    </div>
  );
}

/** How many rose, fell and stayed put, each beside its pearl. */
export function Tally({ rose, fell, flat, label }: { rose: number; fell: number; flat: number; label: string }) {
  const t = useStrings();
  return (
    <ul className="num flex flex-wrap gap-x-5 gap-y-1 text-[15px]" aria-label={label}>
      {(
        [
          ["up", rose, t.rose],
          ["down", fell, t.fell],
          ["flat", flat, t.unchanged],
        ] as const
      ).map(([kind, n, word]) => (
        <li key={kind} className="flex items-center gap-2">
          <span aria-hidden className={`ball ball-${kind} !size-4`} />
          <span>
            <span className="font-semibold">{n}</span> {word}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Arrangement and period, the same on the Gulf and market pages. */
function Choices({ options, arrange, onArrange, period, onPeriod }: Arranging & { options: [Arrange, string][] }) {
  const t = useStrings();
  return (
    <div className="space-y-2.5">
      <Pick label={t.arrange} value={arrange} onChange={onArrange} options={options} />
      <Pick label={t.periodLabel} value={period} onChange={onPeriod} options={(Object.keys(PERIODS) as Period[]).map((k) => [k, t.period[k].short])} />
    </div>
  );
}

type Arranging = { arrange: Arrange; onArrange: (a: Arrange) => void; period: Period; onPeriod: (p: Period) => void };

export function GulfHead({ quotes, status, period }: { quotes: Quote[]; status: Status; period: Period }) {
  const t = useStrings();
  const { phrase } = t.period[period];
  return (
    <div className="space-y-4 lg:space-y-5">
      <h1>{t.headline}</h1>
      {status === "empty" ? (
        <p className="max-w-[36ch]">
          {t.noPrices[0]}
          <code dir="ltr" className="font-semibold">
            npm run data
          </code>
          {t.noPrices[1]}
        </p>
      ) : (
        <>
          <p className="max-w-[38ch] text-pretty text-[#ffe9e4]">{t.intro(phrase)}</p>
          {status === "ok" && <Tally {...breadth(quotes, PERIODS[period].get)} label={t.changes(phrase)} />}
        </>
      )}
    </div>
  );
}

export function GulfMore({ asOf, ...arranging }: { asOf?: string } & Arranging) {
  const t = useStrings();
  return (
    <div className="space-y-4">
      <Choices
        {...arranging}
        options={[
          ["markets", t.byMarket],
          ["sectors", t.bySector],
          ["move", t.byMove],
        ]}
      />
      <p className="text-sm text-[#ffdcd5]">
        <StatusPill />. {asOf && t.pricesFrom(fmtWhen(asOf, t.locale))}
      </p>
    </div>
  );
}

function Back({ to, children }: { to: string; children: ReactNode }) {
  return (
    <a href={to} className="cloth-link inline-flex items-center gap-1.5 !no-underline hover:!underline">
      <svg viewBox="0 0 16 16" className="size-3.5 rtl:-scale-x-100" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M10 3 5 8l5 5" />
      </svg>
      {children}
    </a>
  );
}

export function MarketHead({
  country,
  exchange,
  quotes,
  index,
  status,
  period,
  unknown,
  stale,
}: {
  country: Country;
  exchange: Exchange;
  quotes: Quote[];
  index?: IndexQuote;
  status: Status;
  period: Period;
  /** Ticker in the address that no company here has. */
  unknown?: string | null;
  /** When these prices were fetched, if the last update failed. */
  stale?: string;
}) {
  const t = useStrings();
  return (
    <div className="space-y-5">
      <Back to="#/">{t.allMarkets}</Back>
      <div>
        <h1>{t.exchange(exchange)}</h1>
        {t.code === "en" && (
          <p lang="ar" dir="rtl" className="mt-1 text-left font-arabic text-2xl text-[#ffdcd5]">
            {country.nameAr}
          </p>
        )}
      </div>
      {unknown && <p className="max-w-[38ch] text-pretty">{t.unknownCompany(unknown)}</p>}
      {country.exchanges.length > 1 && (
        <nav aria-label={t.marketsOf(t.country(country))} className="pick">
          {country.exchanges.map((e) => (
            <a key={e.id} href={href(country.code, e.id)} aria-current={e.id === exchange.id ? "page" : undefined}>
              {t.market(e)}
            </a>
          ))}
        </nav>
      )}
      {status === "ok" && quotes.length === 0 ? (
        <p className="max-w-[38ch] text-pretty">
          {t.notFetched[0]}
          <a href={exchange.website} target="_blank" rel="noreferrer" className="underline underline-offset-4">
            {t.notFetched[1]}
          </a>
          {t.notFetched[2]}
        </p>
      ) : (
        <>
          {index && (
            <p className="num text-lg">
              {index.name} <span className="font-semibold">{fmtPrice(index.value)}</span>, {t.indexToday(fmtPct(index.changePct))}
            </p>
          )}
          {quotes.length > 0 && (
            <>
              <p className="max-w-[38ch] text-pretty text-[#ffe9e4]">
                {t.marketWorth(quotes.length, t.usd(totalCapUsd(quotes)))}{" "}
                <StatusPill sessions={sessions.filter((s) => s.exchange.id === exchange.id)} />.
              </p>
              {stale && <p className="max-w-[38ch] text-sm text-pretty text-[#ffdcd5]">{t.staleMarket(fmtWhen(stale, t.locale))}</p>}
              <Tally {...breadth(quotes, PERIODS[period].get)} label={t.changes(t.period[period].phrase)} />
            </>
          )}
        </>
      )}
    </div>
  );
}

export function MarketMore({ arrange, ...rest }: Arranging) {
  const t = useStrings();
  return (
    <Choices
      {...rest}
      arrange={arrange === "move" ? "move" : "sectors"}
      options={[
        ["sectors", t.bySector],
        ["move", t.byMove],
      ]}
    />
  );
}

type CompanyProps = {
  q: Quote;
  peers: Quote[];
  range: StrandRange;
  onRange: (r: StrandRange) => void;
  history: Loaded<unknown>["status"];
  days: number;
};

export function CompanyMore({ q, peers, range, onRange, history, days }: CompanyProps) {
  const t = useStrings();
  const rank = peers.filter((p) => (p.marketCapUsd ?? 0) > (q.marketCapUsd ?? 0)).length + 1;
  const strung = days >= MIN_BEADS;
  const id = idOf(q);
  const [mine, setMine] = useState(loadMine);
  const have = mine.includes(id);
  const rows: [string, ReactNode][] = [
    [t.oneWeek, <ChangePill pct={q.perfWeek} />],
    [t.oneMonth, <ChangePill pct={q.perfMonth} />],
    [t.thisYear, <ChangePill pct={q.perfYtd} />],
    [t.marketValue, q.marketCapUsd ? t.usd(q.marketCapUsd) : t.unknown],
    [t.rank, t.rankOf(rank, peers.length)],
    [t.tradedToday, q.volume ? t.usd(valueTradedUsd(q)) : t.nothing],
    ...(q.listedOn ? [[t.listedOn, new Date(q.listedOn).toLocaleDateString(t.locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })] as [string, ReactNode]] : []),
  ];
  return (
    <div className="space-y-4">
      <dl className="num text-[15px]">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-baseline justify-between gap-4 border-t border-white/20 py-[5px]">
            <dt className="text-[#ffdcd5]">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {history === "loading" ? null : strung ? (
        <div className="space-y-2.5">
          <Pick
            label={t.strandLength}
            value={range}
            onChange={onRange}
            options={(Object.keys(STRANDS) as StrandRange[]).map((k) => [k, t.strands[k]])}
          />
          <p className="max-w-[40ch] text-sm text-pretty text-[#ffdcd5]">
            {t.strandNote[STRANDS[range].each]}
          </p>
        </div>
      ) : (
        <p className="max-w-[40ch] text-sm text-pretty text-[#ffdcd5]">
          {t.collecting(MIN_BEADS, days)}
        </p>
      )}
      <p className="flex flex-wrap gap-x-5 gap-y-2">
        <button
          type="button"
          className="cloth-link"
          onClick={() => {
            const next = have ? mine.filter((x) => x !== id) : addMine(mine, id);
            saveMine(next);
            setMine(next);
          }}
        >
          {have ? t.offMine : t.toMine}
        </button>
        <a className="cloth-link" href={weighHref([id], [])}>
          {t.toScale}
        </a>
        <a className="cloth-link" href={`https://www.tradingview.com/symbols/${q.tvSymbol.replace(":", "-")}/`} target="_blank" rel="noreferrer">
          {t.onTradingView}
        </a>
      </p>
    </div>
  );
}

export function CompanyHead({ q, peers }: { q: Quote; peers: Quote[] }) {
  const t = useStrings();
  const other = t.code === "ar" ? q.name : q.nameAr;
  return (
    <div className="space-y-4">
      <Back to={href(q.country, q.exchange)}>{t.onThisMarket(peers.length)}</Back>
      <div className="flex items-start gap-3.5">
        <Logo q={q} size={44} />
        <div className="min-w-0">
          <h1 className="!text-[clamp(1.6rem,1.3rem+1vw,2.1rem)] break-words">{t.name(q)}</h1>
          {other && other !== t.name(q) && (
            <p className="mt-1 font-arabic text-lg text-[#ffdcd5]">
              <bdi lang={t.code === "ar" ? "en" : "ar"}>{other}</bdi>
            </p>
          )}
          <p className="num mt-1 text-sm text-[#ffdcd5]">
            {t.inMarket(q.symbol, t.sector(q.sector))}
          </p>
        </div>
      </div>
      <p className="num text-[2rem] leading-none font-semibold">
        {fmtPrice(q.price)} <bdi className="text-base font-normal">{q.currency}</bdi>
        <bdi className="ms-3 text-lg font-medium">{fmtPct(q.changePct)}</bdi>
      </p>
    </div>
  );
}

export function WeighHead({ quotes, left, right }: { quotes: Quote[]; left: Token[]; right: Token[] }) {
  const t = useStrings();
  if (quotes.length === 0) return <h1>{t.weighTitle}</h1>;
  return (
    <h1 className="!text-[clamp(1.5rem,1.1rem+0.9vw,1.9rem)] !leading-[1.18]" aria-live="polite">
      {verdict(left, right, quotes, t)}
    </h1>
  );
}

export function WeighMore({
  quotes,
  left,
  right,
  onChange,
  onAdd,
}: {
  quotes: Quote[];
  left: Token[];
  right: Token[];
  onChange: (left: Token[], right: Token[]) => void;
  onAdd: (side: "left" | "right") => void;
}) {
  const t = useStrings();
  const now = weighHref(left, right);
  return (
    <div className="space-y-5">
      {(["left", "right"] as const).map((side) => {
        const tokens = side === "left" ? left : right;
        const inPan = panCompanies(tokens, quotes);
        const set = (next: Token[]) => (side === "left" ? onChange(next, right) : onChange(left, next));
        return (
          <section key={side} aria-label={t.pan[side]}>
            <h2 className="num flex items-baseline justify-between text-[15px] font-semibold">
              <span>{t.pan[side]}</span>
              <span>{t.usd(weightOf(inPan))}</span>
            </h2>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {tokens.map((x) => (
                <li key={x} className="flex max-w-full items-center rounded-full bg-black/25 ps-3 text-sm">
                  <span className="truncate">{tokenLabel(x, quotes, t)}</span>
                  <button
                    type="button"
                    className="grid size-8 shrink-0 place-items-center rounded-full hover:bg-black/30"
                    aria-label={t.takeOff(tokenLabel(x, quotes, t))}
                    onClick={() => set(tokens.filter((y) => y !== x))}
                  >
                    <svg viewBox="0 0 12 12" className="size-3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
                      <path d="m2.5 2.5 7 7m0-7-7 7" />
                    </svg>
                  </button>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={() => onAdd(side)}
                  className="h-8 rounded-full border border-dashed border-white/55 px-3 text-sm hover:bg-black/25"
                >
                  {t.addTo[side]}
                </button>
              </li>
            </ul>
          </section>
        );
      })}
      <section aria-labelledby="try">
        <h2 id="try" className="text-[15px] font-semibold">
          {t.tryThese}
        </h2>
        <ul className="mt-1.5 space-y-1.5">
          {PRESETS.map((p, i) => ({ to: weighHref(p.left, p.right), title: t.presets[i] }))
            .filter((p) => p.to !== now)
            .map((p) => (
              <li key={p.to}>
                <a className="cloth-link" href={p.to}>
                  {p.title}
                </a>
              </li>
            ))}
        </ul>
      </section>
    </div>
  );
}
