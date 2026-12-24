import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ChangePill from "../components/ChangePill";
import Logo from "../components/Logo";
import { useStrings } from "../i18n";
import { fmtPct, useData, type Quote, type Replay as ReplayFile } from "../lib/data";
import { href } from "../lib/route";
import { createDrift, recent, since, valueAt, yearOf, type Drifter, type YearWeek } from "../pearls/drift";
import type { Region } from "../pearls/layout";
import { idOf, monthSize, replayView, shortName } from "../pearls/scenes";
import { YearStrand } from "../components/YearStrand";
import { Tally } from "./Rails";

/** Pixels of page per week: about one notch of a mouse wheel. */
const WEEK_PX = 96;
const NONE: Drifter[] = [];

/**
 * The year's prices, and which week is on show. The page is made a year tall and
 * the table stays put (see .year in index.css), so scrolling is the control.
 */
export function useReplay(on: boolean, quotes: Quote[], region: Region | null, { week: asked, follow }: { week: string | null; follow: string | null }, onWeek: (week: string | null) => void) {
  const t = useStrings();
  const file = useData<ReplayFile>(on ? "replay.json" : null);
  const weeks = file.status === "ok" ? file.data.weeks : null;
  const last = (weeks?.length ?? 1) - 1;
  const [week, setWeek] = useState(0);
  const frame = useRef<HTMLDivElement>(null);

  const drifters = useMemo<Drifter[]>(() => {
    if (file.status !== "ok") return NONE;
    return quotes.flatMap((q) => {
      const series = file.data.companies[idOf(q)];
      return series && q.marketCapUsd ? [{ id: idOf(q), weight: q.marketCapUsd, series }] : [];
    });
  }, [file, quotes]);
  // Room for the month above and the axis below.
  const inner = useMemo(() => {
    const head = region ? monthSize(region.w) + 12 : 0;
    return region && { ...region, y: region.y + head, h: region.h - head - 34 };
  }, [region]);
  const drift = useMemo(() => (inner && drifters.length ? createDrift(drifters, inner) : null), [drifters, inner]);

  /** Pixels of scrolling the pinned table lasts; none on screens too short to pin it. */
  const track = () => {
    const el = frame.current;
    return el ? el.offsetHeight - (el.firstElementChild as HTMLElement).offsetHeight : 0;
  };
  const seek = useCallback(
    (w: number) => {
      setWeek(w);
      const el = frame.current;
      const px = track();
      if (el && px > 0 && last > 0) window.scrollTo({ top: el.offsetTop + (w / last) * px, behavior: "instant" });
    },
    [last],
  );

  // The week in the address, unless this page is what put it there: a link to
  // one week opens on it, and a plain link goes back to the start.
  const wrote = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!on) wrote.current = undefined;
    if (!on || !weeks || asked === wrote.current) return;
    wrote.current = asked;
    seek(Math.max(0, asked ? weeks.indexOf(asked) : 0));
  }, [on, weeks, asked, seek]);

  useEffect(() => {
    if (!on || !weeks) return;
    const read = () => {
      const px = track();
      if (px > 0) setWeek(Math.round(Math.max(0, Math.min(1, (window.scrollY - frame.current!.offsetTop) / px)) * last));
    };
    window.addEventListener("scroll", read, { passive: true });
    return () => window.removeEventListener("scroll", read);
  }, [on, weeks, last]);

  // Work out the coming weeks between frames, so playing and scrubbing stay smooth.
  useEffect(() => {
    if (!drift) return;
    let id = 0;
    const work = () => {
      if (drift.ahead(last + 1)) id = window.setTimeout(work, 12);
    };
    id = window.setTimeout(work, 300);
    return () => clearTimeout(id);
  }, [drift, last]);

  const day = weeks?.[week];
  const dayOf = (w: number) => (weeks?.[w] ? new Date(weeks[w]).toLocaleDateString(t.locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) : "");
  // Once the scrolling rests: Safari refuses more than 100 address changes in 30 seconds.
  useEffect(() => {
    if (!on || !day) return;
    const id = setTimeout(() => {
      wrote.current = week === 0 ? null : day;
      onWeek(wrote.current);
    }, 400);
    return () => clearTimeout(id);
  }, [on, day, week, onWeek]);

  const names = useMemo(() => new Map(quotes.map((q) => [idOf(q), shortName(t.name(q))])), [quotes, t]);
  const year = useMemo(() => yearOf(drifters), [drifters]);
  const months = useMemo(() => (weeks ?? []).map((w) => new Date(w).toLocaleDateString(t.locale, { month: "short", timeZone: "UTC" })), [weeks, t]);
  const followed = follow ? drifters.find((d) => d.id === follow) : undefined;
  const q = followed && quotes.find((x) => idOf(x) === followed.id);
  const view = useMemo(() => {
    if (!on || !drift || !inner || !day) return null;
    const month = new Date(day).toLocaleDateString(t.locale, { month: "long", year: "numeric", timeZone: "UTC" });
    return replayView(drifters, drift.frame(week), names, week, month, inner, followed && q ? { d: followed, price: q.price, currency: q.currency } : undefined, months, t);
  }, [on, drift, inner, day, drifters, week, names, followed, q, months, t]);

  return {
    status: file.status,
    drifters,
    weeks,
    year,
    followed,
    view,
    week,
    last,
    seek,
    /** Goes on the element that wraps the table. */
    frame,
    frameProps: on ? { className: "year", style: { "--year": `${last * WEEK_PX}px` } as React.CSSProperties } : {},
    /** "6 June 2026" */
    day: dayOf(week),
    dayOf,
  };
}
export type Replay = ReturnType<typeof useReplay>;

