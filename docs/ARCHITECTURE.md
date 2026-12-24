# How it fits together

```
TradingView screener ─┐
                      ├─ data-jobs/run.ts ─▶ JSON + SVG files ─▶ static site ─▶ GitHub Pages
Yahoo (past prices) ──┘        every 15 min in trading hours, in GitHub Actions
```

There is no server and no database. The published site is also the store: each
run downloads the history files it published last time, adds the latest day, and
publishes everything again.

## The data job (`data-jobs/`)

| File it writes | What is in it |
|---|---|
| `quotes.json` | Every company now, and the date each market last traded |
| `indices.json` | Each market's index |
| `history/<market>-<ticker>.json` | Up to two years of daily bars |
| `replay.json` | One close per company per week for a year (`build-replay.ts`) |
| `cards/*.svg` | Today's table as a picture, for READMEs (`build-card.ts`) |
| `files.json` | Every history file, so none is forgotten |
| `health.json` | What worked and what didn't |

Each market is fetched on its own, so one broken source leaves the rest working.
That market keeps the prices, history and picture it had. If the published copy
can't be read, or every source fails, the job stops and the site stays as it was.
[ADAPTERS.md](ADAPTERS.md) explains how to add a market or a source.

**Dates.** A price is saved under the day of the session it came from, not the
day we fetched it. That keeps holidays from adding a false flat day.

**Share splits.** Saved prices from before a split are too high. When yesterday's
saved close doesn't fit today's price and change, that year is fetched again. The
replay also leaves out a company if a weekly close jumps by more than 2.5 times,
or if its year differs by more than 15% from TradingView's own one-year figure.

## The table (`apps/web/src/pearls/`)

Data flows one way:

1. `layout.ts` and `drift.ts` say **where** pearls belong. They are pure
   functions: companies and a rectangle in, positions out. The same code draws
   the page and the SVG pictures.
2. `scenes.ts` turns a page into a scene: pearls, plus anything drawn under or
   over them, such as an axis or the brass scale.
3. `engine.ts` moves pearls from where they are to where the scene wants them.
   A pearl is matched by company, so the same one carries over between pages.
4. `gl.ts` draws them: one instanced draw call, lit per pixel, with a plain
   canvas version for browsers without WebGL2.

`PearlTable.tsx` holds the canvases, pointer handling and captions.

## The page around it

- `App.tsx` picks the scene for the address and passes the words in.
- `lib/route.ts` keeps the whole view in the address, so any view is a link.
- `lib/mine.ts` keeps the companies on "My pearls" in the visitor's browser. A
  shared link carries its own list and doesn't replace theirs.
- `i18n/` has every word in English and Arabic. TypeScript fails the build if
  one language lacks something the other has.
- `lib/hours.ts` works out holidays from the data: if prices fetched an hour
  into a session are still from an earlier day, that country isn't trading.

## In a fork

Change the two addresses in `apps/web/src/lib/site.ts` and the `og:` tags in
`apps/web/index.html`, turn on GitHub Pages with "GitHub Actions" as the source,
and run the "Update data and deploy" workflow.
