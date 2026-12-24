import { useStrings } from "../i18n";

/**
 * How many of a market's companies fell and rose, out from one centre line: red to
 * the left, brass to the right, so the longer side is the day's answer.
 * `widest` is the largest share on either side of any market, which fills its half.
 */
export default function SplitBar({ rose, fell, flat, widest }: { rose: number; fell: number; flat: number; widest: number }) {
  const t = useStrings();
  const total = rose + fell + flat || 1;
  // Each half keeps room for its count, which stands at the end of the bar.
  const width = (n: number) => `calc((100% - 2.75rem) * ${(n / total / widest).toFixed(4)})`;
  const count = "num w-11 px-2 font-semibold";
  const bar = "h-5 min-w-[3px]";
  return (
    <div className="grid grid-cols-2" dir="ltr">
      <span className="sr-only">{t.splitLabel(fell, rose, flat)}</span>
      <span aria-hidden className="flex items-center justify-end border-r-2 border-surface">
        <span className={`${count} text-end text-[var(--fall-text)]`}>{fell}</span>
        {fell > 0 && <span className={`${bar} rounded-l-[5px] bg-[var(--fall)]`} style={{ width: width(fell) }} />}
      </span>
      <span aria-hidden className="flex items-center">
        {rose > 0 && <span className={`${bar} rounded-r-[5px] bg-[var(--rise)]`} style={{ width: width(rose) }} />}
        <span className={`${count} text-[var(--rise-text)]`}>{rose}</span>
      </span>
    </div>
  );
}
