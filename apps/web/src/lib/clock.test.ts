import { describe, expect, it } from "vitest";
import { cityOf, fmtDay, fmtTime, readClock, RIYADH, sameClock } from "./clock";
import { mainSessions, nextSession } from "./hours";

const saudi = mainSessions.find((s) => s.countryCode === "SA")!;
const oman = mainSessions.find((s) => s.countryCode === "OM")!;
const at = (d: Date, zone: string, hour12 = false) => `${fmtDay(d, { zone, locale: "en-GB" })} ${fmtTime(d, { zone, locale: "en-GB", hour12 })}`;

describe("a market's hours in other places", () => {
  // Thursday evening in the Gulf: Saudi Arabia next trades on Sunday.
  const winter = nextSession(saudi, new Date("2026-12-24T18:00:00Z"));

  it("opens at half past twelve in India", () => {
    expect(at(winter.opens, "Asia/Kolkata", true)).toBe("Sun 12:30 pm");
    expect(at(winter.closes, "Asia/Kolkata", true)).toBe("Sun 5:30 pm");
  });

  it("opens the night before in Los Angeles", () => {
    expect(at(winter.opens, "America/Los_Angeles")).toBe("Sat 23:00");
  });

  it("follows summer time, on the day of the session", () => {
    expect(at(winter.opens, "America/New_York")).toBe("Sun 02:00");
    const summer = nextSession(saudi, new Date("2026-07-02T18:00:00Z"));
    expect(at(summer.opens, "America/New_York")).toBe("Sun 03:00");
    // Friday 6 March 2026: American clocks change before Sunday's session.
    const change = nextSession(saudi, new Date("2026-03-06T18:00:00Z"));
    expect(at(change.opens, "America/New_York")).toBe("Sun 03:00");
  });

  it("gives today's session while it is running, and the next one once it is over", () => {
    expect(nextSession(oman, new Date("2026-12-24T10:30:00Z")).closes.toISOString()).toBe("2026-12-24T11:00:00.000Z");
    expect(nextSession(oman, new Date("2026-12-24T11:00:00Z")).opens.toISOString()).toBe("2026-12-27T06:00:00.000Z");
  });

  it("skips a day the market is shut", () => {
    expect(nextSession(oman, new Date("2026-12-24T07:00:00Z"), new Set(["OM"])).opens.toISOString()).toBe("2026-12-27T06:00:00.000Z");
  });
});

it("names the city", () => {
  expect(cityOf("Asia/Calcutta")).toBe("Kolkata");
  expect(cityOf("America/New_York")).toBe("New York");
  expect(cityOf("America/Argentina/Buenos_Aires")).toBe("Buenos Aires");
  expect(cityOf("Etc/UTC")).toBeNull();
  expect(cityOf("UTC")).toBeNull();
});

it("knows when two clocks agree", () => {
  const now = new Date("2026-12-24T22:30:00Z");
  expect(sameClock(now, "Asia/Kuwait", RIYADH)).toBe(true);
  expect(sameClock(now, "Asia/Dubai", RIYADH)).toBe(false);
  expect(readClock(now, RIYADH)).toEqual({ date: "2026-12-25", hour: 1, minute: 30 });
});
