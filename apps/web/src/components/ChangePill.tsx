import { fmtPct } from "../lib/data";

/** Tinted pill with a direction arrow, e.g. "↘ 1.11%". The arrow carries direction, so no sign. */
export default function ChangePill({ pct, size = "sm" }: { pct: number; size?: "sm" | "md" }) {
  const tone =
    pct > 0
      ? "bg-up-ink/15 text-up-ink"
      : pct < 0
        ? "bg-down-ink/15 text-down-ink"
        : "bg-raised text-mist";
  return (
    <span
      className={`num inline-flex items-center gap-1 rounded-full font-semibold ${tone} ${
        size === "md" ? "px-2.5 py-1 text-sm" : "px-2 py-0.5 text-xs"
      }`}
      aria-label={fmtPct(pct)}
    >
      <svg viewBox="0 0 10 10" className="h-2.5 w-2.5" aria-hidden>
        {pct === 0 ? (
          <path d="M1.5 5h7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        ) : (
          <path
            d="M2 8 8 2M3.5 2H8v4.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            transform={pct < 0 ? "scale(1 -1) translate(0 -10)" : undefined}
          />
        )}
      </svg>
      {Math.abs(pct).toFixed(2)}%
    </span>
  );
}
