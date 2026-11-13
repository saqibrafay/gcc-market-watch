import type { Heatmap, HeatmapNode, Quote } from "./core/schema.js";

/**
 * Groups quotes into country → sector → stock for a treemap, sized by USD
 * market cap so tiles are comparable across countries.
 */
export function buildHeatmap(quotes: Quote[], asOf = new Date().toISOString()): Heatmap {
  const sizedBy = quotes.length > 0 && quotes.every((q) => q.marketCapUsd) ? "marketCap" : "equal";
  const byCountry = new Map<string, Map<string, HeatmapNode[]>>();

  for (const q of quotes) {
    const sectors = byCountry.get(q.country) ?? new Map<string, HeatmapNode[]>();
    byCountry.set(q.country, sectors);
    const leaves = sectors.get(q.sector) ?? [];
    sectors.set(q.sector, leaves);
    leaves.push({
      name: q.name,
      symbol: q.symbol,
      exchange: q.exchange,
      tvSymbol: q.tvSymbol,
      value: sizedBy === "marketCap" ? Math.round(q.marketCapUsd!) : 1,
      changePct: round(q.changePct, 2),
      price: q.price,
    });
  }

  const children: HeatmapNode[] = [...byCountry].map(([country, sectors]) => ({
    name: country,
    children: [...sectors].map(([sector, leaves]) => ({ name: sector, children: leaves })),
  }));

  return { asOf, sizedBy, root: { name: "GCC", children } };
}

const round = (n: number, dp: number) => Math.round(n * 10 ** dp) / 10 ** dp;
