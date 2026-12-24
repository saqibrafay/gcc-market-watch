import { packEnclose, packSiblings } from "d3-hierarchy";

// Where every pearl lies. Pure functions: data and a rectangle in, positions
// out, all in CSS pixels. The engine (engine.ts) does the moving and drawing.
//
// A pearl's weight goes with its volume, so radius is the cube root of market
// cap. That is what lets a $1.7T company and a $19M one share a table.

export type Region = { x: number; y: number; w: number; h: number };
export type Item = { id: string; weight: number; tone: number; label?: string; sub?: string };
export type Pearl = Item & { x: number; y: number; r: number; /** Weighing pan: 0 left, 1 right. */ pan?: 0 | 1 };
export type Cluster = { key: string; x: number; y: number; r: number };

const MIN_WEIGHT = 5e6;
export const unitRadius = (weight: number) => Math.cbrt(Math.max(weight, MIN_WEIGHT) / 1e9);

/**
 * −1 … 1 for the pearl's colour. Any rise is clearly white and any fall clearly
 * black, however small, and strength shows on top. `full` is the % that saturates.
 */
export function toneOf(change: number | undefined, full: number) {
  if (change == null || Math.abs(change) < 0.005) return 0;
  return Math.sign(change) * (0.4 + 0.6 * Math.min(1, Math.abs(change) / full));
}

type C = { x: number; y: number; r: number };
type Start = { squash: number; turn: number };
type Fit = Start & { scale: number; at: C[] };

const STARTS: Start[] = [0.6, 1, 1.5, 2.2, 3.2, 4.5].flatMap((squash) => [0, 1.3, 2.6, 4.1].map((turn) => ({ squash, turn })));

/** Pull circles together inside a box of the given aspect ratio without overlaps. Best fit first. */
function arrange(circles: C[], aspect: number, starts: Start[]): Fit[] {
  return starts
    .map(({ squash, turn }) => {
      const at = circles.map((c, i) => {
        const a = turn + i * 2.39996;
        const d = i === 0 ? 0 : circles[0]!.r + Math.sqrt(i) * c.r;
        return { x: Math.cos(a) * d * aspect, y: Math.sin(a) * d, r: c.r };
      });
      for (let step = 0; step < 220; step++) {
        const pull = 0.05 * (1 - step / 240);
        for (const c of at) {
          c.x -= c.x * pull;
          c.y -= c.y * Math.min(0.5, pull * squash);
        }
        for (let pass = 0; pass < 4; pass++) separate(at);
      }
      const x0 = Math.min(...at.map((c) => c.x - c.r));
      const x1 = Math.max(...at.map((c) => c.x + c.r));
      const y0 = Math.min(...at.map((c) => c.y - c.r));
      const y1 = Math.max(...at.map((c) => c.y + c.r));
      const scale = Math.min(aspect / (x1 - x0), 1 / (y1 - y0));
      const mx = (x0 + x1) / 2;
      const my = (y0 + y1) / 2;
      return { squash, turn, scale, at: at.map((c) => ({ x: c.x - mx, y: c.y - my, r: c.r })) };
    })
    .sort((a, b) => b.scale - a.scale);
}

function separate(at: C[]) {
  for (let i = 0; i < at.length; i++) {
    for (let j = i + 1; j < at.length; j++) {
      const a = at[i]!;
      const b = at[j]!;
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      let d = Math.hypot(dx, dy);
      const need = a.r + b.r;
      if (d >= need) continue;
      if (d < 1e-6) {
        dx = 1e-3 * (i + 1);
        dy = 1e-3 * (j + 1);
        d = Math.hypot(dx, dy);
      }
      const ma = a.r * a.r;
      const mb = b.r * b.r;
      const push = (need - d) / d;
      a.x -= dx * push * (mb / (ma + mb));
      a.y -= dy * push * (mb / (ma + mb));
      b.x += dx * push * (ma / (ma + mb));
      b.y += dy * push * (ma / (ma + mb));
    }
  }
}

