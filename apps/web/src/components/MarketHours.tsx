import { fmtClock, isOpen, riyadhClock, sessions, useNow } from "../lib/hours";
import { href } from "../lib/route";

// Shared axis for every exchange, in Riyadh time.
const AXIS_START = 8 * 60;
const AXIS_END = 16 * 60;
const SPAN = AXIS_END - AXIS_START;
const pct = (min: number) => `${((min - AXIS_START) / SPAN) * 100}%`;
const TICKS = [8, 10, 12, 14, 16];

/** Today's trading sessions for all seven exchanges on one time axis. */
export default function MarketHours() {
  const now = useNow();
  const { minutes } = riyadhClock(now);
  const nowInAxis = minutes >= AXIS_START && minutes <= AXIS_END;

  return (
    <div className="frame hatch w-full">
      <div className="card px-5 pt-5 pb-4">
        <div className="flex items-baseline justify-between">
          <p className="num text-4xl font-semibold tracking-tight">{fmtClock(minutes)}</p>
          <p className="font-mono text-xs tracking-wide text-dim">RIYADH TIME</p>
        </div>

        <div className="relative mt-5">
          <ul className="space-y-2">
            {sessions.map((s) => {
              const open = isOpen(s, now);
              return (
                <li key={s.exchange.id}>
                  <a
                    href={href(s.countryCode, s.exchange.id)}
                    className="group grid grid-cols-[5.5rem_1fr] items-center gap-3"
                    aria-label={`${s.exchange.short}: ${fmtClock(s.open)} to ${fmtClock(s.close)} Riyadh time, ${open ? "open now" : "closed"}`}
                  >
                    <span className={`truncate text-sm group-hover:text-pearl ${open ? "text-pearl" : "text-mist"}`}>
                      {s.exchange.short}
                    </span>
                    <span className="relative block h-2.5 rounded-full bg-raised">
                      <span
                        className={`absolute inset-y-0 rounded-full ${open ? "bg-accent" : "bg-dim/70"}`}
                        style={{ left: pct(s.open), width: `${((s.close - s.open) / SPAN) * 100}%` }}
                      />
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>

          {/* "Now" marker across all rows, aligned to the bar column. */}
          {nowInAxis && (
            <div className="pointer-events-none absolute inset-y-0 right-0 left-[calc(5.5rem+0.75rem)]" aria-hidden>
              <div className="absolute -inset-y-1.5 w-px bg-pearl" style={{ left: pct(minutes) }} />
            </div>
          )}
        </div>

        <div className="mt-2 grid grid-cols-[5.5rem_1fr] gap-3">
          <span />
          <div className="relative h-4">
            {TICKS.map((h, i) => (
              <span
                key={h}
                className="num absolute text-[11px] text-dim"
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

        <p className="mt-3 text-xs text-dim">Scheduled hours. Public holidays aren't shown.</p>
      </div>
    </div>
  );
}
