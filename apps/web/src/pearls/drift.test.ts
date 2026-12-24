import { describe, expect, it } from "vitest";
import { chartOf, createDrift, driftX, since,  yearOf, type Drifter } from "./drift";

const region = { x: 300, y: 20, w: 1000, h: 640 };
let seed = 3;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const drifters: Drifter[] = Array.from({ length: 600 }, (_, i) => {
  const lean = (random() - 0.5) * 0.02;
  let v = 1000;
  const series = Array.from({ length: 53 }, () => (v *= 1 + lean + (random() - 0.5) * 0.06));
  const end = series.at(-1)!;
  return { id: `X:${i}`, weight: i === 0 ? 1.7e12 : 1e7 + random() ** 6 * 1e11, series: series.map((s) => (s / end) * 1000) };
});

describe("createDrift", () => {
  const drift = createDrift(drifters, region);
  const week = (w: number) => drift.frame(w);

  it("keeps every pearl on the cloth in every week", () => {
    for (const w of [0, 20, 52]) {
      expect(week(w)).toHaveLength(600);
      for (const p of week(w)) {
        expect(p.x - p.r).toBeGreaterThanOrEqual(region.x - 0.5);
        expect(p.x + p.r).toBeLessThanOrEqual(region.x + region.w + 0.5);
        expect(p.y - p.r).toBeGreaterThanOrEqual(region.y - 0.5);
        expect(p.y + p.r).toBeLessThanOrEqual(region.y + region.h + 0.5);
      }
    }
  }, 20_000); // works out 53 weeks, slow on a busy machine

  it("puts risers right and fallers left by the end", () => {
    const at = new Map(week(52).map((p) => [p.id, p]));
    const middle = region.x + region.w / 2;
    for (const d of drifters.filter((d) => Math.abs(since(d, 52)) > 45 && d.weight < 1e10)) {
      expect(Math.sign(at.get(d.id)!.x - middle), d.id).toBe(Math.sign(since(d, 52)));
    }
  });

  it("barely lets pearls overlap", () => {
    const p = week(52);
    let deep = 0;
    for (let i = 0; i < p.length; i++)
      for (let j = i + 1; j < p.length; j++) {
        const need = p[i]!.r + p[j]!.r;
        if (Math.hypot(p[i]!.x - p[j]!.x, p[i]!.y - p[j]!.y) < need - Math.min(p[i]!.r, p[j]!.r) * 0.5) deep++;
      }
    expect(deep).toBeLessThan(12);
  });

  it("gives the same picture however you arrive at a week", () => {
    const again = createDrift(drifters, region);
    while (again.ahead(53));
    expect(again.frame(30)).toEqual(week(30));
  });
});

it.each([183.7, 0.0123, 4210])("charts a price of %d inside its box, with sensible steps", (price) => {
  const box = { x: 50, y: 20, w: 900, h: 300 };
  const { points, ticks } = chartOf(drifters[5]!, price, box, 5);
  expect(points).toHaveLength(53);
  expect(points[0]!.x).toBe(box.x);
  expect(points.at(-1)!.x).toBe(box.x + box.w);
  for (const p of [...points, ...ticks]) {
    expect(p.y).toBeGreaterThanOrEqual(box.y);
    expect(p.y).toBeLessThanOrEqual(box.y + box.h);
  }
  expect(ticks.length).toBeGreaterThanOrEqual(2);
  expect(ticks.length).toBeLessThanOrEqual(6);
  expect(new Set(ticks.map((t) => t.label)).size).toBe(ticks.length);
  // The latest price sits where the scale says it should.
  const [a, b] = [ticks[0]!, ticks[1]!];
  const value = (t: { label: string }) => Number(t.label.replace(/,/g, ""));
  const read = value(a) + ((points.at(-1)!.y - a.y) / (b.y - a.y)) * (value(b) - value(a));
  expect(read / price).toBeCloseTo(1, 5);
});

it("charts a price that never moved", () => {
  const { points, ticks } = chartOf({ id: "a", weight: 1, series: [1000, 1000, 1000] }, 5, { x: 0, y: 0, w: 100, h: 100 }, 4);
  expect(points.every((p) => Number.isFinite(p.y))).toBe(true);
  expect(ticks.length).toBeGreaterThan(0);
});

it("spreads the axis evenly about zero", () => {
  const middle = region.x + region.w / 2;
  expect(driftX(0, region)).toBe(middle);
  expect(driftX(20, region) - middle).toBeCloseTo(middle - driftX(-20, region));
  expect(driftX(400, region)).toBe(driftX(75, region));
});

it("sums each week up and names the company behind it", () => {
  const year = yearOf([
    { id: "BIG", weight: 1000, series: [800, 1000, 1000] },
    { id: "SMALL", weight: 10, series: [500, 500, 1000] },
  ]);
  expect(year.map((w) => w.total)).toEqual([805, 1005, 1010]);
  expect(year[1]!.mover).toEqual({ id: "BIG", change: 25 });
  expect(year[2]!.mover).toEqual({ id: "SMALL", change: 100 });
  expect(year[0]).toEqual({ total: 805, change: 0, mover: undefined });
});
