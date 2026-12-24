# Contributing

Thanks for helping. Small, focused pull requests are easiest to review.

1. Fork, then `npm install` and `npm run data` (a few minutes the first time).
2. `npm run dev` and make your change.
3. Run `npm run typecheck && npm test && npm run build`.
4. Open a pull request saying what changed and how you checked it.

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) shows how the parts fit together.

## Good first contributions

- **Read the Arabic.** The interface was translated without a native reader's
  review. Corrections to [`ar.ts`](apps/web/src/i18n/ar.ts) are very welcome, however small.
- **Add an Arabic company name.** Bahrain and Oman have few, and some companies
  elsewhere have none. Add `nameAr` to the company in `config/symbols.json`,
  matched by `tvSymbol`. Use the name on the company's own website.
- **Shorten a clumsy name** the same way, with `name`.
- **Find past prices** for Abu Dhabi or Oman. We know of no free source.
- **Add a market or a source.** See [docs/ADAPTERS.md](docs/ADAPTERS.md).

## Words

Every word on the site lives in `apps/web/src/i18n/en.ts` and `ar.ts`. Add to
both; the type check fails if one is missing. Keep it plain: say what things do.

## Rules for data sources

- Read the site's terms of use and robots.txt before fetching anything.
- Prefer official or documented endpoints over scraping HTML.
- Keep requests infrequent and cache what you can.
- For news and announcements, store headline, source and link only. Never copy article bodies.
