import { describe, expect, it } from "vitest";
import { ar } from "../i18n/ar";
import { en } from "../i18n/en";
import { isOpen, mainSessions, marketStatus, minutesToOpen, sessions, shutToday } from "./hours";

// Thursday 24 December 2026, noon in Riyadh.
const noon = new Date("2026-12-24T09:00:00Z");
const all = (day: string) => Object.fromEntries(sessions.map((s) => [s.exchange.id, day]));
const kuwait = mainSessions.find((s) => s.countryCode === "KW")!;

describe("holidays", () => {
  const holiday = shutToday(noon, { asOf: noon.toISOString(), sessions: { ...all("2026-12-24"), BK: "2026-12-23", BKM: "2026-12-23" } });

  it("shuts a country whose latest prices are from an earlier day", () => {
    expect([...holiday]).toEqual(["KW"]);
    expect(isOpen(kuwait, noon)).toBe(true);
    expect(isOpen(kuwait, noon, holiday)).toBe(false);
    expect(marketStatus(noon, en, [kuwait], holiday)).toBe("No trading today");
    // Friday and Saturday are the weekend, so it next opens on Sunday.
    expect(minutesToOpen(kuwait, noon, holiday)).toBeGreaterThan(2 * 1440);
  });

  it("isn't fooled by a small market without trades", () => {
    expect(shutToday(noon, { asOf: noon.toISOString(), sessions: { ...all("2026-12-24"), BKM: "2026-12-20" } }).size).toBe(0);
  });

  it("doesn't take a failed fetch for a holiday", () => {
    const rest: Record<string, string> = { ...all("2026-12-24"), QEVM: "2026-12-20" };
    delete rest.QSE;
    expect(shutToday(noon, { asOf: noon.toISOString(), sessions: rest }).size).toBe(0);
  });

  it("says nothing before the first hour is over, on weekends, or with old prices", () => {
    const old = all("2026-12-23");
    expect(shutToday(noon, { asOf: "2026-12-24T06:30:00Z", sessions: old }).has("SA")).toBe(false);
    expect(shutToday(noon, { asOf: "2026-12-23T12:00:00Z", sessions: old }).size).toBe(0);
    const friday = new Date("2026-12-25T09:00:00Z");
    expect([...shutToday(friday, { asOf: friday.toISOString(), sessions: all("2026-12-24") })]).toEqual(["AE"]);
  });
});

it("tells the time to opening in Arabic grammar", () => {
  expect(ar.duration(2 * 1440 + 180)).toBe("يومين و3 ساعات");
  expect(ar.duration(61)).toBe("ساعة ودقيقة");
  expect(ar.duration(0)).toBe("أقل من دقيقة");
  expect(ar.companies(2)).toBe("شركتان");
  expect(ar.companies(105)).toBe("105 شركات");
  expect(ar.companies(819)).toBe("819 شركة");
});
