import type { Strings } from "../i18n";
import { fmtPct, fmtPrice, ltr, type Bar, type Quote } from "../lib/data";
import { PERIODS, type Period } from "../lib/scale";
import { panCompanies, weightOf, type Token } from "../lib/weigh";
import { chartOf, driftX, recent, since, type Drifter, type Spot as Place } from "./drift";
import { FACE, type DrawState, type Scene } from "./engine";
import {
  bowl,
  byMove,
  heap,
  heapScale,
  necklace,
  piles,
  strand,
  tilt,
  toBeads,
  toneOf,
  unitRadius,
  type Bead,
  type Item,
  type Region,
} from "./layout";

// One function per arrangement of the table.

export type Caption = { key: string; x: number; y: number; title: string; value?: number; href?: string };
/** A point on a chart. */
export type Spot = { id: string; x: number; y: number };
export type View = { scene: Scene; captions: Caption[]; beads?: Map<string, Bead>; /** A chart, and its points; pointing anywhere in it finds the nearest one across. */ chart?: Region; spots?: Spot[] };
/** One week on a followed company's chart. */
export const weekId = (w: number) => `week:${w}`;
export const weekOf = (id: string) => (id.startsWith("week:") ? Number(id.slice(5)) : null);

export const idOf = (q: Quote) => `${q.exchange}:${q.symbol}`;

/** Short enough to engrave: legal endings dropped. */
export function shortName(name: string) {
  if (/[\u0600-\u06ff]/.test(name)) return name.replace(/\s*\([^)]*\)?/g, "").replace(/^شركة\s+/, "").replace(/\s+القابضة$/, "").trim() || name;
  const tidy = (s: string) => s.replace(/\s+/g, " ").replace(/\s*[,.-]+\s*$|\s+&\s*$/, "").trim();
  const bare = tidy(
    name
      .replace(/\s*\([^)]*\)/g, "")
      .replace(/\s(class [ab]|p\.?j\.?s\.?c|q\.?p\.?s\.?c|k\.?s\.?c\.?p?|b\.?s\.?c|s\.?a\.?o\.?g|co|corp|corporation|inc|ltd|limited|plc)\.?(?=\s|,|$)/gi, ""),
  );
  // "Holding", "Group" and "Company" go too, unless they are half the name.
  const shorter = tidy(bare.replace(/\s(holdings?|group|company)(?=\s|,|$)/gi, ""));
  return shorter.split(" ").length > 1 ? shorter : bare || name;
}

export function toItem(q: Quote, period: Period, t: Strings): Item {
  const p = PERIODS[period];
  const v = p.get(q);
  return {
    id: idOf(q),
    weight: q.marketCapUsd ?? 0,
    tone: toneOf(v, p.full),
    label: shortName(t.name(q)),
    sub: v == null ? undefined : fmtPct(v),
  };
}

export function pilesView(
  groups: { key: string; title: string; value?: number; href?: string; quotes: Quote[] }[],
  region: Region,
  period: Period,
  key: string,
  t: Strings,
): View {
  const { pearls, clusters } = piles(
    groups.map((g) => ({ key: g.key, items: g.quotes.map((q) => toItem(q, period, t)) })),
    region,
  );
  const info = new Map(groups.map((g) => [g.key, g]));
  return {
    scene: { key, pearls, engrave: true },
    captions: clusters.map((c) => {
      const g = info.get(c.key)!;
      return { key: c.key, x: c.x, y: c.y + c.r + 7, title: g.title, value: g.value, href: g.href };
    }),
  };
}

const text = (s: DrawState, a = 0.85) => `rgb(255 238 234 / ${a * s.appear})`;

