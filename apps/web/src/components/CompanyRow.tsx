import type { ReactNode } from "react";
import { useStrings } from "../i18n";
import type { Quote } from "../lib/data";
import { href } from "../lib/route";
import Logo from "./Logo";

/** One company as a link: its name over a small line, and a figure over another. */
export default function CompanyRow({ q, under, figure, small, children }: { q: Quote; under: ReactNode; figure: ReactNode; small?: ReactNode; /** Goes below the row, inside the link. */ children?: ReactNode }) {
  const t = useStrings();
  return (
    <li className="border-b border-line/60 last:border-b-0">
      <a href={href(q.country, q.exchange, q.symbol)} className="group block py-2">
        <span className="flex items-center gap-3">
          <Logo q={q} size={28} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium group-hover:underline">{t.name(q)}</span>
            <span className="num block truncate text-[13px] text-dim">{under}</span>
          </span>
          <span className="num text-end">
            <span className="block">{figure}</span>
            {small && <span className="block text-[13px] text-dim">{small}</span>}
          </span>
        </span>
        {children}
      </a>
    </li>
  );
}
