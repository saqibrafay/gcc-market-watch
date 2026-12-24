import { useStrings } from "../i18n";
import { fmtClock, isOpen, mainSessions, riyadhClock, useNow, useShut } from "../lib/hours";
import { href } from "../lib/route";

// One shared axis for every exchange, in Riyadh time.
const AXIS_START = 8 * 60;
const AXIS_END = 16 * 60;
const SPAN = AXIS_END - AXIS_START;
const pct = (min: number) => `${((min - AXIS_START) / SPAN) * 100}%`;
const TICKS = [8, 10, 12, 14, 16];
const LABEL = "5.75rem";

/** Today's trading sessions for the seven main exchanges, with a "now" line. */
export default function MarketHours() {
  const now = useNow();
  const shut = useShut(now);
  const t = useStrings();
  const { minutes } = riyadhClock(now);
  const nowInAxis = minutes >= AXIS_START && minutes <= AXIS_END;

  return (
    <section aria-labelledby="hours">
      <h2 id="hours">{t.hours}</h2>
      <p className="note mt-1 mb-5">
        {t.riyadhNow} <span className="num font-medium text-ink">{fmtClock(minutes)}</span>
      </p>

      <div>
        <div className="relative">
          <ul className="space-y-[9px]">
            {mainSessions.map((s) => {
              const open = isOpen(s, now, shut);
              return (
                <li key={s.exchange.id}>
                  <a
                    href={href(s.countryCode, s.exchange.id)}
                    className="group grid items-center gap-3"
                    style={{ gridTemplateColumns: `${LABEL} 1fr` }}
                    aria-label={t.hoursOf(t.market(s.exchange), fmtClock(s.open), fmtClock(s.close), open ? t.openNow : t.closedNow)}
                  >
                    <span className={`truncate text-[15px] group-hover:underline ${open ? "text-ink" : "text-mist"}`}>
                      {t.market(s.exchange)}
                    </span>
                    <span className="relative block h-2.5 rounded-full bg-raised">
                      <span
                        className={`absolute inset-y-0 rounded-full ${open ? "bg-brass" : "bg-dim/50"}`}
                        style={{ left: pct(s.open), width: `${((s.close - s.open) / SPAN) * 100}%` }}
                      />
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
          {nowInAxis && (
            <div className="pointer-events-none absolute inset-y-0" style={{ insetInlineStart: `calc(${LABEL} + 0.75rem)`, insetInlineEnd: 0 }} aria-hidden>
              <div className="absolute -inset-y-1.5 w-px bg-accent" style={{ left: pct(minutes) }} />
            </div>
          )}
        </div>

        <div className="mt-2 grid gap-3" style={{ gridTemplateColumns: `${LABEL} 1fr` }}>
          <span />
          <div className="relative h-4">
            {TICKS.map((h, i) => (
              <span
                key={h}
                className="num absolute text-[13px] text-dim"
                style={{
                  left: pct(h * 60),
                  transform: i === 0 ? "none" : i === TICKS.length - 1 ? "translateX(-100%)" : "translateX(-50%)",
                }}
              >
                {String(h).padStart(2, "0")}:00
              </span>
            ))}
          </div>
        </div>
      </div>

      <p className="note mt-5">
        {t.hoursNote}
      </p>
    </section>
  );
}