export function moveView(quotes: Quote[], region: Region, period: Period, t: Strings): View {
  const p = PERIODS[period];
  const inner = { ...region, h: region.h - 34 };
  const items = quotes.map((q) => ({ ...toItem(q, period, t), value: p.get(q) ?? 0 }));
  const { pearls, xOf, band } = byMove(items, inner, p.domain, Math.min(120, region.w * 0.16));
  const step = p.domain / 5;
  const narrow = region.w < 560;
  return {
    scene: {
      key: `move-${period}`,
      pearls,
      engrave: true,
      under(ctx, s) {
        ctx.font = `500 12px ${FACE}`;
        ctx.textAlign = "center";
        const mid = region.x + region.w / 2;
        const bottom = inner.y + inner.h;
        if (band) {
          ctx.fillStyle = `rgb(20 0 5 / ${0.16 * s.appear})`;
          ctx.fillRect(band.x, inner.y, band.w, inner.h);
        }
        ctx.fillStyle = text(s);
        ctx.fillText(band ? t.unchangedAxis : "0%", mid, bottom + 22);
        for (let i = -5; i <= 5; i++) {
          if (i === 0 || (narrow && Math.abs(i) !== 5) || (region.w < 900 && Math.abs(i) === 1)) continue;
          const v = i * step;
          const x = xOf(v);
          ctx.strokeStyle = text(s, 0.16);
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(x, inner.y);
          ctx.lineTo(x, bottom);
          ctx.stroke();
          if (Math.abs(i) === 4 && region.w < 1250) continue; // its label would run into the end one
          const sign = v > 0 ? "+" : "−";
          ctx.fillText(
            Math.abs(i) === 5 ? t.orMore(ltr(`${sign}${Math.abs(v)}%`)) : ltr(`${sign}${Math.abs(v)}%`),
            Math.max(region.x + 44, Math.min(region.x + region.w - 44, x)),
            bottom + 22,
          );
        }
        ctx.setLineDash([]);
      },
    },
    captions: [],
  };
}

export type StrandRange = "1M" | "3M" | "1Y";
export const STRANDS: Record<StrandRange, { days: number; weekly: boolean; full: number; each: "day" | "week" }> = {
  "1M": { days: 31, weekly: false, full: 3, each: "day" },
  "3M": { days: 92, weekly: false, full: 3, each: "day" },
  "1Y": { days: 366, weekly: true, full: 6, each: "week" },
};
export const MIN_BEADS = 5;

export function companyView(q: Quote, bars: Bar[] | null, region: Region, range: StrandRange, t: Strings): View {
  const spec = STRANDS[range];
  const beads = bars ? toBeads(bars, spec.days, spec.weekly) : [];
  const me = { ...toItem(q, "d", t), sub: fmtPct(q.changePct) };
  if (beads.length < MIN_BEADS) {
    const r = Math.min(170, region.w * 0.3, region.h * 0.34);
    return {
      scene: { key: `one-${idOf(q)}`, engrave: true, pearls: [{ ...me, x: region.x + region.w / 2, y: region.y + region.h / 2, r }] },
      captions: [],
    };
  }
  const r = Math.min(78, region.w * 0.13, region.h * 0.17);
  const area: Region = {
    x: region.x + 58,
    y: region.y + r * 0.7,
    w: region.w - 58 - r * 2 - 18,
    h: region.h - r * 1.4 - 34,
  };
  const s = strand(beads, area, spec.full);
  const pendant = { x: region.x + region.w - r - 4, y: s.yOf(beads.at(-1)!.close) };
  const months: { x: number; text: string }[] = [];
  beads.forEach((b, i) => {
    const fmt = (at: string) =>
      new Date(at).toLocaleDateString(t.locale, range === "1M" ? { day: "numeric", month: "short", timeZone: "UTC" } : { month: "short", timeZone: "UTC" });
    const every = range === "1M" ? i % 5 === 0 : i > 0 && fmt(b.from) !== fmt(beads[i - 1]!.from);
    const x = s.pearls[i]!.x;
    if (every && x - (months.at(-1)?.x ?? -99) > 44) months.push({ x, text: fmt(b.from) });
  });
  return {
    scene: {
      key: `strand-${idOf(q)}-${range}`,
      engrave: true,
      pearls: [...s.pearls, { ...me, ...pendant, r }],
      under(ctx, st) {
        ctx.font = `500 12px ${FACE}`;
        ctx.lineWidth = 1;
        for (const v of s.ticks) {
          const y = s.yOf(v);
          if (y < region.y || y > area.y + area.h + 8) continue;
          ctx.strokeStyle = text(st, 0.17);
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(area.x - 6, y);
          ctx.lineTo(area.x + area.w, y);
          ctx.stroke();
          ctx.fillStyle = text(st);
          ctx.textAlign = "right";
          ctx.fillText(fmtPrice(v), area.x - 12, y + 4);
        }
        ctx.setLineDash([]);
        ctx.textAlign = "center";
        for (const m of months) ctx.fillText(m.text, m.x, region.y + region.h - 8);
        // The thread, drawn as it is pulled through.
        const pts = [...s.pearls, pendant];
        const n = Math.max(1, Math.ceil(pts.length * st.appear));
        ctx.strokeStyle = "rgb(247 214 150 / 0.85)";
        ctx.lineWidth = 1.4;
        ctx.lineJoin = "round";
        ctx.beginPath();
        pts.slice(0, n).forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.stroke();
      },
    },
    captions: [],
    beads: new Map(beads.map((b, i) => [s.pearls[i]!.id, b])),
  };
}

