import { describe, expect, it } from "vitest";
import { bowl, byMove, heap, heapScale, necklace, piles, strand, ticks, tilt, toBeads, toneOf, unitRadius, type Item, type Pearl } from "./layout";

const region = { x: 380, y: 80, w: 1000, h: 740 };

/** A Gulf-like spread: one giant, a few large companies and a long tail. */
const items = (n: number, seed = 1): Item[] =>
  Array.from({ length: n }, (_, i) => ({ id: `${seed}-${i}`, weight: (1.7e12 / seed) / (i + 1) ** 1.7, tone: 0 }));

/** The deepest overlap between any two pearls, as a share of the smaller one's radius. */
function worstOverlap(pearls: Pearl[]) {
  let worst = 0;
  for (let i = 0; i < pearls.length; i++) {
    for (let j = i + 1; j < pearls.length; j++) {
      const [a, b] = [pearls[i]!, pearls[j]!];
      worst = Math.max(worst, (a.r + b.r - Math.hypot(a.x - b.x, a.y - b.y)) / Math.min(a.r, b.r));
    }
  }
  return worst;
}

const inside = (p: Pearl, slack = 0.5) =>
  p.x - p.r >= region.x - slack &&
  p.x + p.r <= region.x + region.w + slack &&
  p.y - p.r >= region.y - slack &&
  p.y + p.r <= region.y + region.h + slack;

describe("size and colour", () => {
  it("makes a pearl's volume match the company's value", () => {
    expect((unitRadius(800e9) / unitRadius(100e9)) ** 3).toBeCloseTo(8);
  });

  it("never lets a tiny move look unchanged, or a flat one look like a move", () => {
    expect(toneOf(0.01, 5)).toBeGreaterThan(0.3);
    expect(toneOf(-0.01, 5)).toBeLessThan(-0.3);
    expect(toneOf(0, 5)).toBe(0);
    expect(toneOf(undefined, 5)).toBe(0);
    expect(toneOf(80, 5)).toBe(1);
  });
});

describe("necklace", () => {
  const narrow = { x: 10, y: 300, w: 340, h: 420 };
  it.each([1, 2, 7, 40])("strings %i pearls without overlaps, the heaviest lowest", (n) => {
    for (const area of [region, narrow]) {
      const { pearls } = necklace(items(n), area);
      expect(pearls).toHaveLength(n);
      expect(worstOverlap(pearls)).toBeLessThan(0.02);
      const heaviest = pearls.reduce((a, b) => (b.weight > a.weight ? b : a));
      expect(pearls.every((p) => p.y <= heaviest.y)).toBe(true);
      for (const p of pearls) {
        expect(p.x - p.r).toBeGreaterThanOrEqual(area.x);
        expect(p.x + p.r).toBeLessThanOrEqual(area.x + area.w);
        expect(p.y + p.r).toBeLessThanOrEqual(area.y + area.h);
      }
    }
  });

  it("still has a thread with nothing on it", () => {
    const { pearls, thread } = necklace([], region);
    expect(pearls).toEqual([]);
    expect(thread.every((p) => Number.isFinite(p.x + p.y))).toBe(true);
  });
});

describe("piles", () => {
  const groups = [270, 115, 76, 53, 10, 1].map((n, i) => ({ key: `g${i}`, items: items(n, i + 1) }));
  const { pearls, clusters } = piles(groups, region);

  it("places every company once, inside the cloth, without overlaps", () => {
    expect(pearls).toHaveLength(525);
    expect(new Set(pearls.map((p) => p.id)).size).toBe(525);
    expect(pearls.every((p) => inside(p))).toBe(true);
    expect(worstOverlap(pearls)).toBeLessThan(0.02);
  });

  it("uses one scale for every pile, so sizes compare across markets", () => {
    const k = pearls.map((p) => p.r / unitRadius(p.weight));
    expect(Math.max(...k) - Math.min(...k)).toBeLessThan(1e-6);
    expect(clusters).toHaveLength(6);
  });

  it("copes with nothing to show", () => {
    expect(piles([], region).pearls).toEqual([]);
    expect(piles(groups, { x: 0, y: 0, w: 0, h: 0 }).pearls).toEqual([]);
  });
});

