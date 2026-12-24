import { describe, expect, it } from "vitest";
import { DEFAULT_LOOK, formatAddress, parseAddress } from "./route";

describe("addresses", () => {
  it("come back the same after a round trip", () => {
    for (const hash of [
      "#/",
      "#/?by=move&over=w&sieve=1000000000",
      "#/sa/TADAWUL?over=ytd",
      "#/?in=NOMU&sector=Non-Energy%20Minerals&size=l&day=up",
      "#/sa/TADAWUL?sector=Finance",
      "#/sa/TADAWUL/2222?strand=1Y",
      "#/replay?week=2026-06-06",
      "#/replay?week=2026-06-06&follow=TADAWUL%3A2222",
      "#/weigh",
      "#/weigh//",
      "#/mine",
      "#/mine/",
      "#/mine/TADAWUL%3A2222+DFM%3AEMAAR?over=ytd",
      "#/weigh/TADAWUL%3A2222/AE+QA",
    ])
      expect(formatAddress(parseAddress(hash))).toBe(hash);
  });

  it("keep the arrangement but drop the sieve when following a plain link to another market", () => {
    const from = parseAddress("#/?by=move&over=w&sieve=1000000000");
    const { look } = parseAddress("#/qa/QSE", from);
    expect(look).toEqual({ ...DEFAULT_LOOK, arrange: "move", period: "w" });
  });

  it("ignore nonsense instead of failing", () => {
    expect(parseAddress("#/zz/top?over=century&sieve=7&week=soon")).toEqual({ route: { page: "overview" }, look: DEFAULT_LOOK });
    expect(parseAddress("#/sa/TADAWUL/%E0%A4%A").route).toMatchObject({ page: "country", symbol: "%E0%A4%A" });
    expect(() => parseAddress("#/weigh/%E0%A4%A/QA")).not.toThrow();
  });
});