/** Type size of the month above the replay. */
export const monthSize = (width: number) => Math.min(84, width * 0.1);

/** One week of the replay. Pearls glide from week to week. Colour is the last four weeks. */
export function replayView(
  drifters: Drifter[],
  spots: Place[],
  names: Map<string, string>,
  week: number,
  month: string,
  inner: Region,
  follow: { d: Drifter; /** The latest one. */ price: number; currency: string } | undefined,
  months: string[],
  t: Strings,
): View {
  const by = new Map(drifters.map((d) => [d.id, d]));
  const narrow = inner.w < 700;
  const bottom = inner.y + inner.h;
  const pearls = spots.map((s) => {
    const d = by.get(s.id)!;
    return { ...s, weight: d.weight, tone: toneOf(recent(d, week), 12), label: names.get(s.id), sub: fmtPct(since(d, week)) };
  });

  /** The month, and the axis from `top` down. */
  const under = (top: number | null): Scene["under"] => (ctx, s) => {
    ctx.textAlign = "center";
    ctx.fillStyle = text(s, 0.34);
    ctx.font = `600 ${monthSize(inner.w)}px ${FACE}`;
    ctx.fillText(month, inner.x + inner.w / 2, inner.y - 20);
    ctx.font = `500 12px ${FACE}`;
    if (top === null) return;
    for (const v of [-75, -50, -25, -10, 0, 10, 25, 50, 75]) {
      if (narrow && Math.abs(v) !== 25 && Math.abs(v) !== 75 && v !== 0) continue;
      const x = driftX(v, inner);
      ctx.strokeStyle = text(s, v === 0 ? 0.42 : 0.16);
      ctx.setLineDash(v === 0 ? [] : [5, 5]);
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, bottom);
      ctx.stroke();
      ctx.fillStyle = text(s);
      const n = ltr(`${v > 0 ? "+" : "−"}${Math.abs(v)}%`);
      const end = Math.abs(v) === 75;
      ctx.fillText(
        v === 0 ? (narrow ? "0%" : t.replayStart) : end ? t.orMore(n) : n,
        end ? Math.max(inner.x + 44, Math.min(inner.x + inner.w - 44, x)) : x,
        bottom + 22,
      );
    }
    ctx.setLineDash([]);
  };
  if (!follow) return { scene: { key: "replay", engrave: true, glide: true, pearls, under: under(inner.y) }, captions: [] };

  // The followed company's chart takes the top, and everyone else moves below it.
  // Squeezing only the height and the pearls keeps each one above its own change.
  // The smallest phones have room for the chart only.
  const both = inner.h >= 180;
  const strip = both ? inner.h * 0.31 : 0;
  const squeeze = strip / (inner.h * 0.84);
  const middle = bottom - strip / 2;
  const left = narrow ? 36 : 56;
  const box = { x: inner.x + left, y: inner.y + 8, w: inner.w - left - (narrow ? 14 : 30), h: inner.h * (both ? 0.57 : 1) - 8 };
  const { points, ticks } = chartOf(follow.d, follow.price, box, box.h > 220 ? 5 : 3);
  const me = points[week]!;
  const floor = box.y + box.h;
  return {
    chart: box,
    spots: points.map((p, w) => ({ id: weekId(w), x: p.x, y: p.y })),
    scene: {
      key: `replay-${follow.d.id}`,
      engrave: true,
      glide: true,
      pearls: (both ? pearls : pearls.filter((p) => p.id === follow.d.id)).map((p) =>
        p.id === follow.d.id
          ? { ...p, x: me.x, y: me.y, r: Math.max(8, Math.min(narrow ? 11 : 17, p.r)) }
          : { ...p, y: middle + (p.y - (inner.y + inner.h / 2)) * squeeze, r: p.r * squeeze },
      ),
      under(ctx, s) {
        under(both ? bottom - strip : null)!(ctx, s);
        // Price up the side, months along the bottom.
        ctx.lineWidth = 1;
        ctx.textAlign = "right";
        ticks.forEach((k) => {
          ctx.strokeStyle = text(s, 0.16);
          ctx.beginPath();
          ctx.moveTo(box.x, k.y);
          ctx.lineTo(box.x + box.w, k.y);
          ctx.stroke();
          ctx.fillStyle = text(s, 0.9);
          ctx.fillText(k.label, box.x - 9, k.y + 4);
        });
        ctx.strokeStyle = text(s, 0.5);
        ctx.beginPath();
        ctx.moveTo(box.x, box.y);
        ctx.lineTo(box.x, floor);
        ctx.lineTo(box.x + box.w, floor);
        ctx.stroke();
        ctx.textAlign = "left";
        ctx.fillText(follow.currency, box.x + 7, box.y + 7);
        ctx.textAlign = "center";
        let free = -Infinity;
        points.forEach((p, w) => {
          // The first week is often the tail of a month, so start with the next one.
          if (w === 0 || months[w] === months[w - 1]) return;
          ctx.beginPath();
          ctx.moveTo(p.x, floor);
          ctx.lineTo(p.x, floor + 5);
          ctx.stroke();
          const half = ctx.measureText(months[w]!).width / 2;
          if (p.x - half < free + 6) return;
          free = p.x + half;
          ctx.fillText(months[w]!, p.x, floor + 19);
        });
        const now = s.at(follow.d.id);
        if (!now) return;
        const line = (colour: string, width: number) => {
          ctx.strokeStyle = colour;
          ctx.lineWidth = width;
          ctx.lineJoin = "round";
          ctx.beginPath();
          points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
          ctx.stroke();
        };
        // The weeks still to come are faint; those behind the pearl are strung.
        line(text(s, 0.34), 1.4);
        ctx.save();
        ctx.globalAlpha = s.appear;
        ctx.beginPath();
        ctx.rect(box.x - 10, 0, now.x - box.x + 10, floor + 10);
        ctx.clip();
        line("rgb(40 0 8 / 0.5)", 4.5);
        line("#f3c56f", 1.8);
        const bead = Math.min(4.6, (box.w / points.length) * 0.36);
        for (const p of points) {
          ctx.fillStyle = p.change >= 0.005 ? "#fff6f2" : p.change <= -0.005 ? "#170a0f" : "#a08f92";
          ctx.strokeStyle = "rgb(40 0 8 / 0.55)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(p.x, p.y, bead, 0, 7);
          ctx.fill();
          if (bead > 3) ctx.stroke();
        }
        ctx.restore();
      },
      over(ctx, s) {
        const now = s.at(follow.d.id);
        if (!now) return;
        ctx.strokeStyle = "#ffd98a";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(now.x, now.y, now.r + 4, 0, 7);
        ctx.stroke();
        const label = `${names.get(follow.d.id)}  ${ltr(`${fmtPrice((follow.price * follow.d.series[week]!) / 1000)} ${follow.currency}`)}`;
        ctx.font = `600 ${narrow ? 13 : 15}px ${FACE}`;
        const w = ctx.measureText(label).width + 24;
        const x = Math.max(box.x + 4, Math.min(box.x + box.w + (narrow ? 10 : 26) - w, now.x - w / 2));
        // Above or below the pearl, wherever it hides less of the line.
        const hides = (y: number) => points.filter((p) => p.x > x - 6 && p.x < x + w + 6 && p.y > y - 6 && p.y < y + 36).length;
        const above = now.y - now.r - 44;
        const below = now.y + now.r + 14;
        const y = above < inner.y - (both ? 14 : 48) || (below + 30 < floor && hides(below) < hides(above)) ? below : above;
        ctx.fillStyle = "#fffafa";
        ctx.beginPath();
        ctx.roundRect(x, y, w, 30, 15);
        ctx.fill();
        ctx.textAlign = "center";
        ctx.fillStyle = "#26070e";
        ctx.fillText(label, x + w / 2, y + 20);
      },
    },
    captions: [],
  };
}

