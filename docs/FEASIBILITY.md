# Phase 0 Feasibility Matrix

Status per exchange: **works**, **partial**, **blocked**, or **untested**.
Update a cell only after testing it, and note the date and how you tested it.

| Exchange | Price source | Announcements source | TV symbols (charts) | TV index in ticker tape | Notes |
|---|---|---|---|---|---|
| Tadawul (SA) | **works**: Yahoo `*.SR`, 10/10 symbols | untested (saudiexchange.sa disclosures are JS-rendered) | untested | untested | Adapter live |
| DFM (AE) | **works** (1 symbol): Yahoo `EMAAR.AE` | untested | untested | untested | Adapter not written yet |
| ADX (AE) | **blocked on Yahoo**: `.AE` and `.AD` both return no data | untested | untested | untested | Needs another price source |
| QSE (QA) | **works** (1 symbol): Yahoo `QNBK.QA` | untested | untested | untested | Adapter not written yet |
| Boursa Kuwait (KW) | **works** (1 symbol): Yahoo `NBK.KW` | untested | untested | untested | Yahoo prices in **fils (KWF)**; divide by 1000 for KWD. TV prefix `KSE:` unconfirmed |
| Bahrain Bourse (BH) | **blocked on Yahoo**: `ALBH.BH` returns empty meta | untested | untested | untested | Needs another price source. TV prefix unconfirmed |
| MSX (OM) | **blocked on Yahoo**: `.OM` returns no data | untested | untested | untested | Needs another price source. TV prefix unconfirmed |

## TradingView free-widget results (2026-11-13)

Tested in the running app (ticker tape + advanced chart widgets):

| Symbol | Result |
|---|---|
| `TADAWUL:TASI`, `TADAWUL:2222` | **blocked**: "only available on TradingView" |
| `DFM:DFMGI`, `ADX:FADGI`, `QSE:GNRI`, `QSE:QNBK` | **blocked**: same message / error icon in ticker tape |
| `KSE:BKP`, `KSE:NBK` | **works**: full chart and live ticker |
| `BAHRAIN:BAX`, `MSM:MSX30` | **wrong symbol**: "This symbol doesn't exist". Find the correct names |

**Impact on the plan:** the core assumption "charts come from TradingView embeds"
holds for Kuwait only so far. Saudi, UAE and Qatar data is licensed to
tradingview.com and not served in free widgets. Options to decide on:

1. Draw our own charts (e.g. TradingView's open-source `lightweight-charts`
   library, Apache-2.0) from daily OHLC fetched by the data job. Works for
   every exchange with a price source.
2. Keep TradingView widgets where they work (Kuwait) and link out to
   tradingview.com for the rest.

### Widget types beyond charts (2026-11-13)

Price widgets are blocked for SA/UAE/QA, but non-price widgets are not:

| Widget | SA | DFM/ADX | QA | KW | Used in the app |
|---|---|---|---|---|---|
| mini chart, single quote, symbol info | blocked | blocked | blocked | works | no |
| technical-analysis | works | works | works | works | stock details |
| financials | works | works | works | works | stock details |
| symbol-profile | works | works | works | works | stock details |
| timeline (news) | works | works (some symbols have no stories) | works | works | stock details |
| stock-heatmap (`AllKW` etc.) | `AllSA` falls back to US | `AllAE` falls back to US | `AllQA` falls back to US | **works** | Kuwait page |
| screener (`market`) | `ksa`/`saudi_arabia` fall back to US | **`uae` works**, DFM + ADX, 184 stocks | falls back to US | **`kuwait` works** | UAE page |

Correct TradingView prefix for Muscat is `MSX:` (not `MSM:`).

### TradingView screener endpoint (tvscreener)

`POST https://scanner.tradingview.com/<market>/scan` (what the `tvscreener`
Python library wraps) returns every listed stock with price, change, market cap
and sector for all seven exchanges: ksa 406, uae 184 (DFM + ADX), qatar 55,
kuwait 137, bahrain 21, oman 88.

Index tickers that work on `/global/scan`: `TADAWUL:TASI`, `DFM:DFMGI`,
`ADX:FADGI`, `QSE:GNRI`, `KSE:BKP`, `BAHRAIN:BHBX`, `MSX:MSX30`.
`country_code_fund` gives a company's home country, which we use to drop
cross-listings (e.g. Kuwait Finance House in Bahrain).

**Decision (2026-11-13): used as the price source for all seven exchanges**,
chosen by the maintainer knowing the risk. It is an undocumented internal
endpoint; republishing its data redistributes exchange data TradingView may not
show in third-party widgets, and TradingView's terms restrict automated
collection. Revisit if TradingView objects or the endpoint blocks GitHub
Actions; the Yahoo adapter in git history is the fallback for SA, DFM, QA, KW.

### Parallel and second-tier markets (2026-11-13)

| Market | Status |
|---|---|
| Saudi **Nomu** | **Added.** Nomu tickers are 9xxx on the `TADAWUL:` prefix (116 stocks); index `TADAWUL:NOMUC`. Selected with the `tickers` regex in `config/markets.json`. |
| Kuwait Main Market | Index exists (`KSE:BKM`, also `KSE:BKM50`, `KSE:BKA`), but the screener has no field saying whether a stock is Premier or Main. Not added. |
| Qatar Venture Market, DFM Second Market, ADX Growth Market, Bahrain Investment Market, MSX Parallel Market | No segment field and no index found in the screener. Would need a hand-maintained ticker list per market. Not added. |

