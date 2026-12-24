# Adapters

Each market in `config/markets.json` gets one adapter implementing `MarketAdapter`
(`data-jobs/core/adapter.ts`). Today every market uses the same builder,
`tradingViewAdapter(country, exchangeId)` in `data-jobs/adapters/tradingview-adapter.ts`:

- **Prices:** every stock in TradingView's screener plus the market's index when
  it has one. Configured by `tvMarket` (country) and `tvPrefix` /
  `index.tvSymbol` (market) in `config/markets.json`.
- **Arabic names:** a second screener request in Arabic. Set `arabicNames: false`
  where those are wrong, as for Bahrain, whose names are shifted by a row. A name
  shared by two companies is dropped.
- **History:** the screener gives the latest daily bar only. `run.ts` adds it to
  the published file under the date of its own session, which on a holiday is
  an earlier day. Stocks with little
  history are backfilled with a year from Yahoo when the market has a
  `yahooSuffix` (SA, DFM, QA, KW, BH).
- **Overrides:** `config/symbols.json` can give a stock a shorter English name,
  an Arabic name or a sector. Everything else comes from the screener.

`Quote` and `Announcement` are zod schemas in `data-jobs/core/schema.ts`; parse
everything an adapter returns with them so bad data fails in the adapter, not the UI.

## Adding a market or parallel market

Markets are config only: add an entry under the country in `config/markets.json`
and the data job and site pick it up. To carve a segment out of an exchange, use one of:

- `tickers`: a regex on the ticker. Nomu is `^9[0-9]{3}$`.
- `indexMembers`: the constituents of an index. Kuwait's Premier Market is `KSE:BKP`.
- `notIndexMembers`: everyone else on the exchange. Kuwait Main is all but `KSE:BKP`.
- `tickerList`: an explicit list, with `tickerListSource` saying where it came
  from and when. These go stale, so re-check the source a few times a year.

Set `tier: "parallel"` for second-tier markets and `index: null` if the market
has no index. A main market automatically excludes tickers on a sibling's
`tickerList`; use `excludeTickers` for anything else that does not belong.

The frontend's matching types are in `apps/web/src/lib/markets.ts`.

## Adding a different source

1. Write the fetching code in `data-jobs/sources/`.
2. Write an adapter that returns `{ quotes, index, lastBars, errors }`.
3. Use it in `data-jobs/adapters/index.ts`.
4. Run `npm run data` and check the console and `apps/web/public/data/health.json`.
5. Record what you tested in `docs/FEASIBILITY.md`.

## Failure handling

`run.ts` calls each adapter in its own try/catch. A thrown error marks that
market unhealthy in `health.json`; the others still publish. Use helpers in
`core/http.ts` (`fetchJson` with timeout, retry and JSON POST; `mapLimit` for
polite concurrency).

## New listings

Nobody has to add them. Every run asks for all the stocks on each exchange, so a
company appears on the first run after TradingView lists it, and the log says
`new`. One on an exchange with a `tickerList` segment shows on the main market until it is
added to that list.

A company that hasn't traded for a while stays, showing no change, until its last
trade is more than 92 days old. When one goes, the log says `gone`.
