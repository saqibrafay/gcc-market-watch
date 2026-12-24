import type { Quote } from "../lib/data";
import type { Country, Exchange } from "../lib/markets";
import type { Move, Size } from "../lib/narrow";
import type { Period } from "../lib/scale";

// Every word on the site. ar.ts must have the same shape; TypeScript checks it.

const list = (parts: string[]) => (parts.length < 2 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`);
const companies = (n: number) => (n === 1 ? "1 company" : `${n} companies`);
const the = (c: Country) => (c.code === "AE" ? "the UAE" : c.name);

export const en = {
  code: "en" as "en" | "ar",
  dir: "ltr" as "ltr" | "rtl",
  /** For Intl dates. */
  locale: "en-GB",
  tradingViewLocale: "en",

  // ---- names that come with the data ----
  name: (q: Pick<Quote, "name" | "nameAr">) => q.name,
  sector: (s: string) => s,
  country: (c: Country) => c.name,
  market: (e: Exchange) => e.short,
  exchange: (e: Exchange) => e.name,
  days: (range: string) => range.replace("-", " to "),

  // ---- numbers ----
  usd(n: number) {
    if (n >= 1e12) return `$${(n / 1e12).toFixed(2)}T`;
    if (n >= 1e9) return `$${(n / 1e9).toFixed(1)}B`;
    if (n >= 1e6) return `$${(n / 1e6).toFixed(0)}M`;
    if (n >= 1e3) return `$${(n / 1e3).toFixed(0)}K`;
    return `$${Math.round(n)}`;
  },
  mesh: (n: number) => (n >= 1e9 ? `$${n / 1e9}B` : `$${n / 1e6}M`),
  duration(mins: number) {
    const d = Math.floor(mins / 1440);
    const h = Math.floor((mins % 1440) / 60);
    const m = mins % 60;
    return d > 0 ? `${d}d ${h}h` : h > 0 ? `${h}h ${m}m` : `${m}m`;
  },
  companies,

  // ---- top bar ----
  home: "GCC Market Watch, home",
  views: "Views",
  table: "Table",
  weigh: "Weigh",
  replay: "Replay",
  mine: "My pearls",
  search: "Search (Ctrl K)",
  sounds: "Pearl sounds",
  soundsOn: "Turn pearl sounds on",
  soundsOff: "Turn pearl sounds off",
  daylight: "Switch to daylight",
  lamplight: "Switch to lamplight",
  source: "Source code on GitHub",
  switchLang: "العربية",
  switchLangShort: "عربي",

  // ---- periods and arrangements ----
  period: {
    d: { short: "Today", phrase: "today" },
    w: { short: "1 week", phrase: "over one week" },
    m: { short: "1 month", phrase: "over one month" },
    ytd: { short: "This year", phrase: "this year" },
  } satisfies Record<Period, { short: string; phrase: string }> as Record<Period, { short: string; phrase: string }>,
  arrange: "Arrange pearls",
  periodLabel: "Period",
  byMarket: "By market",
  bySector: "By sector",
  byMove: "By move",
  rose: "rose",
  fell: "fell",
  unchanged: "unchanged",
  changes: (phrase: string) => `Changes ${phrase}`,
  unchangedAxis: "Unchanged",
  orMore: (pct: string) => `${pct} or more`,

  // ---- the table ----
  headline: "Every listed company in the Gulf is a pearl",
  intro: (phrase: string) => `The heavier the pearl, the more the company is worth. White pearls rose and black pearls fell ${phrase}.`,
  noPrices: ["There are no prices yet. Run ", " to fetch them, then reload."] as [string, string],
  pricesFrom: (when: string) => `Prices from ${when}, your time.`,
  pictureTitle: "Every listed company in the Gulf",
  pictureNote: "White pearls rose, black pearls fell. Heavier pearls are worth more.",
  pictureWhy: "Before oil, pearls were the Gulf's main trade. Merchants graded them with sieves and weighed them on a brass scale. Here, each pearl is a listed company.",
  savePicture: "Save as a picture",
  tableLabel: (n: number) => `${companies(n)} drawn as pearls, sized by market value. The same companies are listed in the table below.`,
  strandLabel: (name: string) => `${name} share price as a strand of pearls. Figures are in the text beside it.`,
  pickSieve: "Pick a sieve to shake out the small ones",
  sieved: (n: number, mesh: string) => (n === 1 ? `1 pearl of ${mesh} or more stays` : `${n} pearls of ${mesh} or more stay`),
  sieveLabel: "Sieve by market value",
  noSieve: "No sieve, every company",
  sieve: (mesh: string) => `${mesh} or more`,

  // ---- card beside a pearl ----
  noChange: "No change figure",
  worth: (price: string, value?: string) => `${price}, worth ${value ?? "an unknown amount"}`,
  inMarket: (sector: string, market: string) => `${sector}, ${market}`,
  noPast: "Not enough past prices for a chart yet",
  dayRange: (day: string) => `Price range on ${day}`,
  lowest: (price: string) => `Low ${price}`,
  highest: (price: string) => `High ${price}`,
  closeBefore: (price: string) => `Previous close ${price}`,
  weekTo: (day: string) => `Week to ${day}`,
  closedAt: (price: string, pct: string) => `Closed at ${price}, ${pct}`,
  sharesTraded: (n: string) => `${n} shares traded`,

  // ---- one market ----
  allMarkets: "All markets",
  marketsOf: (country: string) => `${country} markets`,
  indexToday: (pct: string) => `${pct} today`,
  marketWorth: (n: number, value: string) => `${n === 1 ? "One company" : companies(n)} worth ${value}.`,
  notFetched: ["The last update couldn't fetch this market. It tries again about every 15 minutes during trading hours. Until then, see ", "the exchange's own website", "."] as [string, string, string],
  trades: (name: string, days: string, open: string, close: string) => `${name} trades ${days}, ${open} to ${close} local time.`,
  visitExchange: "Visit the exchange",

  // ---- market status ----
  open: "Market open",
  openOf: (n: number, of: number) => `${n} of ${of} markets open`,
  closed: (wait: string) => `Market closed, opens in ${wait}`,
  allClosed: (market: string, wait: string) => `Markets closed, ${market} opens in ${wait}`,
  noTrading: "No trading today",

  // ---- one company ----
  onThisMarket: (n: number) => `${companies(n)} on this market`,
  oneWeek: "One week",
  oneMonth: "One month",
  thisYear: "This year",
  marketValue: "Market value",
  unknown: "Unknown",
  rank: "Size on this market",
  rankOf: (n: number, of: number) => `${n} of ${of}`,
  tradedToday: "Traded today",
  listedOn: "Listed",
  nothing: "Nothing",
  strandLength: "Length of strand",
  strands: { "1M": "1 month", "3M": "3 months", "1Y": "1 year" } as Record<"1M" | "3M" | "1Y", string>,
  strandNote: { day: "One pearl a day, strung at the closing price. Bigger pearls had more shares traded.", week: "One pearl a week, strung at the closing price. Bigger pearls had more shares traded." } as Record<"day" | "week", string>,
  strandTitle: { day: (n: string) => `${n}, one pearl a day`, week: (n: string) => `${n}, one pearl a week` } as Record<"day" | "week", (n: string) => string>,
  collecting: (need: number, have: number) =>
    `No free source has past prices for this company, so we save them one trading day at a time. The strand appears after ${need} days (${have} so far).`,
  toScale: "Put it on the scale",
  onTradingView: "Open on TradingView",
  dayByDay: (name: string) => `${name}, day by day`,
  candleNote: "Gold candles closed higher than they opened, red candles lower.",
  about: (name: string) => `About ${name}`,
  aboutNote: "Technical rating, financials, profile and news, from TradingView.",
  dailyClose: "Daily close",
  chartRange: "Chart range",
  loadingChart: "Loading chart…",
  chartCollecting: "Price history is still being collected",
  chartCollectingNote: (need: number, have: number) =>
    `No free source has past prices for this one, so we save one trading day at a time. The chart appears after ${need} days (${have} so far).`,

  // ---- weighing ----
  weighTitle: "Weigh companies against each other",
  pan: { left: "Left pan", right: "Right pan" } as Record<"left" | "right", string>,
  addTo: { left: "Add to left", right: "Add to right" } as Record<"left" | "right", string>,
  takeOff: (name: string) => `Take ${name} off`,
  tryThese: "Try these",
  presets: [
    "Aramco against five whole countries",
    "Aramco against the rest of Saudi Arabia",
    "The UAE against Saudi Arabia without Aramco",
    "Al Rajhi Bank against all of Oman and Bahrain",
    "Qatar against Kuwait",
  ],
  allOf: (c: Country) => `All of ${the(c)}`,
  without: (c: Country, name: string) => `${c.code === "AE" ? "UAE" : c.name} without ${name}`,
  everyIn: (cs: Country[], everything: boolean) =>
    everything ? "every listed company in the Gulf" : `every listed company in ${list(cs.map(the))}`,
  list,
  emptyPans: "Put something in each pan.",
  emptyLeft: "Add something to the left pan to weigh against.",
  emptyRight: "Add something to the right pan to weigh against.",
  balance: (a: string, b: string) => `${a} and ${b} balance almost exactly.`,
  justOver: (a: string, b: string, plural: boolean) => `${a} only just ${plural ? "outweigh" : "outweighs"} ${b}.`,
  outweighs: (a: string, b: string, times: string, plural: boolean) => `${a} ${plural ? "weigh" : "weighs"} ${times} times as much as ${b}.`,

  // ---- replay ----
  replayTitle: "A year in the Gulf, week by week",
  replayIntro: "Pearls drift right if their price has risen since the first week, and left if it has fallen. White rose and black fell over the last four weeks.",
  replayStart: "Where the year begins",
  replayWorth: (value: string, pct: string) => `Together worth ${value}, ${pct} since the start`,
  weekTip: (worth: string, change: string) => `${worth}, ${change} that week`,
  follow: "Follow",
  followName: (name: string) => `Follow ${name} through the year`,
  replayLeftOut: (n: number, out: number) =>
    `${companies(n)}. Another ${out} are left out: mostly companies in Abu Dhabi and Oman and new listings, because no free source has a full year of their prices, and a few whose past prices don't add up.`,
  replayAssume: "Market values assume each company had as many shares as it has today.",
  weekZero: "Scroll to move through the year, or drag along the string of pearls.",
  weekTold: (change: number, size: string, mover: string, by: string) =>
    `${Math.abs(change) < 0.005 ? "Together they barely moved this week." : `Together they ${change > 0 ? "rose" : "fell"} ${size} this week.`} ${mover} moved it most, ${by}.`,
  bestWeek: "Best week",
  worstWeek: "Worst week",
  followIntro: "The chart is its share price, one bead a week. Everyone else moves below, right if they have risen since the first week and left if they have fallen.",
  putBack: (touch: boolean) => `Double-${touch ? "tap" : "click"} its pearl to put it back`,
  followHint: "Click a pearl to follow it through the year.",
  clickToFollow: "Click to follow it",
  following: (name: string, pct: string) => `Following ${name}, ${pct} since the start`,
  openCompany: "Open its page",
  stopFollowing: "Stop following",
  week: "Week",
  weekEnding: (day: string) => `Week ending ${day}`,
  thatWeek: (pct: string) => `${pct} that week`,
  worthThen: (usd: string) => `Company worth ${usd}`,
  clickToWeek: "Click to go to this week",
  sinceStart: (pct: string) => `${pct} since the start`,
  fourWeeks: (pct: string) => `${pct} over four weeks`,
  lastFourWeeks: "Changes over the last four weeks",
  replayLabel: (n: number, day: string) => `${companies(n)} as pearls, spread by price change since the first week. Showing the week ending ${day}.`,
  replayMissing: "The year's prices couldn't be loaded. Reload to try again.",
  roseMostYear: "Rose most in a year",
  fellMostYear: "Fell most in a year",

  // ---- ledger ----
  loading: "Loading prices…",
  noneYet: "No prices yet.",
  indices: "Market by market",
  splitNote: "How many companies in each market fell (red) or rose (gold) today. Bar length is the share of that market.",
  splitLabel: (fell: number, rose: number, flat: number) => `${fell} fell, ${rose} rose, ${flat} unchanged`,
  fellCol: "Fell",
  roseCol: "Rose",
  indexWord: "Index",
  indexOf: (index: string, n: number) => `${index}, ${companies(n)}`,
  marketWord: "Market",
  indexChart: (name: string) => `${name} index`,
  sectorsToday: "Sectors today",
  sectorCaption: "Market-cap-weighted change today by sector",
  sectorNote: "Each bar is the sector's move, counting bigger companies for more. Choose a sector to see its companies.",
  noSectors: "No sector data yet.",
  allCompanies: (n: number) => (n === 1 ? "The one company here" : `All ${companies(n)}`),
  biggest: "Biggest moves today",
  whichMoves: "Which moves",
  roseMost: "Rose most",
  fellMost: "Fell most",
  tradedMost: "Traded most",
  noneRose: "No company rose today.",
  noneFell: "No company fell today.",
  noneTraded: "No trades recorded yet.",
  filter: "Name, ticker or sector",
  filterLabel: "Filter companies",
  compareTitle: "Against its sector and market",
  compareNote: "Bigger companies count for more in the two averages.",
  restOfSector: (sector: string) => `Rest of ${sector}`,
  restOfMarket: "Rest of its market",
  versus: (points: number) => (Math.abs(points) < 0.05 ? "This year it has moved in step with the rest of its sector." : `This year it has done ${Math.abs(points).toFixed(1)} points ${points > 0 ? "better" : "worse"} than the rest of its sector.`),
  nearTitle: "Closest in size",
  nearNote: (sector: string) => `In ${sector}, across the Gulf.`,
  panNote: (n: number, value: string) => `${companies(n)}, ${value} in all. The bars in both pans share one scale.`,
  ofPan: (pct: number) => `${pct > 0 && pct < 0.1 ? "under 0.1" : pct > 99.95 ? "100" : pct.toFixed(1)}% of the pan`,
  panRest: (n: number, value: string) => (n === 1 ? `And one more company, worth ${value}.` : `And ${n} more companies, worth ${value} together.`),
  everyMarket: "Every market",
  everySector: "Every sector",
  anySize: "Any size",
  anyMove: "Any move today",
  sizes: { xl: "$10B or more", l: "$1B to $10B", m: "$100M to $1B", s: "Under $100M" } as Record<Size, string>,
  dayMoves: { up: "Rose today", down: "Fell today", flat: "Unchanged today" } as Record<Move, string>,
  withCount: (word: string, n: number) => `${word} (${n})`,
  clearFilters: "Clear filters",
  noneFit: "No company fits all of these filters.",
  shownOf: (n: number, of: number) => `${n} of ${of}`,
  cols: {
    name: "Company", sector: "Sector", price: "Price", changePct: "Today", perfWeek: "1W", perfMonth: "1M", perfYtd: "YTD", marketCapUsd: "Market cap", traded: "Traded",
  } as Record<string, string>,
  colTitles: {
    perfWeek: "Change over one week", perfMonth: "Change over one month", perfYtd: "Change since 1 January", marketCapUsd: "In US dollars", traded: "Value traded today, in US dollars",
  } as Record<string, string>,
  noMatch: (q: string) => `No company here matches "${q}". Clear the filter, or press Ctrl K to search every market.`,
  showMore: (n: number) => `Show ${n} more`,
  showAll: (n: number) => `Show all ${n}`,
  liveFrom: { KW: "Every Boursa Kuwait stock, live from TradingView", AE: "Every UAE stock, DFM and ADX, live from TradingView" } as Record<string, string>,
  hours: "Trading hours",
  yourTime: "Your time",
  riyadhTime: "Riyadh time",
  whoseTime: "Whose time to show",
  inYourTime: (city: string | null) => `In your time${city ? ` (${city})` : ""},`,
  inRiyadhTime: "In Riyadh time,",
  nowIs: (time: string) => `now ${time}`,
  openUntil: (time: string) => `Open until ${time}`,
  opensOn: (day: string, time: string) => `Opens ${day} ${time}`,
  fromTo: (open: string, close: string) => `${open} to ${close}`,
  yourHours: (open: string, close: string, before: boolean) => `In your time, ${open}${before ? " the day before" : ""} to ${close}.`,
  hoursNote: "Scheduled hours. A short closing auction can follow, and a market with no trades today shows as closed. Parallel markets follow their parent exchange.",
  unknownCompany: (code: string) => `No company here has the code ${code}. It may have left the market.`,
  staleMarket: (when: string) => `The last update couldn't fetch this market, so these prices are from ${when}.`,
  newTitle: "Newly listed",
  newNote: "Companies that joined a Gulf market in the last 12 months. New ones appear here on their own.",

  // ---- my pearls ----
  mineTitle: "My Gulf pearls",
  sharedTitle: "A string of Gulf pearls",
  mineEmpty: "String the Gulf shares you own or follow. The most valuable company hangs in the middle.",
  mineMean: (n: number, pct: string, phrase: string) => (n === 1 ? `${pct} ${phrase}` : `On average ${pct} ${phrase}, counting each company equally`),
  mineGone: (n: number) => `${companies(n)} on this list can't be found. They may no longer be listed.`,
  mineList: "On this string",
  mineLabel: (n: number) => `${companies(n)} strung as a necklace, sized by market value. The same companies are in the table below.`,
  mineHint: "Name or ticker of a company to string",
  addPearl: "Add a company",
  startLargest: "Start with the 9 largest",
  copyLink: "Copy a link to this string",
  mineNote: "Your list is saved in this browser only. Anyone you give the link to sees which companies are on it.",
  theirsNote: "Someone shared this string. Changing it saves it as yours.",
  backToMine: "Back to mine",
  toMine: "Add to my pearls",
  offMine: "Take off my pearls",

  whyTitle: "Why pearls?",
  why: [
    "Before oil, this was the Gulf's market. By the end of the 19th century pearls brought in at least half of the region's incoming cash, by historian Robert Carter's estimate. The trade peaked around 1912 and collapsed after 1929, hit by the Depression and by Japanese cultured pearls.",
    "The pearl merchant, the tawwash (طواش), kept his tools in a red cloth bundle. He graded pearls through a set of pierced sieves, the tus (طوس), and weighed them on a small brass scale. This site does the same with today's companies.",
    "Reading white as a rise and black as a fall is our own idea, not a tradition. It works with any colour vision.",
  ],
  copied: "Copied",
  disclaimer:
    "For information only, not financial advice. Prices come from TradingView's screener and past prices from Yahoo Finance. Both are unofficial, delayed about 15 minutes, and may be wrong. Detailed charts use TradingView Lightweight Charts. Open source under the MIT licence.",

  // ---- search ----
  searchLabel: "Search companies and markets",
  addToPan: { left: "Add to the left pan", right: "Add to the right pan" } as Record<"left" | "right", string>,
  searchHint: (n: number) => `Search ${companies(n)} by name or ticker`,
  panHint: { left: "Add a company or country to the left pan", right: "Add a company or country to the right pan" } as Record<"left" | "right", string>,
  noResults: (q: string) => `Nothing matches "${q}". Try a ticker like 2222, or part of a company name.`,
  results: "Companies",
  largest: "Largest companies",
  wholeCountries: "Whole countries",
  markets: "Markets",
  everyCompany: "Every company in the Gulf",
  everyCompanyIn: (c: Country) => `Every company in ${the(c)}`,
  toMove: "to move",
  toOpen: "to open",
  toAdd: "to add",
};

export type Strings = typeof en;