describe("byMove", () => {
  it("orders pearls along the axis and keeps them apart", () => {
    const list = items(300).map((it, i) => ({ ...it, value: i % 6 === 0 ? 0 : Math.sin(i) * 4 }));
    const { pearls, band } = byMove(list, region, 5);
    expect(pearls).toHaveLength(300);
    expect(worstOverlap(pearls)).toBeLessThan(0.02);
    expect(pearls.every((p) => p.y - p.r >= region.y - 1 && p.y + p.r <= region.y + region.h + 1)).toBe(true);
    const value = new Map(list.map((l) => [l.id, l.value]));
    for (const p of pearls) {
      const v = value.get(p.id)!;
      const [left, right] = [band!.x, band!.x + band!.w];
      if (v > 0.005) expect(p.x).toBeGreaterThanOrEqual(right);
      else if (v < -0.005) expect(p.x).toBeLessThanOrEqual(left);
      else expect(p.x > left && p.x < right).toBe(true);
    }
  });
});

describe("the scale", () => {
  it("leans towards the heavier pan, and further the bigger the difference", () => {
    expect(tilt(1, 1)).toBeCloseTo(0);
    expect(tilt(2, 1)).toBeLessThan(0);
    expect(tilt(1, 2)).toBeGreaterThan(0);
    expect(Math.abs(tilt(3, 1))).toBeGreaterThan(Math.abs(tilt(1.2, 1)));
    expect(Math.abs(tilt(1000, 1))).toBeLessThanOrEqual(0.2);
    expect(tilt(5, 0)).toBe(-0.2);
    expect(tilt(0, 0)).toBe(0);
  });

  it("piles pearls in a pan without letting them through the bowl", () => {
    const spec = bowl(180);
    const list = items(400);
    const settled = heap(list, heapScale([list], spec), spec);
    expect(settled).toHaveLength(400);
    for (const p of settled) {
      if (p.y > -spec.depth) expect(Math.hypot(p.x, p.y + spec.curve) + p.r).toBeLessThanOrEqual(spec.curve + 1);
      else expect(Math.abs(p.x)).toBeLessThanOrEqual(spec.half);
    }
  });
});

describe("strands", () => {
  // Sunday 1 Nov 2026 to Thursday 12 Nov: two Gulf trading weeks.
  const bars = [100, 102, 101, 105, 110, 111, 108, 109, 107, 121].map((close, i) => ({
    time: `2026-11-${String(i < 5 ? i + 1 : i + 3).padStart(2, "0")}`,
    close,
    volume: 10,
  }));

  it("strings one bead per trading day", () => {
    const beads = toBeads(bars, 31, false);
    expect(beads).toHaveLength(10);
    expect(beads[1]!.change).toBeCloseTo(2);
  });

  it("starts weeks on Sunday and compares each with the close before it", () => {
    const beads = toBeads(bars, 31, true);
    expect(beads.map((b) => [b.from, b.to])).toEqual([
      ["2026-11-01", "2026-11-05"],
      ["2026-11-08", "2026-11-12"],
    ]);
    expect(beads[1]!.change).toBeCloseTo(10);
    expect(beads[1]!.volume).toBe(50);
  });

  it("only keeps the days asked for, but still knows the day before them", () => {
    const beads = toBeads(bars, 2, false);
    expect(beads.map((b) => b.close)).toEqual([109, 107, 121]);
    expect(beads[0]!.change).toBeCloseTo((109 / 108 - 1) * 100);
  });

  it("hangs higher prices higher, and survives a price that never moves", () => {
    const { pearls } = strand(toBeads(bars, 31, false), region, 3);
    expect(pearls.at(-1)!.y).toBeLessThan(pearls[0]!.y);
    const flat = strand(toBeads(bars.map((b) => ({ ...b, close: 5 })), 31, false), region, 3);
    expect(flat.pearls.every((p) => Number.isFinite(p.y) && inside(p))).toBe(true);
    expect(toBeads([], 31, false)).toEqual([]);
  });

  it("picks round tick values", () => {
    expect(ticks(0.68, 0.82)).toEqual([0.7, 0.75, 0.8]);
    expect(ticks(9, 41)).toEqual([10, 20, 30, 40]);
  });
});
