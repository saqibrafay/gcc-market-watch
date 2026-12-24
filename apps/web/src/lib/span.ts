import type { Bar } from "./data";
import type { Period } from "./scale";

/**
 * The daily bars a period's % change covers. The source counts a week, a month and
 * the year from the opening price of the first trading day on or after that date.
 * Empty when the prices we hold don't reach back that far, unless the company listed since.
 */
export function spanBars(bars: Bar[], period: Period, listedOn?: string): Bar[] {
  const last = bars.at(-1);
  if (!last) return [];
  if (period === "d") return [last];
  const from = new Date(`${last.time}T00:00:00Z`);
  if (period === "w") from.setUTCDate(from.getUTCDate() - 7);
  if (period === "m") {
    const day = from.getUTCDate();
    from.setUTCMonth(from.getUTCMonth() - 1);
    // 31 March less a month is the last day of February, not 3 March.
    if (from.getUTCDate() !== day) from.setUTCDate(0);
  }
  if (period === "ytd") from.setUTCMonth(0, 1);
  const start = from.toISOString().slice(0, 10);
  if (bars[0]!.time > start && !(listedOn && listedOn >= start)) {
    // The first day itself may have been a weekend or a holiday.
    from.setUTCDate(from.getUTCDate() + (period === "w" ? 3 : 7));
    if (bars[0]!.time > from.toISOString().slice(0, 10)) return [];
  }
  return bars.filter((b) => b.time >= start);
}