/** Pearls gathered into one pile per group, largest in the middle, with room for a caption under each pile. */
export function piles(
  groups: { key: string; items: Item[] }[],
  region: Region,
  opts: { caption?: number; captionWidth?: number; maxRadius?: number } = {},
): { pearls: Pearl[]; clusters: Cluster[] } {
  const { caption = 54, captionWidth = 92, maxRadius = 210 } = opts;
  const filled = groups.filter((g) => g.items.length > 0);
  if (filled.length === 0 || region.w <= 0 || region.h <= 0) return { pearls: [], clusters: [] };

  const packed = filled
    .map((g) => {
      const items = [...g.items].sort((a, b) => b.weight - a.weight);
      const circles = packSiblings(
        items.map((it) => {
          const u = unitRadius(it.weight);
          return { x: 0, y: 0, r: u * 1.03 + 0.035, u, it };
        }),
      );
      const e = packEnclose(circles)!;
      return { key: g.key, circles, e };
    })
    .sort((a, b) => b.e.r - a.e.r);

  // Captions have a fixed pixel size, so their share depends on the scale: refine twice.
  let k = 0;
  let placed: Fit | null = null;
  let starts = STARTS;
  for (let pass = 0; pass < 4; pass++) {
    const cap = k ? caption / 2 / k : 0;
    const half = k ? captionWidth / 2 / k : 0;
    const fits = arrange(
      packed.map((p) => ({ x: 0, y: 0, r: Math.max(p.e.r + cap, half) })),
      region.w / region.h,
      starts,
    );
    placed = fits[0]!;
    k = placed.scale * region.h;
    starts = fits.slice(0, 5);
  }
  const biggest = Math.max(...packed.flatMap((p) => p.circles.map((c) => c.u)));
  const kr = Math.min(k, maxRadius / biggest);

  const cx = region.x + region.w / 2;
  const cy = region.y + region.h / 2;
  const pearls: Pearl[] = [];
  const clusters: Cluster[] = [];
  packed.forEach((p, i) => {
    const at = placed!.at[i]!;
    const gx = cx + at.x * k;
    const gy = cy + at.y * k - caption / 2;
    clusters.push({ key: p.key, x: gx, y: gy, r: p.e.r * kr });
    for (const c of p.circles) {
      pearls.push({ ...c.it, x: gx + (c.x - p.e.x) * kr, y: gy + (c.y - p.e.y) * kr, r: c.u * kr });
    }
  });
  return { pearls, clusters };
}

/**
 * Pearls laid along a % axis: x is the change, stacked just far enough not to
 * touch. Unchanged companies share a band in the middle, since on a quiet day
 * they would otherwise form one endless column at zero.
 */
export function byMove(
  items: (Item & { value: number })[],
  region: Region,
  domain: number,
  maxRadius = 120,
): { pearls: Pearl[]; xOf: (v: number) => number; band: { x: number; w: number } | null; zeroY: number } {
  const cy = region.y + region.h / 2;
  const cx = region.x + region.w / 2;
  const isFlat = (v: number) => Math.abs(v) < 0.005;
  const flatShare = items.length ? items.filter((it) => isFlat(it.value)).length / items.length : 0;
  const bandW = flatShare > 0.02 ? region.w * Math.min(0.24, 0.07 + flatShare * 0.6) : 0;
  const half = (region.w - bandW) / 2;
  const sorted = [...items].sort((a, b) => b.weight - a.weight);
  const biggest = sorted.length ? unitRadius(sorted[0]!.weight) : 1;
  const edge = Math.min(half * 0.08, 24);
  const xOf = (v: number) => {
    const t = Math.max(-1, Math.min(1, v / domain));
    return cx + (Math.sign(t) * bandW) / 2 + t * (half - edge);
  };

  const attempt = (k: number) => {
    const done: Pearl[] = [];
    let reach = 0;
    const lowest = (x: number, r: number) => {
      const blocks: [number, number][] = [];
      for (const p of done) {
        const need = p.r + r + 0.8;
        const dx = Math.abs(p.x - x);
        if (dx < need) {
          const s = Math.sqrt(need * need - dx * dx);
          blocks.push([p.y - s, p.y + s]);
        }
      }
      if (!blocks.some(([a, b]) => a < 0 && b > 0)) return 0;
      let best = Infinity;
      for (const [a, b] of blocks) {
        for (const c of [a, b]) {
          if (Math.abs(c) < Math.abs(best) && !blocks.some(([p, q]) => c > p + 1e-6 && c < q - 1e-6)) best = c;
        }
      }
      return best;
    };
    for (const it of sorted) {
      const r = unitRadius(it.weight) * k;
      let x = 0;
      let y = Infinity;
      if (isFlat(it.value) && bandW) {
        const room = Math.max(0, bandW / 2 - r - 6);
        for (let i = -6; i <= 6; i++) {
          const tx = cx + (i / 6) * room;
          const ty = lowest(tx, r);
          if (Math.abs(ty) + Math.abs(i) * 0.5 < Math.abs(y)) [x, y] = [tx, ty];
        }
      } else {
        x = Math.max(region.x + r, Math.min(region.x + region.w - r, xOf(it.value)));
        y = lowest(x, r);
      }
      reach = Math.max(reach, Math.abs(y) + r);
      done.push({ ...it, x, y, r });
    }
    return { done, reach };
  };

  let lo = 0.5;
  let hi = maxRadius / biggest;
  let ok = attempt(lo);
  for (let i = 0; i < 7; i++) {
    const mid = (lo + hi) / 2;
    const t = attempt(mid);
    if (t.reach <= region.h / 2) {
      lo = mid;
      ok = t;
    } else hi = mid;
  }
  return {
    pearls: ok.done.map((p) => ({ ...p, y: p.y + cy })),
    xOf,
    band: bandW ? { x: cx - bandW / 2, w: bandW } : null,
    zeroY: cy,
  };
}