## How to test

- **TV symbols:** open each `tvSymbol` from `config/symbols.json` in the running app's
  country tab, or search it on tradingview.com. If the free widget shows
  "This symbol is only available on TradingView", mark it **partial**: the
  free widgets do not carry every exchange's data.
- **Price source:** `npm run data` writes `apps/web/public/data/health.json`
  with the result per adapter.
- **Announcements:** find an RSS feed, JSON endpoint or static HTML page on the
  exchange's disclosure site. Check robots.txt and the terms of use first.

## Test log

| Date | Exchange | What was tested | Result |
|---|---|---|---|
| 2026-11-13 | Tadawul | `npm run data`, 10 symbols via Yahoo v8 chart API | 10/10 ok |
| 2026-11-13 | DFM, ADX, QSE, BK, BHB, MSX | One-symbol curl against Yahoo v8 chart API (`EMAAR.AE`, `FAB.AE`/`.AD`, `ALDAR.AD`, `IHC.AD`, `QNBK.QA`, `NBK.KW`, `ALBH.BH`, `BKMB.OM`, `OTEL.OM`) | DFM, QSE, BK ok; ADX, BHB, MSX no data |

## Parallel markets: update 2026-11-14 (supersedes the table above)

| Market | How its stocks are selected | Stocks | Index |
|---|---|---|---|
| Saudi **Nomu** | ticker pattern `9xxx` | top 30 of 116 | `TADAWUL:NOMUC` |
| **Boursa Kuwait Main Market** | constituents of `KSE:BKM` (Premier = constituents of `KSE:BKP`; 39 + 98 = all 137) | top 30 of 98 | `KSE:BKM` |
| **MSX Parallel Market** | hand list from msx.om company listing (`Market` = Parallel) | 30 of the 37 the screener carries (MSX lists 51) | none |
| **ADX Growth Market** | hand list from adx.ae/en/growth-market | 10 (ADX lists 15; FNF, MBME, SAGA, SAWAEED, TNI not carried) | none |
| **DFM Second Market** | hand list: DFM market code 520 / sector "Private Joint Stock Companies" | 1 (BHM Capital, the only member) | none |
| **QSE Venture Market** | hand list from qe.com.qa/listed-companies-venture | 1 (Techno Q, the only member) | none |
| Bahrain Investment Market | not added | its only company, HQ Group (`HOPE`), is not carried by the screener | none |

Hand lists live in `config/markets.json` as `tickerList`, each with a
`tickerListSource`. **They go stale**: MSX reclassifies yearly (around May),
and companies graduate to main markets. Re-check each source a few times a year.
A main market automatically excludes tickers on a sibling's `tickerList`.
MSX main also excludes Under Monitoring companies and two funds (`excludeTickers`).

## Every symbol: update 2026-11-14

The data job now loads every stock the screener carries, not the top 30 per
market: 812 companies (Saudi 270, Nomu 115, Kuwait Main 96, ADX 76, QSE 54,
DFM 53, MSX 41, Kuwait Premier 38, MSX Parallel 37, Bahrain 20, ADX Growth 10,
DFM Second 1, QSE Venture 1). Cross-listings are still shown once, on the home market.

Cost of doing so:
- **History files:** 669 (one per stock with any history, plus indices), about
  10 MB after rounding prices to six significant digits. The whole `data/`
  folder is redeployed with the site on every run.
- **First run:** a year of Yahoo history is fetched for each of ~630 stocks
  that have a Yahoo suffix (a few minutes). Later runs only add today's bar,
  but in CI they first download the previous history files from the live site.
- **Screener requests are unchanged:** still one stock request and one index
  request per market.

## Past prices and other sources: update 2026-12-24

| Source | Result |
|---|---|
| Yahoo `*.BH` (Bahrain) | **works now** for 16 of 23 symbols; it returned nothing on 2026-11-13. Added as Bahrain's `yahooSuffix` |
| Past prices for ADX and MSX | **none found** that are free and usable. MSX's terms also bar republishing. These histories still grow by one bar a day |
| apilayer (marketstack, fixer) | **not used**: needs a key, and the free tier covers only Saudi Arabia and Qatar |

Two changes to history in `data-jobs/run.ts` and `config/markets.json`:

- A year is fetched again when a stock's last bar is more than 7 days old. Before,
  a gap between runs left a permanent hole in the chart.
- KWD is converted at 3.213 USD, not 3.26.

`heatmap.json` is gone: nothing read it any more.

## Arabic names and holidays: update 2026-12-24

**Arabic names.** The screener accepts `"options": {"lang": "ar"}` and then returns
`description` in Arabic. Checked by eye against the English names:

| Market | Result |
|---|---|
| Saudi, Dubai, Abu Dhabi, Kuwait | **works** for most companies |
| Qatar | **partial**: some are too short to identify ("قطر", "الأول"); the largest are set by hand |
| Bahrain | **wrong**: names belong to other companies. Turned off with `arabicNames: false` |
| Oman | none returned |

Sector names exist too (`sector.tr`) but read poorly, so ours are in `i18n/ar.ts`.

**Holidays.** The `time` column is the start of the daily bar the prices belong to.
On a day without trading it stays at the last session. History is dated by it, and
the site uses it to say "No trading today". This logic is unit tested; it has not
yet been seen on a real holiday.