/** Someone's own companies on a gold thread. */
export function mineView(quotes: Quote[], region: Region, period: Period, t: Strings): View {
  const { pearls, thread } = necklace(quotes.map((q) => toItem(q, period, t)), region);
  return {
    scene: {
      key: "mine",
      engrave: true,
      pearls,
      under(ctx, s) {
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = `rgb(247 214 150 / ${0.9 * s.appear})`;
        ctx.beginPath();
        thread.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
        ctx.stroke();
        // A clasp at each end.
        ctx.fillStyle = `rgb(243 197 111 / ${s.appear})`;
        for (const p of [thread[0]!, thread.at(-1)!]) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 5, 0, 7);
          ctx.fill();
        }
      },
    },
    captions: [],
  };
}

const heaps = new Map<string, ReturnType<typeof heap>>();

export function weighView(left: Token[], right: Token[], quotes: Quote[], region: Region, t: Strings): View {
  const sides = [left, right].map((t) => panCompanies(t, quotes));
  const items = sides.map((qs) => qs.map((q) => toItem(q, "d", t)));
  const arm = Math.min(region.w * 0.255, 330);
  const spec = bowl(Math.min(arm * 0.86, region.h * 0.31));
  const k = Math.min(heapScale(items, spec), (spec.curve * 0.8) / unitRadius(1e9));
  const cx = region.x + region.w / 2;
  const swing = arm * Math.sin(0.2);
  const cord = Math.max(70, Math.min(region.h * 0.42, spec.curve * 1.28));
  const tall = cord + spec.depth + swing * 2 + 40;
  const by = region.y + Math.max(34, (region.h - tall) / 2 + 20) + swing * 0.4;
  const angle = tilt(weightOf(sides[0]!), weightOf(sides[1]!));

  const pearls = items.flatMap((side, i) => {
    const key = `${(i ? right : left).join("+")}|${k.toFixed(3)}|${spec.half.toFixed(0)}|${quotes.length}`;
    let h = heaps.get(key);
    if (!h) heaps.set(key, (h = heap(side, k, spec)));
    if (heaps.size > 40) heaps.clear();
    const px = cx + (i ? arm : -arm);
    return h.map((p) => ({ ...p, ...side.find((s) => s.id === p.id)!, x: px + p.x, y: by + cord + spec.depth + p.y - 3, r: p.r, pan: i as 0 | 1 }));
  });
  // A company in both pans can only be drawn once per id.
  const seen = new Set<string>();
  for (const p of pearls) {
    if (seen.has(p.id)) p.id += "~2";
    seen.add(p.id);
  }

  const ends = (a: number) =>
    [
      { x: cx - arm * Math.cos(a), y: by - arm * Math.sin(a) },
      { x: cx + arm * Math.cos(a), y: by + arm * Math.sin(a) },
    ] as const;

  const bowlPath = (ctx: CanvasRenderingContext2D, x: number, y: number) => {
    const half = Math.asin(spec.half / spec.curve);
    ctx.beginPath();
    ctx.arc(x, y + spec.depth - spec.curve, spec.curve, Math.PI / 2 - half, Math.PI / 2 + half);
  };

  return {
    scene: {
      key: "weigh",
      engrave: true,
      pearls,
      beam: {
        angle,
        shift: (a, pan) => {
          const e = ends(a)[pan];
          return { x: e.x - (cx + (pan ? arm : -arm)), y: e.y - by };
        },
      },
      under(ctx, s) {
        for (const e of ends(s.beam)) {
          ctx.save();
          bowlPath(ctx, e.x, e.y + cord);
          ctx.closePath();
          ctx.fillStyle = `rgb(20 0 5 / ${0.34 * s.appear})`;
          ctx.fill();
          ctx.restore();
        }
      },
      over(ctx, s) {
        ctx.save();
        ctx.globalAlpha = s.appear;
        ctx.lineCap = "round";
        const shade = "rgb(20 0 5 / 0.35)";
        const brass = (y: number, d: number) => {
          const g = ctx.createLinearGradient(0, y - d, 0, y + d);
          g.addColorStop(0, "#fbe3a6");
          g.addColorStop(0.35, "#e0ae52");
          g.addColorStop(1, "#8b5a1c");
          return g;
        };
        const [L, R] = ends(s.beam);
        // Hanging cord and hook.
        ctx.strokeStyle = "#f4d79a";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, region.x > 100 ? region.y - 80 : region.y);
        ctx.lineTo(cx, by - 14);
        ctx.stroke();
        for (const e of [L, R]) {
          const y = e.y + cord;
          ctx.lineWidth = 1.3;
          ctx.strokeStyle = "rgb(247 214 150 / 0.8)";
          for (const dx of [-spec.half, spec.half]) {
            ctx.beginPath();
            ctx.moveTo(e.x, e.y + 5);
            ctx.lineTo(e.x + dx, y);
            ctx.stroke();
          }
          ctx.save();
          ctx.translate(4, 6);
          bowlPath(ctx, e.x, y);
          ctx.strokeStyle = shade;
          ctx.lineWidth = 8;
          ctx.stroke();
          ctx.restore();
          bowlPath(ctx, e.x, y);
          ctx.strokeStyle = brass(y + spec.depth * 0.55, spec.depth * 0.6);
          ctx.lineWidth = 7;
          ctx.stroke();
          ctx.strokeStyle = "rgb(255 243 210 / 0.6)";
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.fillStyle = "#f7d68e";
          for (const dx of [-spec.half, spec.half]) {
            ctx.beginPath();
            ctx.arc(e.x + dx, y, 5, 0, 7);
            ctx.fill();
          }
        }
        // Beam: a tapered brass rod.
        ctx.save();
        ctx.translate(cx, by);
        ctx.rotate(s.beam);
        for (const [dx, dy, fill] of [
          [4, 7, shade],
          [0, 0, brass(0, 9)],
        ] as const) {
          ctx.beginPath();
          ctx.moveTo(-arm + dx, -2.5 + dy);
          ctx.quadraticCurveTo(-arm * 0.3 + dx, -4 + dy, dx, -9 + dy);
          ctx.quadraticCurveTo(arm * 0.3 + dx, -4 + dy, arm + dx, -2.5 + dy);
          ctx.lineTo(arm + dx, 2.5 + dy);
          ctx.quadraticCurveTo(arm * 0.3 + dx, 4 + dy, dx, 8 + dy);
          ctx.quadraticCurveTo(-arm * 0.3 + dx, 4 + dy, -arm + dx, 2.5 + dy);
          ctx.closePath();
          ctx.fillStyle = fill;
          ctx.fill();
        }
        ctx.beginPath();
        ctx.moveTo(-3.5, 6);
        ctx.lineTo(0, 34);
        ctx.lineTo(3.5, 6);
        ctx.fillStyle = "#f7d68e";
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = brass(by, 12);
        for (const [x, y, r] of [
          [cx, by, 11],
          [L.x, L.y, 6],
          [R.x, R.y, 6],
        ] as const) {
          ctx.beginPath();
          ctx.arc(x, y, r, 0, 7);
          ctx.fill();
        }
        ctx.restore();
      },
    },
    captions: [],
  };
}