/**
 * A graduated necklace: the heaviest pearl hangs lowest and the rest run up both
 * sides, each touching the last. `thread` is the curve they hang on.
 */
export function necklace(items: Item[], region: Region): { pearls: Pearl[]; thread: { x: number; y: number }[] } {
  const sorted = [...items].sort((a, b) => b.weight - a.weight);
  const cx = region.x + region.w / 2;
  const top = region.y + 12;
  const half = Math.min(region.w * 0.46, region.h * 0.95);
  const curve = (bottom: number) =>
    Array.from({ length: 1201 }, (_, i) => {
      const u = i / 600 - 1;
      return { x: cx + half * u * (1 - 0.16 * u ** 6), y: bottom - (bottom - top) * Math.abs(u) ** 2.3 };
    });
  const string = (k: number): Pearl[] | null => {
    const size = (it: Item) => unitRadius(it.weight) * k;
    if (!sorted.length) return [];
    const bottom = region.y + region.h - size(sorted[0]!) - 6;
    if (bottom < top + region.h * 0.4) return null;
    const path = curve(bottom);
    const out: Pearl[] = [{ ...sorted[0]!, ...path[600]!, r: size(sorted[0]!) }];
    // Second right, third left, and so on up.
    const ends = [
      { at: 600, last: out[0]! },
      { at: 600, last: out[0]! },
    ];
    for (let i = 1; i < sorted.length; i++) {
      const side = (i - 1) % 2;
      const end = ends[side]!;
      const r = size(sorted[i]!);
      const clear = (p: { x: number; y: number }) => out.every((o) => Math.hypot(p.x - o.x, p.y - o.y) >= o.r + r + 1);
      let at = end.at;
      do at += side ? -1 : 1;
      while (path[at] && !clear(path[at]!));
      const p = path[at];
      if (!p || p.y - r < region.y || p.x - r < region.x || p.x + r > region.x + region.w) return null;
      const pearl = { ...sorted[i]!, ...p, r };
      out.push(pearl);
      ends[side] = { at, last: pearl };
    }
    return out;
  };
  let lo = 0;
  let hi = sorted.length ? Math.min(150, region.h * 0.2, region.w * 0.2) / unitRadius(sorted[0]!.weight) : 0;
  let pearls = string(hi);
  for (let i = 0; !pearls && i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (string(mid)) lo = mid;
    else hi = mid;
    if (i === 24) pearls = string(lo);
  }
  const first = pearls?.[0];
  return { pearls: pearls ?? [], thread: curve(first ? first.y : region.y + region.h * 0.8) };
}

export type BowlSpec = { /** Half the width of the bowl's mouth. */ half: number; /** Curve radius. */ curve: number; depth: number };
export const bowl = (half: number): BowlSpec => {
  const curve = half * 1.16;
  return { half, curve, depth: curve - Math.sqrt(curve * curve - half * half) };
};

/**
 * Pearls resting in a bowl, seen from the side. (0, 0) is the bowl's lowest
 * point and y grows downwards. Settled with a small deterministic simulation.
 */
export function heap(items: Item[], k: number, spec: BowlSpec): Pearl[] {
  const sorted = [...items].sort((a, b) => b.weight - a.weight);
  const at = packSiblings(sorted.map((it) => ({ x: 0, y: 0, r: unitRadius(it.weight) * k * 1.01, it })));
  const inner = spec.curve;
  for (const c of at) c.y -= inner * 0.9;
  const steps = at.length > 300 ? 90 : 170;
  for (let s = 0; s < steps; s++) {
    // The last steps have no gravity: they only undo the squeeze at the bottom.
    const g = s < steps - 30 ? inner * 0.012 : 0;
    for (const c of at) c.y += g;
    at.sort((a, b) => a.x - a.r - (b.x - b.r));
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < at.length; i++) {
        const a = at[i]!;
        for (let j = i + 1; j < at.length; j++) {
          const b = at[j]!;
          if (b.x - b.r > a.x + a.r + 2) break;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const need = a.r + b.r;
          const d2 = dx * dx + dy * dy;
          if (d2 >= need * need || d2 === 0) continue;
          const d = Math.sqrt(d2);
          const wa = a.r * a.r;
          const wb = b.r * b.r;
          const push = (need - d) / d;
          const ka = (wb / (wa + wb)) * push;
          const kb = (wa / (wa + wb)) * push;
          a.x -= dx * ka;
          a.y -= dy * ka;
          b.x += dx * kb;
          b.y += dy * kb;
        }
      }
      for (const c of at) {
        // Stay inside the circle the bowl is cut from.
        const oy = c.y + inner;
        const d = Math.hypot(c.x, oy);
        const lim = Math.max(0, inner - c.r);
        if (d > lim && d > 0) {
          c.x *= lim / d;
          c.y = (oy * lim) / d - inner;
        }
        // Above the lip the pearls round off into a mound rather than spill over the sides.
        if (c.y < -spec.depth) {
          const up = (-spec.depth - c.y) / spec.half;
          const side = Math.max(0, spec.half * Math.sqrt(Math.max(0.02, 1 - up * up)) - c.r * 0.6);
          c.x = Math.max(-side, Math.min(side, c.x));
        }
      }
    }
  }
  return at.map((c) => ({ ...c.it, x: c.x, y: c.y, r: c.r / 1.01 }));
}

