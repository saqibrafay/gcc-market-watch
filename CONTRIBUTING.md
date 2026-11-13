# Contributing

Thanks for helping. Small, focused pull requests are easiest to review.

1. Fork, then `npm install`.
2. Make your change. Run `npm run typecheck && npm test && npm run build`.
3. Open a PR describing what you changed and how you tested it.

## Good first contributions

- **Verify a symbol.** Search the `tvSymbol` on TradingView. If the free widget renders it, set `"verified": true` in `config/symbols.json`. If it shows "only available on TradingView", leave it `false` and note it in `docs/FEASIBILITY.md`.
- **Add tickers** to `config/symbols.json` (top 20 to 30 per exchange).
- **Write an adapter.** See [docs/ADAPTERS.md](docs/ADAPTERS.md).

## Rules for data sources

- Read the site's terms of use and robots.txt before fetching anything.
- Prefer official or documented endpoints over scraping HTML.
- Keep requests infrequent and cache what you can.
- For news and announcements, store headline, source and link only. Never copy article bodies.
