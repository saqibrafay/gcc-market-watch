import { piles, toneOf, type Item, type Pearl } from "../apps/web/src/pearls/layout.js";
import { en } from "../apps/web/src/i18n/en.js";
import { SITE } from "../apps/web/src/lib/site.js";
import type { IndexQuote, Quote } from "./core/schema.js";

// Today's pearl table as one self-contained SVG, for READMEs and blog posts.
// It uses the site's own layout, so the picture and the page always agree. An
// SVG inside <img> can't load fonts or scripts, so it needs neither.

const W = 1200;
const H = 630;
const FONT = "font-family=\"'Segoe UI','Helvetica Neue',Arial,sans-serif\"";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const n = (v: number) => String(Math.round(v * 10) / 10);
const pct = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(2)}%`;

const DEFS = `<defs>
<radialGradient id="c" cx=".42" cy=".34" r=".95"><stop offset="0" stop-color="#ab1f35"/><stop offset="1" stop-color="#560d1a"/></radialGradient>
<pattern id="p" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 0h2v2H0zM2 2h2v2H2z" fill="#20000a" opacity=".13"/></pattern>
<radialGradient id="u" cx=".36" cy=".3" r=".78"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#f1e8e5"/><stop offset="1" stop-color="#a98f90"/></radialGradient>
<radialGradient id="d" cx=".36" cy=".28" r=".8"><stop offset="0" stop-color="#8b919c"/><stop offset=".26" stop-color="#34373f"/><stop offset="1" stop-color="#0c0a0e"/></radialGradient>
<radialGradient id="f" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#d8cccd"/><stop offset=".5" stop-color="#94868a"/><stop offset="1" stop-color="#5d5055"/></radialGradient>
<radialGradient id="s"><stop offset=".35" stop-color="#1c0006" stop-opacity=".55"/><stop offset="1" stop-color="#1c0006" stop-opacity="0"/></radialGradient>
</defs>`;

/** SVG text doesn't wrap, and nothing here can measure it, so break by letters. */
function wrap(text: string, letters: number) {
  const out: string[] = [];
  for (const w of text.split(" ")) {
    const last = out.at(-1);
    if (last && last.length + 1 + w.length <= letters) out[out.length - 1] = `${last} ${w}`;
    else out.push(w);
  }
  return out;
}

export type CardGroup = { title: string; change?: number; quotes: Quote[] };

function name(p: Pearl) {
  if (!p.label || p.r < 25) return "";
  const words = p.label.split(" ");
  const lines: string[] = [];
  const size = Math.max(9, Math.min(20, p.r * 0.29));
  const room = (p.r * 1.6) / (size * 0.56);
  for (const w of words) {
    if (w.length > room) return "";
    const last = lines.at(-1);
    if (last && last.length + 1 + w.length <= room) lines[lines.length - 1] = `${last} ${w}`;
    else lines.push(w);
  }
  if (lines.length > 3) return "";
  const all = [...lines, p.sub ?? ""];
  const top = p.y - ((all.length - 1) * size * 1.15) / 2 + size * 0.36;
  return `<g fill="${p.tone < 0 ? "#fbf5f4" : "#26070e"}" text-anchor="middle" font-size="${n(size)}" font-weight="600">${all
    .map((l, i) => `<text x="${n(p.x)}" y="${n(top + i * size * 1.15)}">${esc(l)}</text>`)
    .join("")}</g>`;
}

export function buildCard(title: string, groups: CardGroup[], asOf: string): string {
  const quotes = groups.flatMap((g) => g.quotes);
  const item = (q: Quote): Item => ({
    id: q.tvSymbol,
    weight: q.marketCapUsd ?? 0,
    tone: toneOf(q.changePct, 3),
    label: q.name.replace(/\s*\([^)]*\)/g, "").replace(/\s(Holding|Group|Company)$/i, ""),
    sub: pct(q.changePct),
  });
  const { pearls, clusters } = piles(
    groups.map((g, i) => ({ key: String(i), items: g.quotes.map(item) })),
    { x: 320, y: 20, w: W - 340, h: H - 40 },
  );
  const rose = quotes.filter((q) => q.changePct >= 0.005).length;
  const fell = quotes.filter((q) => q.changePct <= -0.005).length;
  const total = quotes.reduce((s, q) => s + (q.marketCapUsd ?? 0), 0);
  const when = new Date(asOf).toLocaleString("en-GB", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Riyadh" });

  const lines = wrap(title, 15);
  const y = 74 + lines.length * 42;
  const foot = [...wrap(en.pictureWhy, 42), "", "Heavier pearls are worth more.", `${when}, Riyadh`, SITE.replace(/^https:\/\/|\/$/g, "")];
  const tally = [
    ["u", rose, "rose"],
    ["d", fell, "fell"],
    ["f", quotes.length - rose - fell, "unchanged"],
  ] as const;

  const body = [...pearls].sort((a, b) => a.r - b.r);
  const kind = (p: Pearl) => (p.tone > 0 ? "u" : p.tone < 0 ? "d" : "f");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(`${title}: ${rose} rose, ${fell} fell`)}" ${FONT}>
${DEFS}
<rect width="${W}" height="${H}" fill="url(#c)"/><rect width="${W}" height="${H}" fill="url(#p)"/>
<g fill="#fff">
${lines.map((l, i) => `<text x="36" y="${74 + i * 42}" font-size="36" font-weight="700">${esc(l)}</text>`).join("")}
<text x="36" y="${y}" font-size="17" fill="#ffdcd5">${quotes.length} companies worth ${en.usd(total)}</text>
${tally.map(([k, c, word], i) => `<circle cx="45" cy="${y + 34 + i * 30}" r="9" fill="url(#${k})"/><text x="64" y="${y + 40 + i * 30}" font-size="17"><tspan font-weight="700">${c}</tspan> ${word}</text>`).join("")}
<text x="36" y="${H - 54 - (foot.length - 1) * 20}" font-size="17" font-weight="700">${en.whyTitle}</text>
${foot.map((l, i) => `<text x="36" y="${H - 30 - (foot.length - 1 - i) * 20}" font-size="14" fill="#ffdcd5">${esc(l)}</text>`).join("")}
</g>
<g fill="url(#s)">${body.map((p) => `<circle cx="${n(p.x + p.r * 0.2)}" cy="${n(p.y + p.r * 0.26)}" r="${n(p.r * 1.3)}"/>`).join("")}</g>
${body.map((p) => `<circle cx="${n(p.x)}" cy="${n(p.y)}" r="${n(p.r)}" fill="url(#${kind(p)})"/>`).join("")}
${body.map(name).join("")}
<g fill="#fff3ef" text-anchor="middle">${clusters
    .map((c) => {
      const g = groups[Number(c.key)]!;
      return `<text x="${n(c.x)}" y="${n(c.y + c.r + 21)}" font-size="14" font-weight="600">${esc(g.title)}</text>${
        g.change == null ? "" : `<text x="${n(c.x)}" y="${n(c.y + c.r + 38)}" font-size="13">${pct(g.change)}</text>`
      }`;
    })
    .join("")}</g>
</svg>`;
}

/** The whole Gulf, one pile per market. */
export function gulfCard(quotes: Quote[], indices: IndexQuote[], markets: { id: string; short: string }[], asOf: string) {
  return buildCard(
    "The Gulf's stock markets as pearls",
    markets.map((m) => ({
      title: m.short,
      change: indices.find((i) => i.exchange === m.id)?.changePct,
      quotes: quotes.filter((q) => q.exchange === m.id),
    })),
    asOf,
  );
}

/** One market, one pile per sector. */
export function marketCard(name: string, quotes: Quote[], asOf: string) {
  const sectors = new Map<string, Quote[]>();
  for (const q of quotes) sectors.set(q.sector, [...(sectors.get(q.sector) ?? []), q]);
  return buildCard(name, [...sectors].map(([title, qs]) => ({ title, quotes: qs })), asOf);
}