/** Pixels per unit radius so that the fuller of two pans fits its bowl. */
export function heapScale(sides: Item[][], spec: BowlSpec) {
  let k = Infinity;
  for (const side of sides) {
    if (side.length === 0) continue;
    const area = side.reduce((s, it) => s + unitRadius(it.weight) ** 2, 0);
    k = Math.min(k, spec.curve * Math.sqrt(0.44 / area), (spec.curve * 0.8) / Math.max(...side.map((it) => unitRadius(it.weight))));
  }
  return Number.isFinite(k) ? k : 1;
}

/** Beam angle in radians: level when equal, leaning further the bigger the ratio. */
export function tilt(left: number, right: number, max = 0.2) {
  if (left <= 0 && right <= 0) return 0;
  if (left <= 0) return max;
  if (right <= 0) return -max;
  return -max * Math.tanh(Math.log(left / right) * 1.4);
}

export type Bead = { from: string; to: string; close: number; change: number; volume: number };

/** Daily bars → beads: one per trading day, or one per calendar week for long ranges. */
export function toBeads(
  bars: { time: string; close: number; volume?: number | null }[],
  days: number,
  weekly: boolean,
): Bead[] {
  const last = bars.at(-1);
  if (!last) return [];
  const from = new Date(new Date(last.time).getTime() - days * 86_400_000).toISOString().slice(0, 10);
  const week = (t: string) => Math.floor((new Date(t).getTime() / 86_400_000 + 4) / 7); // weeks start on Sunday
  const out: Bead[] = [];
  let prevClose: number | null = null;
  let current: { key: number; bead: Bead; base: number } | null = null;
  bars.forEach((b, i) => {
    const key = weekly ? week(b.time) : i;
    if (!current || current.key !== key) {
      const base: number = prevClose ?? b.close;
      current = { key, base, bead: { from: b.time, to: b.time, close: b.close, change: 0, volume: 0 } };
      if (b.time >= from) out.push(current.bead);
    }
    current.bead.to = b.time;
    current.bead.close = b.close;
    current.bead.volume += b.volume ?? 0;
    current.bead.change = current.base ? (b.close / current.base - 1) * 100 : 0;
    prevClose = b.close;
  });
  return out;
}

/** Round tick values covering [lo, hi]. */
export function ticks(lo: number, hi: number, count = 4): number[] {
  const span = hi - lo || Math.abs(hi) || 1;
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-6; v += step) out.push(Number(v.toPrecision(10)));
  return out;
}

/** Beads strung along the price: x is time, y is the closing price, size is volume. */
export function strand(beads: Bead[], region: Region, full: number) {
  const lo = Math.min(...beads.map((b) => b.close));
  const hi = Math.max(...beads.map((b) => b.close));
  const pad = (hi - lo) * 0.08 || Math.abs(hi) * 0.02 || 1;
  const yOf = (v: number) => region.y + region.h - ((v - (lo - pad)) / (hi - lo + pad * 2)) * region.h;
  const gap = region.w / Math.max(1, beads.length);
  const top = Math.max(1, ...beads.map((b) => b.volume));
  const pearls: Pearl[] = beads.map((b, i) => ({
    id: `day:${b.from}`,
    weight: b.volume,
    tone: toneOf(b.change, full),
    x: region.x + gap * (i + 0.5),
    y: yOf(b.close),
    // On a phone the beads may touch; any smaller and their colour is lost.
    r: Math.max(2.9, Math.min(17, gap * 0.66)) * (0.55 + 0.45 * Math.cbrt(b.volume / top)),
  }));
  return { pearls, yOf, ticks: ticks(lo - pad * 0.5, hi + pad * 0.5) };
}
