import { useRef } from "react";
import { useStrings } from "../i18n";
import { SIEVES } from "../lib/scale";

/** The merchant's set of sieves. Each has bigger holes than the last; small pearls drop through. */
export default function Sieves({ value, onChange, left }: { value: number; onChange: (v: number) => void; left: number }) {
  const t = useStrings();
  const row = useRef<HTMLDivElement>(null);
  const i = Math.max(0, SIEVES.indexOf(value as (typeof SIEVES)[number]));
  const move = (d: number) => {
    const n = Math.max(0, Math.min(SIEVES.length - 1, i + d));
    onChange(SIEVES[n]!);
    row.current?.querySelectorAll<HTMLButtonElement>("button")[n]?.focus();
  };
  return (
    <div>
      <p className="mb-2.5 text-sm text-[#ffe9e4]" aria-live="polite">
        {value === 0 ? t.pickSieve : t.sieved(left, t.mesh(value))}
      </p>
      <div
        ref={row}
        role="radiogroup"
        aria-label={t.sieveLabel}
        className="flex gap-[7px]"
        onKeyDown={(e) => {
          if (e.key === (t.dir === "rtl" ? "ArrowLeft" : "ArrowRight") || e.key === "ArrowUp") move(1);
          else if (e.key === (t.dir === "rtl" ? "ArrowRight" : "ArrowLeft") || e.key === "ArrowDown") move(-1);
          else return;
          e.preventDefault();
        }}
      >
        {SIEVES.map((s, n) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={n === i}
            tabIndex={n === i ? 0 : -1}
            aria-label={s === 0 ? t.noSieve : t.sieve(t.mesh(s))}
            title={s === 0 ? t.noSieve : t.sieve(t.mesh(s))}
            onClick={() => onChange(s)}
            className="sieve"
            style={{ "--hole": `${0.55 + n * 0.62}px`, "--grid": `${3.4 + n * 1.75}px` } as React.CSSProperties}
          />
        ))}
      </div>
    </div>
  );
}
