# GCC Market Watch

**Every listed company in the Gulf is a pearl.**

![More than 800 pearls pour onto a red cloth, get sieved by size, line up by how far they moved, drift apart as a year is scrolled through, are weighed on a brass scale, and end as a necklace of someone's own companies](docs/media/demo.webp)

Before oil, pearls were the Gulf's market. A pearl merchant, the *tawwash* (طواش), carried his tools in a red cloth bundle. He shook pearls through brass sieves to grade them by size, and weighed them on a small brass scale.

This is that table, holding today's stock market: more than 800 companies on 13 markets in Saudi Arabia, the UAE, Qatar, Kuwait, Bahrain and Oman. A company that lists tomorrow joins by itself.

**[Open the table](https://gcc-market-watch.github.io/gcc-market-watch/)** · [بالعربية](https://gcc-market-watch.github.io/gcc-market-watch/?lang=ar) · free, no login, no server, MIT licensed

## How to read it

| You see | It means |
|---|---|
| A heavier pearl | A more valuable company. Volume matches market value, so a pearl twice as wide is worth eight times as much |
| White, black, grey | Rose, fell, unchanged. Stronger colour, bigger move |
| A pile | A market or a sector |
| A strand | A share price. One pearl a day, bigger when more shares changed hands |

White for up and black for down is our own rule, not a pearling tradition. The tables and charts under the cloth use the brass of the sieves for up and the red of the cloth for down.

## Things to do

- **Sieve.** Pick one of seven brass sieves and the small companies drop through the cloth.
- **Replay the year.** Scroll through [the replay](https://gcc-market-watch.github.io/gcc-market-watch/#/replay) and the months go by, about a week per notch of the wheel. Pearls drift right as a company gains and left as it loses. Each week says what happened and which company moved it most. Click a pearl to follow it: its share price opens as a chart, one bead a week, and everyone else moves below the axis. Point at any week for its date and price. Double-click the pearl to put it back.
- **String your own.** Pick the Gulf shares you own or follow and [wear them as a necklace](https://gcc-market-watch.github.io/gcc-market-watch/#/mine), the most valuable in the middle. Save it as a picture or share the link. The list stays in your browser.
- **Weigh.** Put companies or whole countries on the scale. [Aramco against every company in the UAE, Qatar, Kuwait, Bahrain and Oman](https://gcc-market-watch.github.io/gcc-market-watch/#/weigh/TADAWUL%3A2222/AE+QA+KW+BH+OM) is closer than you might think.
- **See who is new.** Companies that listed in the last 12 months, picked up from the data without anyone adding them.
- **Sort.** Group pearls by market or sector, or lay them out by how far they moved today, over a week, over a month or this year.
- **Rest on a pearl** for its price and a chart of the period you are looking at. Click it for the strand, with candles, financials and news underneath.
- **Sweep** the cloth with your mouse. The pearls roll back.
- **Filter.** Narrow the full list by market, sector, size and how each company moved today.
- **Your own time.** Trading hours are shown in the time of the place you are in, or in Riyadh time.
- **Share it.** The address holds the whole view, down to the sieve, the filters and the week of the replay.
- **Read it in Arabic**, right to left, company names included where we have them.
- **Search** with <kbd>Ctrl</kbd> <kbd>K</kbd>, switch to lamplight, turn on the sound of pearls landing, or save the table as a picture.

![Eleven Gulf companies strung as a necklace, Saudi Aramco in the middle](docs/media/mine.jpg)

![Saudi Aramco in one brass pan and five countries' companies in the other](docs/media/weigh.jpg)

![Three months of Saudi Aramco's share price as a strand of pearls](docs/media/strand.jpg)

## Put it in your README

This picture is redrawn with every price update:

[![The Gulf's stock markets today, as pearls](https://gcc-market-watch.github.io/gcc-market-watch/data/cards/gulf.svg)](https://gcc-market-watch.github.io/gcc-market-watch/)

```md
[![The Gulf's stock markets today, as pearls](https://gcc-market-watch.github.io/gcc-market-watch/data/cards/gulf.svg)](https://gcc-market-watch.github.io/gcc-market-watch/)
```

It is one plain SVG, with no script and no tracking. For a single market, swap `gulf` for `TADAWUL`, `NOMU`, `DFM`, `ADX`, `QSE`, `BK`, `BKM`, `BHB`, `MSX` or another id from [`markets.json`](config/markets.json).

## How it works

There is no 3D library and no chart library behind the pearls.

- **Pearls** are flat squares that a WebGL2 shader lights as spheres, drawn in one call. Lustre, the arched window reflected in each one and the glow from the cloth are computed per pixel. See [`gl.ts`](apps/web/src/pearls/gl.ts).
- **The cloth** is generated too: weave, uneven yarn and fold creases. There are no image files.
- **Movement** comes from a small engine that only runs while something is moving. The same pearls carry over from page to page. See [`engine.ts`](apps/web/src/pearls/engine.ts).
- **Layout** is plain functions with tests: piles, the axis, the heap in a pan and the strand. See [`layout.ts`](apps/web/src/pearls/layout.ts). The README picture above is drawn by the same code.
- **The replay** pushes more than 600 pearls apart week by week, each starting from where the last left it. See [`drift.ts`](apps/web/src/pearls/drift.ts).
- **Prices** come from a scheduled GitHub Actions job that writes JSON and publishes the site to GitHub Pages. If one market's source breaks, it keeps its last prices and the others still update.
- **New companies** need no list. Every run asks for all the stocks on each exchange.
- **Holidays** need no calendar. If prices fetched an hour into a session are still from an earlier day, that market isn't trading.

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) has the full picture.

Without WebGL it falls back to a simpler drawing. With reduced motion turned on, pearls go straight to their places. Every company on the table is also in a sortable table further down the page.

We looked for earlier work before building this. Sizing a sphere by market value is well established. We found no earlier project that uses pearls, a sieve, a balance scale or a strand with a bead per day, but we may have missed one. If you know of one, please open an issue.

## Run it

Needs Node 20.19 or newer.

```bash
npm install
npm run data   # fetch prices; the first run takes a few minutes
npm run dev    # http://localhost:5173
```

Also: `npm test`, `npm run typecheck`, `npm run build`.

```
apps/web/src/pearls/   the table: shaders, engine, layouts, scenes
apps/web/src/pages/    text and tables around it
apps/web/src/i18n/     every word, in English and Arabic
data-jobs/             one adapter per market, run.ts
config/markets.json    markets, indices, sources
docs/                  data sources and how to add one
```

## Good first contributions

- **Read the Arabic.** It hasn't been reviewed by a native reader yet.
- **Arabic company names** in `config/symbols.json`. About 130 are missing, mostly in Oman and Bahrain.
- **Past prices for Abu Dhabi and Oman.** We found no free source, so those strands grow by one pearl a day and those companies are missing from the replay.

Start with [CONTRIBUTING.md](CONTRIBUTING.md) and [docs/ADAPTERS.md](docs/ADAPTERS.md).

## About the data

For information only, not financial advice. Prices are delayed by about 15 minutes and may be wrong. They come from TradingView's screener, and past prices from Yahoo Finance. Both are unofficial endpoints that could change or stop. Read [docs/FEASIBILITY.md](docs/FEASIBILITY.md) before relying on them.

## Pearling sources

- [Servants of the Pearl](https://archive.aramcoworld.com/issue/199005/servants.of.the.pearl.htm), Aramco World, 1990
- Al Shindagha Museum, Dubai: [a merchant's pearl sieves](https://artsandculture.google.com/asset/tassah-pearl-sieve/GgFBa5VA2TU4Fg) and [Pearls of Perseverance](https://artsandculture.google.com/story/KgXRGZrnzdZKJw)
- [Pearl merchants and their red bundle](https://bahrain.com/en/explore-more-item/5), Bahrain tourism

## License

MIT. TradingView's widgets and Lightweight Charts keep their own terms, and their attribution must stay visible.
