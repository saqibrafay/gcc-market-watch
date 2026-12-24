import { useCallback, useEffect, useMemo, useState } from "react";
import CommandPalette, { type PickFor } from "./components/CommandPalette";
import Logo from "./components/Logo";
import Sieves from "./components/Sieves";
import PricePreview from "./components/PricePreview";
import TopBar from "./components/TopBar";
import { useStrings } from "./i18n";
import { fmtPct, fmtPrice, historyPath, useData, type Bar, type IndicesFile, type Quote, type QuotesFile } from "./lib/data";
import { allExchanges } from "./lib/markets";
import { href, useAddress } from "./lib/route";
import { PERIODS } from "./lib/scale";
import { addMine } from "./lib/mine";
import { narrowed, type Narrow } from "./lib/narrow";
import { PRESETS, verdict, weighHref } from "./lib/weigh";
import type { Region } from "./pearls/layout";
import PearlTable from "./pearls/PearlTable";
import { companyView, idOf, mineView, moveView, pilesView, STRANDS, weighView, type View, weekOf } from "./pearls/scenes";
import CompanyLedger from "./pages/CompanyLedger";
import { CompanyHead, CompanyMore, GulfHead, GulfMore, MarketHead, MarketMore, WeighHead, WeighMore } from "./pages/Rails";
import GulfLedger from "./pages/GulfLedger";
import MarketLedger from "./pages/MarketLedger";
import { MineHead, MineLedger, MineMore, useMine } from "./pages/Mine";
import WeighLedger from "./pages/WeighLedger";
import { describeWeek, ReplayHead, ReplayLedger, ReplayMore, useReplay } from "./pages/Replay";

const NO_QUOTES: Quote[] = [];
const NO_INDICES: IndicesFile["indices"] = [];

