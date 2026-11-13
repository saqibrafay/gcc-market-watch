import { hierarchy, treemap, type HierarchyRectangularNode } from "d3-hierarchy";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { fmtPct, fmtPrice, fmtUsd, type Quote } from "../lib/data";
import { allExchanges, countryByCode } from "../lib/markets";

// A stock heatmap in the familiar screener layout: toolbar of dropdowns,
// grouped treemap with logo + ticker + change on each tile, and a stepped
// colour scale. Layout by d3-hierarchy; everything else is ours.

type Period = "d" | "w" | "m" | "ytd";
type Size = "cap" | "equal";
type Group = "country" | "sector" | "none";

const PERIODS: Record<Period, { label: string; step: number; get: (q: Quote) => number | undefined }> = {
  d: { label: "Change 1D, %", step: 1, get: (q) => q.changePct },
  w: { label: "Change 1W, %", step: 2, get: (q) => q.perfWeek },
  m: { label: "Change 1M, %", step: 5, get: (q) => q.perfMonth },
  ytd: { label: "Change YTD, %", step: 10, get: (q) => q.perfYtd },
};

const STEPS = [-3, -2, -1, 0, 1, 2, 3] as const;
const stepVar = (n: number) => `var(--color-hm-${n === 0 ? "0" : n < 0 ? `d${-n}` : `u${n}`})`;
/** Bucket a % change into one of seven steps; `step` is the width of one bucket. */
const stepOf = (value: number, step: number) => Math.max(-3, Math.min(3, Math.round(value / step)));
const fillFor = (value: number, step: number) => stepVar(stepOf(value, step));
/** Text on a tile: white on strong fills; the three palest steps switch to dark text in light mode. */
const inkFor = (value: number, step: number) => (Math.abs(stepOf(value, step)) <= 1 ? "var(--hm-ink-soft)" : "#fff");

type Datum = { name: string; kind: "root" | "country" | "sector" | "leaf"; quote?: Quote; children?: Datum[] };
type N = HierarchyRectangularNode<Datum>;

const HEADER = 24;
const MIN_ZOOM = 1;
const MAX_ZOOM = 6;
const ZOOM_STEP = 1.5;

function buildTree(quotes: Quote[], group: Group): Datum {
  const bySector = (list: Quote[]): Datum[] => {
    const m = new Map<string, Quote[]>();
    for (const q of list) m.set(q.sector, [...(m.get(q.sector) ?? []), q]);
    return [...m].map(([name, qs]) => ({
      name,
      kind: "sector" as const,
      children: qs.map((q) => ({ name: q.name, kind: "leaf" as const, quote: q })),
    }));
  };
  if (group === "none") {
    return { name: "root", kind: "root", children: quotes.map((q) => ({ name: q.name, kind: "leaf", quote: q })) };
  }
  if (group === "sector") return { name: "root", kind: "root", children: bySector(quotes) };
  const m = new Map<string, Quote[]>();
  for (const q of quotes) m.set(q.country, [...(m.get(q.country) ?? []), q]);
  return {
    name: "root",
    kind: "root",
    children: [...m].map(([code, qs]) => ({ name: code, kind: "country" as const, children: bySector(qs) })),
  };
}

type Props = {
  quotes: Quote[];
  height: number;
  /** Show the market dropdown (home page). Country pages pass quotes for one exchange. */
  showSource?: boolean;
  selected?: string;
  onSelect: (q: Quote) => void;
};

