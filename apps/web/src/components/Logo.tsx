import { memo, useState } from "react";
import type { Quote } from "../lib/data";

/** Company logo from TradingView's logo CDN, or the company's initials when there is none. */
function Logo({ q, size, onFill = false }: { q: Pick<Quote, "logoId" | "name">; size: number; onFill?: boolean }) {
  const [failed, setFailed] = useState<string>();
  const box = { width: size, height: size };
  if (!q.logoId || failed === q.logoId) {
    const initials = q.name
      .split(/\s+/)
      .filter((w) => /^[A-Za-z]/.test(w))
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("");
    return (
      <span
        aria-hidden
        className={`grid shrink-0 place-items-center rounded-full font-sans font-semibold ${
          onFill ? "bg-black/30 text-white" : "bg-raised text-mist"
        }`}
        style={{ ...box, fontSize: Math.max(8, size * 0.38) }}
      >
        {size >= 16 ? initials : ""}
      </span>
    );
  }
  return (
    <img
      src={`https://s3-symbol-logo.tradingview.com/${q.logoId}.svg`}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setFailed(q.logoId)}
      className="shrink-0 rounded-full bg-white"
      width={size}
      height={size}
      style={box}
    />
  );
}

export default memo(Logo);
