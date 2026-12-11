# GCC Market Watch

A free, open dashboard for all six GCC stock exchanges: Saudi Arabia, UAE (DFM and ADX), Qatar, Kuwait, Bahrain and Oman. No paywall, no login, no server bill.

> **Status: early MVP.** All seven exchanges update from TradingView's unofficial screener (top 30 companies each): heatmap, index strip, movers, our own charts, and TradingView company widgets. Index and some stock charts fill in as daily history is collected. See [docs/FEASIBILITY.md](docs/FEASIBILITY.md) for sources and their risks.

**Informational only. Not financial advice. Data is delayed and may be inaccurate.**

## How it works

- A static site (Vite + React + Tailwind) draws its own heatmap (d3-hierarchy) and charts (TradingView Lightweight Charts), plus free TradingView widgets for company profiles, financials, technicals and news.
- A scheduled GitHub Actions job runs one adapter per exchange, writes JSON (`quotes.json`, `indices.json`, `heatmap.json`, `history/*.json`, `health.json`), builds the site with that JSON and deploys it to GitHub Pages. Nothing is committed to `main` on each run.
- Each exchange is an isolated adapter. If one breaks, the rest keep updating and the UI shows the failing source.

## Run locally

Requires Node 20.19+.

```bash
npm install
npm run data   # fetch prices into apps/web/public/data
npm run dev    # http://localhost:5173
```

Other scripts: `npm run typecheck`, `npm test`, `npm run build`.

## GitHub Pages setup

The data workflow enables Pages when needed. Add a repository secret named `PAGES_TOKEN` containing a fine-grained personal access token with Pages read and write access to this repository; `GITHUB_TOKEN` cannot enable Pages.

## Layout

```
apps/web/          static frontend
data-jobs/         adapters, sources, heatmap builder, run.ts
config/            markets.json (exchanges, indices, sources), symbols.json (optional name overrides)
docs/              feasibility matrix, adapter guide
.github/workflows/ ci.yml, update-data.yml
```

## Contributing

The easiest contributions: add Arabic names in `config/symbols.json`, find an official data source for an exchange, or add announcements for one exchange. See [CONTRIBUTING.md](CONTRIBUTING.md) and [docs/ADAPTERS.md](docs/ADAPTERS.md).

## License

MIT. TradingView widgets and Lightweight Charts remain subject to TradingView's terms; their attribution must stay visible. Price data comes from unofficial endpoints; see docs/FEASIBILITY.md before relying on it.
