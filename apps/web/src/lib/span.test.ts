import { expect, it } from "vitest";
import type { Bar } from "./data";
import { spanBars } from "./span";

const bar = (time: string): Bar => ({ time, open: 10, high: 12, low: 9, close: 11, volume: 5 });
const first = (days: string[], period: "d" | "w" | "m" | "ytd") => spanBars(days.map(bar), period)[0]?.time;

it("starts each period on the first trading day inside it", () => {
  const days = ["2025-12-31", "2026-01-04", "2026-11-23", "2026-11-25", "2026-12-16", "2026-12-17", "2026-12-23", "2026-12-24"];
  expect(first(days, "d")).toBe("2026-12-24");
  expect(first(days, "w")).toBe("2026-12-17");
  expect(first(days, "m")).toBe("2026-11-25");
  expect(first(days, "ytd")).toBe("2026-01-04");
});

it("shows nothing when the prices don't reach back that far", () => {
  const two = ["2026-12-23", "2026-12-24"].map(bar);
  expect(spanBars(two, "w")).toEqual([]);
  expect(spanBars(two, "ytd")).toEqual([]);
  expect(spanBars(two, "d")).toHaveLength(1);
  expect(spanBars(two, "ytd", "2026-12-23")).toHaveLength(2);
  expect(spanBars(two, "ytd", "2019-12-11")).toEqual([]);
});

it("handles short months and no prices", () => {
  expect(first(["2026-02-27", "2026-02-28", "2026-03-31"], "m")).toBe("2026-02-28");
  expect(spanBars([], "w")).toEqual([]);
});
