import { useStrings } from "../i18n";
import { SITE } from "../lib/site";
import Copy from "./Copy";

/** Today's picture, and the line of Markdown that puts it in a README. */
export default function Embed({ card, name }: { /** File name in data/cards, without .svg. */ card: string; name: string }) {
  const t = useStrings();
  const code = `[![${t.embedAlt(name)}](${SITE}data/cards/${card}.svg)](${SITE})`;
  return (
    <section aria-labelledby="embed" className="grid grid-cols-1 items-center gap-x-14 gap-y-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <img src={`./data/cards/${card}.svg`} alt={t.embedAlt(name)} width={1200} height={630} loading="lazy" className="h-auto w-full rounded-lg" />
      <div>
        <h2 id="embed">{t.embedTitle}</h2>
        <p className="note mt-2 !text-[15px]">{t.embedNote}</p>
        <pre dir="ltr" className="mt-4 rounded-lg bg-raised p-3.5 text-left text-[13px] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">
          <code>{code}</code>
        </pre>
        <Copy text={() => code} className="ctl mt-3 border border-line">
          {t.copy}
        </Copy>
      </div>
    </section>
  );
}