export default function StockHeatmap({ quotes, height, showSource = false, selected, onSelect }: Props) {
  const shell = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [dims, setDims] = useState({ w: 0, h: height });
  const [source, setSource] = useState("GCC");
  const [size, setSize] = useState<Size>("cap");
  const [period, setPeriod] = useState<Period>("d");
  const [group, setGroup] = useState<Group>(showSource ? "country" : "sector");
  const [focus, setFocus] = useState<string | null>(null); // sector zoom
  const [full, setFull] = useState(false);
  const [hover, setHover] = useState<{ q: Quote; x: number; y: number } | null>(null);

  // Zoom: the treemap is laid out at k times the box size (so more labels
  // and logos appear as you zoom in) and shifted by (x, y) pixels.
  const [view, setView] = useState({ k: 1, x: 0, y: 0 });
  const drag = useRef<{ px: number; py: number; x: number; y: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);

  const clampView = (k: number, x: number, y: number, w = dims.w, h = dims.h) => ({
    k,
    x: Math.max(0, Math.min(x, w * (k - 1))),
    y: Math.max(0, Math.min(y, h * (k - 1))),
  });

  /** Zoom by `factor`, keeping the point (cx, cy) of the box under the cursor. */
  const zoomAt = (factor: number, cx = dims.w / 2, cy = dims.h / 2) =>
    setView((v) => {
      const k = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, v.k * factor));
      if (k === v.k) return v;
      const ratio = k / v.k;
      return clampView(k, (v.x + cx) * ratio - cx, (v.y + cy) * ratio - cy);
    });

  // Ctrl/⌘ + wheel (and trackpad pinch, which browsers report the same way) zooms.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      // At 100% a plain wheel scrolls the page; once zoomed in (or in full
      // screen) it zooms, like a map.
      if (!e.ctrlKey && !e.metaKey && view.k <= 1.001 && !full) return;
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * 0.0025), e.clientX - r.left, e.clientY - r.top);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  });

  // A new selection of companies starts un-zoomed.
  useEffect(() => setView({ k: 1, x: 0, y: 0 }), [source, focus, group, size]);
  // Keep the view inside the map when the box is resized.
  useEffect(() => setView((v) => clampView(v.k, v.x, v.y, dims.w, dims.h)), [dims.w, dims.h]);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) =>
      setDims({ w: Math.floor(e!.contentRect.width), h: Math.floor(e!.contentRect.height) }),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const on = () => setFull(document.fullscreenElement === shell.current);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);

  const p = PERIODS[period];
  const value = (q: Quote) => p.get(q) ?? 0;

  const visible = useMemo(() => {
    let list = source === "GCC" ? quotes : quotes.filter((q) => q.exchange === source);
    if (focus) list = list.filter((q) => q.sector === focus);
    return list;
  }, [quotes, source, focus]);

  const singleCountry = new Set(visible.map((q) => q.country)).size <= 1;
  const effectiveGroup: Group = group === "country" && singleCountry ? "sector" : group;

  const nodes = useMemo(() => {
    if (!dims.w || !dims.h || visible.length === 0) return [];
    const root = hierarchy(buildTree(visible, effectiveGroup))
      .sum((d) => (d.kind !== "leaf" ? 0 : size === "equal" ? 1 : (d.quote?.marketCapUsd ?? 0)))
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
    const layout = treemap<Datum>()
      .size([Math.round(dims.w * view.k), Math.round(dims.h * view.k)])
      .paddingInner((n) => (n.depth === 0 ? 8 : n.data.kind === "country" ? 6 : 1))
      .paddingTop((n) => (n.data.kind === "country" || n.data.kind === "sector" ? HEADER : 0))
      .round(true);
    return layout(root).descendants().slice(1) as N[];
  }, [visible, effectiveGroup, size, dims, view.k]);

  const zoomed = view.k > 1.001;

  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void shell.current?.requestFullscreen?.();
  };

  return (
    <div ref={shell} className={`flex flex-col bg-frame ${full ? "h-screen p-4" : ""}`}>
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-x-1 gap-y-2 px-2 pb-3">
        {showSource && (
          <Pick
            label="Market"
            value={source}
            onChange={(v) => {
              setSource(v);
              setFocus(null);
            }}
            boxed
            icon={<path d="M3 5h14M3 10h14M3 15h14" />}
            options={[
              ["GCC", "All GCC markets"],
              ...allExchanges.map(({ exchange }) => [exchange.id, exchange.name] as [string, string]),
            ]}
          />
        )}
        <Pick
          label="Tile size"
          value={size}
          onChange={(v) => setSize(v as Size)}
          icon={<path d="M4 8V4h4M16 12v4h-4M4 4l5 5M16 16l-5-5" />}
          options={[
            ["cap", "Market cap"],
            ["equal", "Equal size"],
          ]}
        />
        <Pick
          label="Colour"
          value={period}
          onChange={(v) => setPeriod(v as Period)}
          icon={
            <>
              <rect x="3" y="3" width="6" height="6" rx="1" fill="var(--color-hm-u3)" stroke="none" />
              <rect x="11" y="3" width="6" height="6" rx="1" fill="var(--color-hm-d3)" stroke="none" />
              <rect x="3" y="11" width="6" height="6" rx="1" fill="var(--color-hm-d2)" stroke="none" />
              <rect x="11" y="11" width="6" height="6" rx="1" fill="var(--color-hm-u2)" stroke="none" />
            </>
          }
          options={(Object.keys(PERIODS) as Period[]).map((k) => [k, PERIODS[k].label])}
        />
        <Pick
          label="Group by"
          value={effectiveGroup}
          onChange={(v) => {
            setGroup(v as Group);
            setFocus(null);
          }}
          icon={
            <>
              <circle cx="10" cy="10" r="7" />
              <path d="M10 3v7l5 5" />
            </>
          }
          options={[
            ...(singleCountry ? [] : ([["country", "Country, then sector"]] as [string, string][])),
            ["sector", "Sector"],
            ["none", "No group"],
          ]}
        />
        {focus && (
          <button
            onClick={() => setFocus(null)}
            className="ml-1 rounded-lg bg-raised px-3 py-1.5 text-sm font-medium hover:brightness-125"
          >
            ‹ All sectors
          </button>
        )}
        <div
          role="group"
          aria-label="Zoom"
          title="Zoom: Ctrl + scroll, or pinch. Drag to move around."
          className="ml-auto flex items-center rounded-lg border border-line"
        >
          <button
            onClick={() => zoomAt(1 / ZOOM_STEP)}
            disabled={!zoomed}
            aria-label="Zoom out"
            className="rounded-l-lg px-2.5 py-1.5 text-mist hover:bg-raised hover:text-pearl disabled:opacity-35 disabled:hover:bg-transparent"
          >
            <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
              <path d="M5 10h10" />
            </svg>
          </button>
          <button
            onClick={() => setView({ k: 1, x: 0, y: 0 })}
            disabled={!zoomed}
            aria-label={`Zoom ${Math.round(view.k * 100)}%, reset`}
            className="num w-14 border-x border-line py-1.5 text-center text-xs font-medium text-mist hover:bg-raised hover:text-pearl disabled:hover:bg-transparent"
          >
            {Math.round(view.k * 100)}%
          </button>
          <button
            onClick={() => zoomAt(ZOOM_STEP)}
            disabled={view.k >= MAX_ZOOM}
            aria-label="Zoom in"
            className="rounded-r-lg px-2.5 py-1.5 text-mist hover:bg-raised hover:text-pearl disabled:opacity-35 disabled:hover:bg-transparent"
          >
            <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
              <path d="M5 10h10M10 5v10" />
            </svg>
          </button>
        </div>
        <button
          onClick={toggleFull}
          aria-label={full ? "Exit full screen" : "Full screen"}
          className="rounded-lg border border-line p-2 text-mist hover:bg-raised hover:text-pearl"
        >
          <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            {full ? <path d="M8 3v5H3M12 3v5h5M8 17v-5H3M12 17v-5h5" /> : <path d="M3 8V3h5M17 8V3h-5M3 12v5h5M17 12v5h-5" />}
          </svg>
        </button>
      </div>

      {/* Map */}
      <div
        ref={box}
        className={`relative w-full touch-pan-y overflow-hidden select-none ${full ? "min-h-0 flex-1" : ""} ${
          zoomed ? "cursor-grab active:cursor-grabbing" : ""
        }`}
        style={full ? undefined : { height }}
        onMouseLeave={() => setHover(null)}
        onPointerDown={(e) => {
          suppressClick.current = false;
          if (!zoomed || e.button !== 0) return;
          drag.current = { px: e.clientX, py: e.clientY, x: view.x, y: view.y, moved: false };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          const dx = e.clientX - d.px;
          const dy = e.clientY - d.py;
          if (!d.moved && Math.hypot(dx, dy) < 5) return;
          if (!d.moved) e.currentTarget.setPointerCapture(e.pointerId); // keep dragging outside the box
          d.moved = true;
          suppressClick.current = true; // a drag must not open a company
          setHover(null);
          setView((v) => clampView(v.k, d.x - dx, d.y - dy));
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onClickCapture={(e) => {
          if (suppressClick.current) {
            e.stopPropagation();
            e.preventDefault();
            suppressClick.current = false;
          }
        }}
      >
        {visible.length === 0 && (
          <p className="grid h-full place-items-center text-sm text-dim">No companies to show for this market.</p>
        )}
        <div
          className="absolute top-0 left-0"
          style={{
            width: Math.round(dims.w * view.k),
            height: Math.round(dims.h * view.k),
            transform: `translate(${-view.x}px, ${-view.y}px)`,
          }}
        >
        {nodes.map((n) => {
          const w = n.x1 - n.x0;
          const h = n.y1 - n.y0;
          const pos = { left: n.x0, top: n.y0, width: w, height: h };
          const d = n.data;

          if (d.kind !== "leaf") {
            const isCountry = d.kind === "country";
            const label = isCountry ? (countryByCode(d.name)?.name ?? d.name) : d.name;
            if (w < 40) return null;
            return (
              <button
                key={`${d.kind}-${n.parent?.data.name}-${d.name}`}
                className="group absolute flex items-center gap-1 truncate px-1 text-left text-[13px] text-mist hover:text-pearl"
                style={{ left: n.x0, top: n.y0, width: w, height: HEADER }}
                title={isCountry ? `Show only ${label}` : `Zoom into ${label}`}
                onClick={() => {
                  if (isCountry) {
                    // Zoom to the country's largest exchange.
                    const ex = n.leaves()[0]?.data.quote?.exchange;
                    if (ex) setSource(ex);
                  } else {
                    setFocus(d.name);
                  }
                }}
              >
                <span className={`truncate ${isCountry ? "font-semibold text-pearl" : ""}`}>{label}</span>
                <span aria-hidden className="text-dim group-hover:text-pearl">›</span>
              </button>
            );
          }

          const q = d.quote!;
          const v = value(q);
          const side = Math.min(w, h);
          const big = w >= 58 && h >= 72;
          const medium = !big && w >= 44 && h >= 34;
          const logoOnly = !big && !medium && side >= 20;
          const font = Math.max(11, Math.min(30, Math.sqrt(w * h) / 7.5));
          const ticker = /^\d+$/.test(q.symbol) ? q.name : q.symbol;
          return (
            <button
              key={q.tvSymbol}
              className={`tile absolute flex flex-col items-center justify-center gap-0.5 overflow-hidden px-1 text-center leading-tight ${
                selected === q.symbol ? "z-[1] outline-2 -outline-offset-2 outline-pearl" : ""
              }`}
              style={{ ...pos, background: fillFor(v, p.step), color: inkFor(v, p.step) }}
              aria-label={`${q.name}, ${fmtPct(v)}`}
              onClick={() => onSelect(q)}
              onMouseMove={(e) => {
                const r = box.current!.getBoundingClientRect();
                setHover({ q, x: e.clientX - r.left, y: e.clientY - r.top });
              }}
            >
              {(big || logoOnly) && (
                <Logo q={q} size={big ? Math.max(22, Math.min(64, side * 0.34)) : Math.min(28, side - 8)} />
              )}
              {(big || medium) && (
                <>
                  <span
                    className="w-full truncate font-semibold tracking-tight"
                    style={{ fontSize: big ? font : 11, marginTop: big ? font * 0.25 : 0 }}
                  >
                    {ticker}
                  </span>
                  <span className="num font-medium" style={{ fontSize: big ? font * 0.82 : 11 }}>
                    {fmtPct(v)}
                  </span>
                </>
              )}
            </button>
          );
        })}
        </div>

        {hover && !drag.current?.moved && (
          <div
            role="tooltip"
            className="pointer-events-none absolute z-10 w-60 rounded-xl border border-line bg-raised px-3 py-2.5 text-sm shadow-xl shadow-black/50"
            style={{
              left: Math.max(4, Math.min(hover.x + 14, dims.w - 248)),
              top: hover.y + 20 > dims.h - 120 ? hover.y - 124 : hover.y + 20,
            }}
          >
            <div className="flex items-center gap-2">
              <Logo q={hover.q} size={26} />
              <div className="min-w-0">
                <p className="truncate font-semibold">{hover.q.name}</p>
                <p className="truncate font-mono text-[11px] text-dim">{hover.q.tvSymbol}</p>
              </div>
            </div>
            <p className="mt-2 text-xs text-mist">
              {hover.q.sector}, {countryByCode(hover.q.country)?.name}
            </p>
            <div className="num mt-1 flex items-baseline justify-between">
              <span className="font-semibold">
                {fmtPrice(hover.q.price)} <span className="text-xs font-normal text-dim">{hover.q.currency}</span>
              </span>
              <span className={value(hover.q) >= 0 ? "text-up-ink" : "text-down-ink"}>{fmtPct(value(hover.q))}</span>
            </div>
            {hover.q.marketCapUsd && (
              <p className="num text-xs text-mist">Market cap {fmtUsd(hover.q.marketCapUsd)}</p>
            )}
          </div>
        )}
      </div>

      {/* Stepped legend */}
      <div className="flex items-end gap-px px-2 pt-3" aria-label={`Colour scale, ${p.label}`}>
        {STEPS.map((s) => (
          <div key={s} className="w-12 sm:w-14">
            <p className="num pb-1 text-center text-[11px] text-mist">
              {s > 0 ? "" : s < 0 ? "−" : ""}
              {Math.abs(s * p.step)}%
            </p>
            <div className="h-2" style={{ background: stepVar(s) }} />
          </div>
        ))}
        <p className="ml-auto hidden pl-4 text-xs text-dim sm:block">
          Zoom in to read the small tiles: use + and −, Ctrl + scroll or pinch. Drag to move around.
        </p>
      </div>
    </div>
  );
}

/** Company logo from TradingView's logo CDN, or initials when there is none. */
function Logo({ q, size }: { q: Quote; size: number }) {
  const [failed, setFailed] = useState(false);
  const common = { width: size, height: size, style: { width: size, height: size } };
  if (!q.logoId || failed) {
    const initials = q.name
      .split(/\s+/)
      .filter((w) => /^[A-Za-z]/.test(w))
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("");
    return (
      <span
        aria-hidden
        className="grid shrink-0 place-items-center rounded-full bg-black/35 font-semibold text-white"
        style={{ ...common.style, fontSize: Math.max(8, size * 0.38) }}
      >
        {size >= 16 ? initials : ""}
      </span>
    );
  }
  return (
    <img
      src={`https://s3-symbol-logo.tradingview.com/${q.logoId}.svg`}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className="shrink-0 rounded-full bg-white"
      {...common}
    />
  );
}

/** Toolbar dropdown: a text button with an icon that opens our own option list. */
function Pick(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
  icon: ReactNode;
  boxed?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const id = useId();
  const currentIndex = Math.max(0, props.options.findIndex(([v]) => v === props.value));
  const current = props.options[currentIndex]?.[1] ?? "";

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const choose = (i: number) => {
    const opt = props.options[i];
    if (opt) props.onChange(opt[0]);
    setOpen(false);
  };

  const onKey = (e: React.KeyboardEvent) => {
    const n = props.options.length;
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        setActive(currentIndex);
        setOpen(true);
      }
      return;
    }
    if (e.key === "Escape") setOpen(false);
    else if (e.key === "ArrowDown") setActive((a) => (a + 1) % n);
    else if (e.key === "ArrowUp") setActive((a) => (a - 1 + n) % n);
    else if (e.key === "Home") setActive(0);
    else if (e.key === "End") setActive(n - 1);
    else if (e.key === "Enter" || e.key === " ") choose(active);
    else return;
    e.preventDefault();
  };

  return (
    <div ref={wrap} className={`relative ${props.boxed ? "mr-2" : ""}`}>
      <button
        type="button"
        role="combobox"
        aria-label={props.label}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        onClick={() => {
          setActive(currentIndex);
          setOpen((o) => !o);
        }}
        onKeyDown={onKey}
        onBlur={(e) => {
          if (!wrap.current?.contains(e.relatedTarget as Node)) setOpen(false);
        }}
        className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium hover:bg-raised ${
          open ? "bg-raised" : ""
        } ${props.boxed ? "border border-line font-semibold" : ""}`}
      >
        <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0 text-mist" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          {props.icon}
        </svg>
        <span>{current}</span>
        <svg viewBox="0 0 10 6" className={`h-1.5 w-2.5 text-mist ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M1 1l4 4 4-4" />
        </svg>
      </button>

      {open && (
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label={props.label}
          className="absolute top-full left-0 z-30 mt-1.5 min-w-full rounded-xl border border-line bg-surface p-1 whitespace-nowrap shadow-xl shadow-black/30"
        >
          {props.options.map(([v, text], i) => {
            const isCurrent = v === props.value;
            return (
              <li
                key={v}
                id={`${id}-${i}`}
                role="option"
                aria-selected={isCurrent}
                onPointerEnter={() => setActive(i)}
                onPointerDown={(e) => e.preventDefault()} // keep focus on the button
                onClick={() => choose(i)}
                className={`flex cursor-pointer items-center justify-between gap-6 rounded-lg px-3 py-2 text-sm ${
                  i === active ? "bg-raised text-pearl" : "text-mist"
                } ${isCurrent ? "font-semibold text-pearl" : ""}`}
              >
                {text}
                {isCurrent && (
                  <svg viewBox="0 0 12 10" className="h-2.5 w-3 text-accent" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M1 5.5 4.5 9 11 1" />
                  </svg>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
