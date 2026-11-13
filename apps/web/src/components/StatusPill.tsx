import { marketStatus, useNow, type Session } from "../lib/hours";

/** Small pill: green dot when a market is open, grey when all are closed. */
export default function StatusPill({ sessions }: { sessions?: Session[] }) {
  const now = useNow();
  const s = marketStatus(now, sessions);
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-sm text-mist">
      <span className={`h-1.5 w-1.5 rounded-full ${s.open ? "bg-accent" : "bg-dim"}`} aria-hidden />
      {s.text}
    </span>
  );
}
