import { useState } from "react";
import { useStrings } from "../i18n";
import { cityOf, fmtDay, fmtHour, fmtTime, ownZone, readClock, RIYADH, sameClock } from "../lib/clock";
import { isOpen, mainSessions, nextSession, riyadhMidnight, useNow, useShut } from "../lib/hours";
import { href } from "../lib/route";

// One stretch of time holds every session: 08:00 to 16:00 in Riyadh. It is labelled in the reader's time.
const FROM = 8 * 60;
const SPAN = 8 * 60;
const pct = (min: number) => `${((min - FROM) / SPAN) * 100}%`;
const MINUTE = 60_000;

/** When the seven main exchanges trade, in the visitor's own time or Riyadh's. */
export default function MarketHours() {
  const now = useNow();
  const shut = useShut(now);
  const t = useStrings();
  const own = ownZone();
  const away = !sameClock(now, own, RIYADH);
  const [gulf, setGulf] = useState(false);
  const zone = gulf || !away ? RIYADH : own;
  const style = { zone, locale: t.locale };
  const city = cityOf(own);

  const rows = mainSessions.map((s) => ({ s, open: isOpen(s, now, shut), ...nextSession(s, now, shut) }));
  // Label the day of the next session, whose clocks may have changed by then.
  const day = riyadhMidnight(new Date(Math.min(...rows.map((r) => r.opens.getTime()))));
  const ticks: { min: number; word: string }[] = [];
  for (let min = FROM; min <= FROM + SPAN; min += 15) {
    const at = new Date(day + min * MINUTE);
    const { hour, minute } = readClock(at, zone);
    if (minute === 0 && hour % 2 === 0) ticks.push({ min, word: fmtHour(at, style) });
  }
  const nowMin = (now.getTime() - riyadhMidnight(now)) / MINUTE;
  const nowShows = nowMin >= FROM && nowMin <= FROM + SPAN;

  return (
    <section aria-labelledby="hours">
      <h2 id="hours">{t.hours}</h2>
      <div className="mt-1 mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="note">
          {zone === own && away ? t.inYourTime(city) : t.inRiyadhTime}{" "}
          <span className="num font-medium text-ink">{t.nowIs(fmtTime(now, style))}</span>
        </p>
        {away && (
          <div role="group" aria-label={t.whoseTime} className="-mx-1 flex gap-0.5">
            <button type="button" className="ctl" aria-pressed={!gulf} onClick={() => setGulf(false)}>
              {t.yourTime}
            </button>
            <button type="button" className="ctl" aria-pressed={gulf} onClick={() => setGulf(true)}>
              {t.riyadhTime}
            </button>
          </div>
        )}
      </div>

      <ul>
        {rows.map(({ s, open, opens, closes }) => (
          <li key={s.exchange.id} className="border-t border-line/60">
            <a href={href(s.countryCode, s.exchange.id)} className="hours-row group py-2.5">
              <span className="min-w-0">
                <span className="block truncate text-[15px] font-medium group-hover:underline">{t.market(s.exchange)}</span>
                <span className={`num block text-[13px] ${open ? "font-medium text-ink" : "text-dim"}`}>
                  {open ? t.openUntil(fmtTime(closes, style)) : t.opensOn(fmtDay(opens, style), fmtTime(opens, style))}
                </span>
              </span>
              <span className="hours-bar relative block h-3 rounded-full bg-raised" dir="ltr" aria-hidden>
                <span
                  className={`absolute inset-y-0 rounded-full ${open ? "bg-brass" : "bg-dim/50"}`}
                  style={{ left: pct(s.open), width: `${((s.close - s.open) / SPAN) * 100}%` }}
                />
                {nowShows && <span className="absolute -inset-y-1 w-0.5 rounded-full bg-accent" style={{ left: pct(nowMin) }} />}
              </span>
              <span className="num text-end text-[14px] whitespace-nowrap text-mist">
                {t.fromTo(fmtTime(opens, style), fmtTime(closes, style))}
              </span>
            </a>
          </li>
        ))}
      </ul>

      <div className="hours-row" aria-hidden>
        <span className="hours-bar relative block h-5" dir="ltr">
          {ticks.map(({ min, word }) => (
            <span
              key={min}
              className="num absolute text-[13px] whitespace-nowrap text-dim"
              style={{ left: pct(min), transform: `translateX(-${min < FROM + 30 ? 0 : min > FROM + SPAN - 30 ? 100 : 50}%)` }}
            >
              {word}
            </span>
          ))}
        </span>
      </div>

      <p className="note mt-4">{t.hoursNote}</p>
    </section>
  );
}