export function ReplayHead({ r }: { r: Replay }) {
  const t = useStrings();
  return (
    <div className="space-y-4">
      <h1 className="!text-[clamp(1.7rem,1.2rem+1.3vw,2.4rem)]">{t.replayTitle}</h1>
      <p className="year-intro max-w-[38ch] text-pretty text-[#ffe9e4]">{r.status === "missing" ? t.replayMissing : r.followed ? t.followIntro : t.replayIntro}</p>
    </div>
  );
}

/** "Together they fell 0.8% this week. Saudi Aramco moved it most, −2.1%." */
function Told({ w, week, quotes }: { w: YearWeek; week: number; quotes: Quote[] }) {
  const t = useStrings();
  const q = w.mover && quotes.find((x) => idOf(x) === w.mover!.id);
  return <>{week === 0 || !q ? t.weekZero : t.weekTold(w.change, fmtPct(Math.abs(w.change)).replace("+", ""), t.name(q), fmtPct(w.mover!.change))}</>;
}

export function ReplayMore({ r, quotes, onFollow }: { r: Replay; quotes: Quote[]; onFollow: (id: string | null) => void }) {
  const t = useStrings();
  const now = r.year[r.week];
  if (!now) return null;
  const rose = r.drifters.filter((d) => recent(d, r.week) >= 0.005).length;
  const fell = r.drifters.filter((d) => recent(d, r.week) <= -0.005).length;
  const changes = r.year.map((w) => w.change);
  const best = changes.indexOf(Math.max(...changes));
  const worst = changes.indexOf(Math.min(...changes));
  const f = r.followed && quotes.find((q) => idOf(q) === r.followed!.id);
  return (
    <div className="space-y-3 lg:space-y-4" data-following={!!f || undefined}>
      <div>
        <p className="num font-display text-lg font-semibold">{t.weekEnding(r.day)}</p>
        {/* Room for two lines, so nothing below jumps as the words change. */}
        <p className="everyone num min-h-[2lh] max-w-[44ch] text-sm text-[#ffe9e4]">
          <Told w={now} week={r.week} quotes={quotes} />
        </p>
      </div>
      <YearStrand year={r.year} weeks={r.weeks ?? []} week={r.week} onSeek={r.seek} />
      <div className="pick roomy">
        {(
          [
            [best, t.bestWeek],
            [worst, t.worstWeek],
          ] as const
        ).map(([w, word]) => (
          <button key={word} type="button" aria-pressed={r.week === w} onClick={() => r.seek(w)}>
            {word}&nbsp;<bdi className="num">{fmtPct(changes[w]!)}</bdi>
          </button>
        ))}
      </div>
      <div className="everyone">
        <Tally rose={rose} fell={fell} flat={r.drifters.length - rose - fell} label={t.lastFourWeeks} />
      </div>
      {f && r.followed ? (
        <p className="num flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
          <span>{t.following(t.name(f), fmtPct(since(r.followed, r.week)))}</span>
          <a className="cloth-link" href={`${href(f.country, f.exchange, f.symbol)}?strand=1Y`}>
            {t.openCompany}
          </a>
          <button type="button" className="cloth-link" onClick={() => onFollow(null)}>
            {t.stopFollowing}
          </button>
          <span className="basis-full text-[#ffdcd5]">{t.putBack(window.matchMedia("(hover: none)").matches)}</span>
        </p>
      ) : (
        <p className="text-sm text-[#ffdcd5]">{t.followHint}</p>
      )}
    </div>
  );
}

