# Adapters

Each exchange has one adapter implementing `MarketAdapter`
(`data-jobs/core/adapter.ts`). Today all seven use the same builder,
`tradingViewAdapter(country, exchangeId)` in `data-jobs/adapters/tradingview-adapter.ts`:

- **Prices:** TradingView's screener, top 30 stocks by market cap plus the main
  index, two requests per exchange. Configured by `tvMarket` (country) and
  `tvPrefix` / `index.tvSymbol` (exchange) in `config/markets.json`.
- **History:** the screener gives today's bar only. `run.ts` grows each series
  one trading day at a time on top of the published file. Stocks with little
  history are backfilled with a year from Yahoo when the exchange has a
  `yahooSuffix` (SA, DFM, QA, KW).
- **Overrides:** `config/symbols.json` can give a stock a shorter English name,
  an Arabic name or a sector. Everything else comes from the screener.

`Quote` and `Announcement` are zod schemas in `data-jobs/core/schema.ts`; parse
everything an adapter returns with them so bad data fails in the adapter, not the UI.

## Adding a different source

1. Write the fetching code in `data-jobs/sources/`.
2. Write an adapter that returns `{ quotes, index, todayBars, errors }`.
3. Swap it in `data-jobs/adapters/index.ts`.
4. Run `npm run data` and check the console and `apps/web/public/data/health.json`.
5. Record what you tested in `docs/FEASIBILITY.md`.

## Failure handling

`run.ts` calls each adapter in its own try/catch. A thrown error marks that
exchange unhealthy in `health.json`; the others still publish. Use helpers in
`core/http.ts` (`fetchJson` with timeout, retry and JSON POST; `mapLimit` for
polite concurrency).
