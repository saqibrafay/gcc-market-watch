import { packEnclose, packSiblings } from "d3-hierarchy";
import { unitRadius, type Region } from "./layout";

// The replay: every pearl starts in one heap and drifts left or right by how far
// its price has moved since the first week. Each frame starts from the last one,
// so pearls push past each other instead of jumping. Pure and deterministic.

export type Drifter = { id: string; /** Market value now, in USD. */ weight: number; /** One close per week; the latest is 1000. */ series: number[] };
export type Spot = { id: string; x: number; y: number; r: number };

/** % change at which the axis ends. */
export const FULL = 75;
export const since = (d: Drifter, week: number) => (d.series[week]! / d.series[0]! - 1) * 100;
/** % change over the last four weeks. One week alone flips so often that the whole table flickers. */
export function recent(d: Drifter, week: number) {
  return (d.series[week]! / d.series[Math.max(0, week - 4)]! - 1) * 100;
}
export const valueAt = (d: Drifter, week: number) => (d.weight * d.series[week]!) / 1000;

/** The axis is stretched around zero, where most companies are. */
export function driftX(change: number, region: Region) {
  const t = Math.sign(change) * Math.min(1, Math.abs(change) / FULL) ** 0.7;
  return region.x + region.w / 2 + t * (region.w / 2 - 30);
}

type Body = { d: Drifter; u: number[]; x: number; y: number; r: number };

/** Frames in order, worked out as they are needed and kept. */
export function createDrift(drifters: Drifter[], region: Region) {
  const bodies: Body[] = drifters.map((d) => ({ d, u: d.series.map((_, w) => unitRadius(valueAt(d, w))), x: 0, y: 0, r: 0 }));
  // Scale so the opening heap, and the largest pearl at any time, fit the table.
  const area = Math.max(...(bodies[0]?.u ?? [1]).map((_, w) => bodies.reduce((s, b) => s + b.u[w]! ** 2, 0)), 1e-9);
  const k = (Math.min(region.w, region.h) / 2) * Math.min(0.78 / Math.sqrt(area / 0.82), 1);
  const cx = region.x + region.w / 2;
  const cy = region.y + region.h / 2;
  const frames: Spot[][] = [];

  const separate = (passes: number) => {
    for (let pass = 0; pass < passes; pass++) {
      bodies.sort((a, b) => a.x - a.r - (b.x - b.r));
      for (let i = 0; i < bodies.length; i++) {
        const a = bodies[i]!;
        for (let j = i + 1; j < bodies.length; j++) {
          const b = bodies[j]!;
          if (b.x - b.r > a.x + a.r + 1) break;
          const dx = b.x - a.x;
          const dy = b.y - a.y || 1e-3 * (i % 2 ? 1 : -1);
          const need = a.r + b.r + 0.6;
          const d2 = dx * dx + dy * dy;
          if (d2 >= need * need) continue;
          const dist = Math.sqrt(d2) || 1e-3;
          const push = (need - dist) / dist;
          const ka = (b.r ** 2 / (a.r ** 2 + b.r ** 2)) * push;
          const kb = push - ka;
          a.x -= dx * ka;
          a.y -= dy * ka;
          b.x += dx * kb;
          b.y += dy * kb;
        }
      }
      for (const b of bodies) {
        b.x = Math.max(region.x + b.r, Math.min(region.x + region.w - b.r, b.x));
        b.y = Math.max(region.y + b.r, Math.min(region.y + region.h - b.r, b.y));
      }
    }
  };

  const next = () => {
    const week = frames.length;
    for (const b of bodies) b.r = b.u[week]! * k;
    if (week === 0) {
      const packed = packSiblings([...bodies].sort((a, b) => b.r - a.r).map((b) => ({ x: 0, y: 0, r: b.r + 0.4, b })));
      const e = packed.length ? packEnclose(packed)! : { x: 0, y: 0 };
      for (const p of packed) {
        p.b.x = cx + p.x - e.x;
        p.b.y = cy + p.y - e.y;
      }
    } else {
      // Pull towards the right place, gently enough that the pushing apart wins, then
      // only push. Tuned on a real year: next to no overlaps, about 17 ms a week.
      for (let step = 0; step < 8; step++) {
        const ease = 1 - step / 8;
        for (const b of bodies) {
          b.x += (driftX(since(b.d, week), region) - b.x) * 0.1 * ease;
          b.y += (cy - b.y) * 0.01 * ease;
        }
        separate(5);
      }
      separate(60);
    }
    frames.push(bodies.map((b) => ({ id: b.d.id, x: b.x, y: b.y, r: b.r })));
  };

  return {
    frame(week: number): Spot[] {
      while (frames.length <= week) next();
      return frames[week]!;
    },
    /** Prepares one more frame if any are left; call between other work so scrubbing stays quick. */
    ahead(weeks: number) {
      if (frames.length < weeks) next();
      return frames.length < weeks;
    },
  };
}
export type Drift = ReturnType<typeof createDrift>;

/** A followed company's year as a chart: weeks across, price up. `price` is the latest one. */
export function chartOf(d: Drifter, price: number, box: Region, rows: number) {
  const prices = d.series.map((s) => (price * s) / 1000);
  const top = Math.max(...prices);
  const low = Math.min(...prices);
  const pad = (top - low) * 0.08 || top * 0.02 || 1;
  const from = low - pad;
  const span = top - low + pad * 2;
  const y = (v: number) => box.y + box.h * (1 - (v - from) / span);
  // Round steps: 1, 2 or 5 times a power of ten.
  const unit = 10 ** Math.floor(Math.log10(span / rows));
  const step = unit * [1, 2, 5, 10].find((m) => m * unit * rows >= span * 0.999)!;
  const digits = Math.max(0, -Math.floor(Math.log10(step) + 1e-9));
  const ticks: { y: number; label: string }[] = [];
  for (let i = Math.ceil(from / step); i * step <= from + span; i++) {
    ticks.push({ y: y(i * step), label: (i * step).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits }) });
  }
  const points = prices.map((v, w) => ({
    x: box.x + (w / Math.max(1, prices.length - 1)) * box.w,
    y: y(v),
    change: w ? (v / prices[w - 1]! - 1) * 100 : 0,
  }));
  return { box, points, ticks };
}

export type YearWeek = { /** Market value of all of them, USD. */ total: number; /** % change of that in the week. */ change: number; /** The company that moved it most. */ mover?: { id: string; change: number } };

/** What happened each week, taking the companies together. */
export function yearOf(drifters: Drifter[]): YearWeek[] {
  const out: YearWeek[] = [];
  for (let w = 0; w < (drifters[0]?.series.length ?? 0); w++) {
    let total = 0;
    let most = 0;
    let mover: YearWeek["mover"];
    for (const d of drifters) {
      const now = valueAt(d, w);
      total += now;
      if (w === 0) continue;
      const by = Math.abs(now - valueAt(d, w - 1));
      if (by > most) {
        most = by;
        mover = { id: d.id, change: (d.series[w]! / d.series[w - 1]! - 1) * 100 };
      }
    }
    out.push({ total, change: w ? (total / out[w - 1]!.total - 1) * 100 : 0, mover });
  }
  return out;
}