export function ReplayLedger({ r, quotes, onFollow }: { r: Replay; quotes: Quote[]; onFollow: (id: string) => void }) {
  const t = useStrings();
  const { drifters, last } = r;
  const lists = useMemo(() => {
    const by = new Map(quotes.map((q) => [idOf(q), q]));
    const all = drifters.map((d) => ({ q: by.get(d.id)!, change: since(d, last) })).sort((a, b) => b.change - a.change);
    return [all.filter((x) => x.change > 0).slice(0, 10), all.filter((x) => x.change < 0).slice(-10).reverse()] as const;
  }, [drifters, quotes, last]);
  if (drifters.length === 0) return r.status === "loading" ? <p className="note">{t.loading}</p> : null;
  return (
    <div className="space-y-10">
      <div className="grid grid-cols-1 gap-x-14 gap-y-14 md:grid-cols-2">
        {lists.map((rows, i) => (
          <section key={i} aria-labelledby={`year-${i}`}>
            <h2 id={`year-${i}`} className="mb-2">
              {i === 0 ? t.roseMostYear : t.fellMostYear}
            </h2>
            <ol>
              {rows.map(({ q, change }) => (
                <li key={idOf(q)} className="flex items-center gap-3 border-t border-line first:border-t-0">
                  <a href={`${href(q.country, q.exchange, q.symbol)}?strand=1Y`} className="group flex min-w-0 flex-1 items-center gap-3 py-2">
                    <Logo q={q} size={26} />
                    <span className="min-w-0 flex-1 truncate font-medium group-hover:underline">{t.name(q)}</span>
                    <ChangePill pct={change} />
                  </a>
                  <button type="button" className="ctl border border-line" aria-label={t.followName(t.name(q))} onClick={() => onFollow(idOf(q))}>
                    {t.follow}
                  </button>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
      <p className="note max-w-[80ch]">
        {t.replayLeftOut(drifters.length, quotes.length - drifters.length)} {t.replayAssume}
      </p>
    </div>
  );
}

export function describeWeek(r: Replay, id: string, week: number) {
  const d = r.drifters.find((x) => x.id === id);
  if (!d || d.series[week] === undefined) return;
  return {
    day: r.dayOf(week),
    /** 1000 is the latest price. */
    close: d.series[week],
    change: week ? (d.series[week] / d.series[week - 1]! - 1) * 100 : 0,
    since: since(d, week),
    recent: recent(d, week),
    value: valueAt(d, week),
  };
}