/** One table, six arrangements. Changing page moves the same pearls. */
export default function App() {
  const t = useStrings();
  const { route, look, setLook } = useAddress();
  const { arrange, period, mesh, range } = look;
  const quotesFile = useData<QuotesFile>("quotes.json");
  const indicesFile = useData<IndicesFile>("indices.json");
  const quotes = quotesFile.status === "ok" ? quotesFile.data.quotes : NO_QUOTES;
  const indices = indicesFile.status === "ok" ? indicesFile.data.indices : NO_INDICES;
  const asOf = quotesFile.status === "ok" ? quotesFile.data.asOf : undefined;
  const loading = quotesFile.status === "loading";

  const [region, setRegion] = useState<Region | null>(null);
  const [search, setSearch] = useState<PickFor | null>(null);

  const onRegion = useCallback(
    (r: Region) => setRegion((old) => (old && old.x === r.x && old.y === r.y && old.w === r.w && old.h === r.h ? old : r)),
    [],
  );

  const byId = useMemo(() => new Map(quotes.map((q) => [idOf(q), q])), [quotes]);
  const market = route.page === "country" ? route.exchange : null;
  const marketQuotes = useMemo(() => (market ? quotes.filter((q) => q.exchange === market) : quotes), [quotes, market]);
  const company = route.page === "country" && route.symbol ? byId.get(`${route.exchange}:${route.symbol}`) : undefined;
  const kept = useMemo(() => (mesh ? marketQuotes.filter((q) => (q.marketCapUsd ?? 0) >= mesh) : marketQuotes), [marketQuotes, mesh]);

  const history = useData<Bar[]>(company ? historyPath(company.exchange, company.symbol) : null);
  const bars = history.status === "ok" ? history.data : null;

  // Opens on the first ready-made weighing.
  const pans =
    route.page !== "weigh" ? null : route.fresh ? PRESETS[0]! : { left: route.left, right: route.right };
  const panKey = pans ? `${pans.left.join("+")}/${pans.right.join("+")}` : "";

  const onNarrow = useCallback((narrow: Narrow) => setLook({ narrow }), [setLook]);

  const replaying = route.page === "replay";
  const onWeek = useCallback((week: string | null) => setLook({ week }), [setLook]);
  const replay = useReplay(replaying, quotes, region, look, onWeek);

  const onMine = route.page === "mine";
  const mine = useMine(onMine, onMine ? route.ids : null, quotes);

  const table = useMemo<View | null>(() => {
    if (replaying || !region || quotes.length === 0) return null;
    if (onMine) return mineView(mine.quotes, region, period, t);
    if (pans) return weighView(pans.left, pans.right, quotes, region, t);
    if (company) {
      if (history.status === "loading") return null;
      return companyView(company, bars, region, range, t);
    }
    if (arrange === "move") return moveView(kept, region, period, t);
    const p = PERIODS[period];
    if (arrange === "sectors" || market) {
      const m = new Map<string, Quote[]>();
      for (const q of kept) m.set(q.sector, [...(m.get(q.sector) ?? []), q]);
      const groups = [...m].map(([sector, qs]) => ({ key: sector, title: t.sector(sector), value: weighted(qs, p.get), quotes: qs }));
      return pilesView(groups, region, period, `sectors-${market ?? "all"}-${mesh}-${period}`, t);
    }
    const groups = allExchanges.map(({ country, exchange }) => {
      const qs = kept.filter((q) => q.exchange === exchange.id);
      const index = period === "d" ? indices.find((i) => i.exchange === exchange.id)?.changePct : undefined;
      return {
        key: exchange.id,
        title: t.market(exchange),
        value: index ?? (qs.length ? weighted(qs, p.get) : undefined),
        href: href(country.code, exchange.id),
        quotes: qs,
      };
    });
    return pilesView(groups, region, period, `markets-${mesh}-${period}`, t);
    // `pans` is rebuilt every render; panKey stands in for it.
  }, [region, quotes, panKey, company, bars, history.status, range, arrange, kept, period, market, mesh, indices, replaying, onMine, mine.quotes, t]);
  const view = replaying ? replay.view : table;

  useEffect(() => {
    // The replay scrolls itself to the week in its address, and a filtered list to itself.
    const listing = !company && (route.page === "overview" || route.page === "country");
    if (!(replaying && look.week) && !(listing && narrowed(look.narrow))) window.scrollTo({ top: 0 });
    // Only on arriving at a page, not whenever the week changes.
  }, [route.page, market, company?.symbol]);

  useEffect(() => {
    const at = allExchanges.find((x) => x.exchange.id === market)?.exchange;
    const place = company ? t.name(company) : at ? t.exchange(at) : replaying ? t.replayTitle : route.page === "weigh" ? t.weighTitle : onMine ? t.mineTitle : null;
    document.title = place ? `${place} | GCC Market Watch` : "GCC Market Watch";
  }, [company, market, route.page, replaying, onMine, t]);

  // Ctrl/⌘ K anywhere, or "/" when not typing, opens search.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName ?? "");
      if ((e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey)) || (e.key === "/" && !typing)) {
        e.preventDefault();
        setSearch({ kind: "go" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const touch = window.matchMedia("(hover: none)").matches;
  const describe = (id: string) => {
    const bead = view?.beads?.get(id);
    if (bead) {
      const day = (at: string) => new Date(at).toLocaleDateString(t.locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
      return (
        <>
          <p className="font-semibold">{bead.from === bead.to ? day(bead.from) : t.weekTo(day(bead.to))}</p>
          <p className="num mt-1">{t.closedAt(fmtPrice(bead.close), fmtPct(bead.change))}</p>
          {bead.volume > 0 && <p className="num">{t.sharesTraded(bead.volume.toLocaleString("en-US"))}</p>}
        </>
      );
    }
    const week = weekOf(id);
    const q = byId.get(week === null ? id.replace(/~2$/, "") : (look.follow ?? ""));
    if (!q) return null;
    const shown = pans || company ? "d" : period;
    const v = PERIODS[shown].get(q);
    const past = replaying ? describeWeek(replay, idOf(q), week ?? replay.week) : undefined;
    return (
      <>
        <div className="flex items-center gap-2.5">
          <Logo q={q} size={28} />
          <p className="min-w-0 leading-snug font-semibold">
            {t.name(q)}
            {past && week !== null && <span className="num block font-medium">{t.weekEnding(past.day)}</span>}
          </p>
        </div>
        {past ? (
          <>
            <p className="num mt-2 text-[15px] font-semibold">
              {fmtPrice((q.price * past.close) / 1000)} {q.currency}
            </p>
            {week !== null && week > 0 && <p className="num">{t.thatWeek(fmtPct(past.change))}</p>}
            <p className="num">{t.sinceStart(fmtPct(past.since))}</p>
            {week === null && <p className="num">{t.fourWeeks(fmtPct(past.recent))}</p>}
            <p className="num">{t.worthThen(t.usd(past.value))}</p>
            {week !== null && <p className="mt-1.5 font-semibold [@media(hover:none)]:hidden">{t.clickToWeek}</p>}
            {week === null && <p className="mt-1.5 font-semibold">{look.follow === id ? t.putBack(touch) : t.clickToFollow}</p>}
          </>
        ) : (
          <>
            <p className="num mt-2 text-[15px] font-semibold">{v == null ? t.noChange : `${fmtPct(v)} ${t.period[shown].phrase}`}</p>
            <p className="num">{t.worth(`${fmtPrice(q.price)} ${q.currency}`, q.marketCapUsd ? t.usd(q.marketCapUsd) : undefined)}</p>
          </>
        )}
        {week === null && <p>{t.inMarket(t.sector(q.sector), t.market(allExchanges.find((x) => x.exchange.id === q.exchange)!.exchange))}</p>}
        {!company && !replaying && (
          <div className="mt-2.5">
            <PricePreview key={id} q={q} period={shown} />
          </div>
        )}
      </>
    );
  };

  const setPans = (left: string[], right: string[]) => {
    window.location.hash = weighHref(left, right);
  };

  const exchange = market ? allExchanges.find((x) => x.exchange.id === market)! : null;
  const unknown = route.page === "country" && !company && !loading && quotes.length > 0 ? route.symbol : null;
  const status = loading ? "loading" : quotes.length === 0 ? "empty" : "ok";

  const arranging = { arrange, onArrange: (arrange: typeof look.arrange) => setLook({ arrange }), period, onPeriod: (period: typeof look.period) => setLook({ period }) };
  const head = onMine ? (
    <MineHead m={mine} period={period} ready={!loading} />
  ) : replaying ? (
    <ReplayHead r={replay} />
  ) : pans ? (
    <WeighHead quotes={quotes} left={pans.left} right={pans.right} />
  ) : company ? (
    <CompanyHead q={company} peers={marketQuotes} />
  ) : exchange ? (
    <MarketHead {...exchange} quotes={marketQuotes} index={indices.find((i) => i.exchange === market)} status={status} period={period} unknown={unknown} stale={quotesFile.status === "ok" ? quotesFile.data.stale?.[exchange.exchange.id] : undefined} />
  ) : (
    <GulfHead quotes={quotes} status={status} period={period} />
  );
  const more =
    status !== "ok" ? undefined : onMine ? (
      <MineMore m={mine} all={quotes} period={period} onPeriod={(period) => setLook({ period })} onAdd={() => setSearch({ kind: "mine" })} />
    ) : replaying ? (
      <ReplayMore r={replay} quotes={quotes} onFollow={(follow) => setLook({ follow })} />
    ) : pans ? (
      <WeighMore quotes={quotes} left={pans.left} right={pans.right} onChange={setPans} onAdd={(side) => setSearch({ kind: "pan", side })} />
    ) : company ? (
      <CompanyMore q={company} peers={marketQuotes} range={range} onRange={(range) => setLook({ range })} history={history.status} days={bars?.length ?? 0} />
    ) : exchange ? (
      marketQuotes.length > 0 && <MarketMore {...arranging} />
    ) : (
      <GulfMore asOf={asOf} {...arranging} />
    );

  const title = onMine
    ? t.mineTitle
    : replaying
    ? `${t.replayTitle}: ${replay.day}`
    : pans
      ? verdict(pans.left, pans.right, quotes, t)
      : company
        ? t.strandTitle[STRANDS[range].each](t.name(company))
        : exchange
          ? t.exchange(exchange.exchange)
          : t.pictureTitle;

  const longDay = (at: number | string) => new Date(at).toLocaleDateString(t.locale, { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Riyadh" });
  const picture = onMine && mine.quotes.length === 0 ? null : { title, why: t.pictureWhy, note: t.pictureNote, date: replaying ? replay.day : asOf ? longDay(asOf) : "" };

  return (
    <>
      <div ref={replay.frame} {...replay.frameProps}>
        <PearlTable
          view={view}
          marked={replaying && look.follow ? [look.follow] : undefined}
          label={
            onMine
              ? t.mineLabel(mine.quotes.length)
              : replaying
              ? t.replayLabel(replay.drifters.length, replay.day)
              : pans
                ? title
                : company
                  ? t.strandLabel(t.name(company))
                  : t.tableLabel(kept.length)
          }
          onRegion={onRegion}
          onPick={(id) => {
            const week = weekOf(id);
            if (week !== null) return replay.seek(week);
            if (replaying) return setLook({ follow: id });
            const q = byId.get(id.replace(/~2$/, ""));
            if (q) window.location.hash = href(q.country, q.exchange, q.symbol);
          }}
          onPutBack={() => setLook({ follow: null })}
          describe={describe}
          picture={picture}
          top={<TopBar route={route} onSearch={() => setSearch({ kind: "go" })} />}
          head={head}
          more={more}
          controls={!pans && !company && !replaying && !onMine && quotes.length > 0 ? <Sieves value={mesh} onChange={(mesh) => setLook({ mesh })} left={kept.length} /> : undefined}
        />
      </div>

      <main className="ledger">
        {pans ? (
          <WeighLedger pans={pans} quotes={quotes} />
        ) : onMine ? (
          <MineLedger m={mine} />
        ) : replaying ? (
          <ReplayLedger
            r={replay}
            quotes={quotes}
            onFollow={(follow) => {
              setLook({ follow });
              replay.seek(replay.last);
            }}
          />
        ) : company ? (
          <CompanyLedger q={company} quotes={quotes} />
        ) : exchange ? (
          <MarketLedger {...exchange} quotes={marketQuotes} loading={loading} narrow={look.narrow} onNarrow={onNarrow} />
        ) : (
          <GulfLedger quotes={quotes} indices={indices} asOf={asOf} loading={loading} narrow={look.narrow} onNarrow={onNarrow} />
        )}
        <footer className="note mt-16 max-w-[80ch] border-t border-line pt-6">
          <p>{t.disclaimer}</p>
        </footer>
      </main>

      <CommandPalette
        mode={search}
        onClose={() => setSearch(null)}
        quotes={quotes}
        onPan={(side, token) => {
          if (!pans) return;
          const next = { left: [...pans.left], right: [...pans.right] };
          if (!next[side].includes(token)) next[side].push(token);
          setPans(next.left, next.right);
        }}
        onMine={(id) => mine.change(addMine(mine.ids, id))}
      />
    </>
  );
}

/** Market-cap-weighted change of a group. */
function weighted(qs: Quote[], get: (q: Quote) => number | undefined) {
  let cap = 0;
  let sum = 0;
  for (const q of qs) {
    const v = get(q);
    if (v == null || !q.marketCapUsd) continue;
    cap += q.marketCapUsd;
    sum += q.marketCapUsd * v;
  }
  return cap ? sum / cap : undefined;
}

