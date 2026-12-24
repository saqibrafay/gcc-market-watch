import { fmtPct } from "../lib/data";

/** A % change with its dot: pearls on the cloth, brass and red on the page. The sign says it too. */
export default function ChangePill({ pct, ball = true }: { pct: number | undefined; ball?: boolean }) {
  if (pct == null) return <span className="num text-dim">–</span>;
  const kind = pct >= 0.005 ? "up" : pct <= -0.005 ? "down" : "flat";
  return (
    <span className="num inline-flex items-center justify-end gap-[0.4em] whitespace-nowrap">
      {ball && <span aria-hidden className={`ball ball-${kind}`} />}
      {fmtPct(kind === "flat" ? 0 : pct)}
    </span>
  );
}
