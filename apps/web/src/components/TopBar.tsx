import { useState } from "react";
import { setLang, useStrings } from "../i18n";
import type { Route } from "../lib/route";
import { setTheme, useTheme } from "../lib/theme";
import { REPO } from "../lib/site";
import { setSound } from "../pearls/sound";

const icon = { viewBox: "0 0 20 20", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const round = "grid size-9 shrink-0 place-items-center rounded-full text-[#fff1ed] hover:bg-black/25";

/** Two pearls on a thread. */
export function Mark() {
  return (
    <svg viewBox="0 0 34 22" className="h-[22px] w-[34px]" aria-hidden>
      <path d="M0 11h34" stroke="#f3c56f" strokeWidth="1.4" />
      <circle cx="11" cy="11" r="8" fill="#fdf6f3" />
      <circle cx="24" cy="11" r="6.5" fill="#140a0d" />
      <circle cx="8.6" cy="8.2" r="2" fill="#fff" />
      <circle cx="22.2" cy="8.8" r="1.4" fill="#c9ccd4" />
    </svg>
  );
}

export default function TopBar({ route, onSearch }: { route: Route; onSearch: () => void }) {
  const theme = useTheme();
  const [sound, setOn] = useState(false);
  const t = useStrings();
  const page = route.page === "weigh" || route.page === "replay" || route.page === "mine" ? route.page : "table";

  return (
    <header className="relative z-10 flex shrink-0 items-center gap-2 px-5 max-sm:flex-wrap max-sm:py-3 sm:h-[68px] lg:px-7 min-[1500px]:px-10">
      <a href="#/" className="me-auto flex items-center gap-3 font-display text-[17px] font-semibold" aria-label={t.home}>
        <Mark />
        <span className="hidden sm:inline">GCC Market Watch</span>
      </a>

      <nav aria-label={t.views} className="pick !flex-nowrap max-sm:order-last max-sm:w-full">
        {(
          [
            ["table", "#/", t.table],
            ["weigh", "#/weigh", t.weigh],
            ["replay", "#/replay", t.replay],
            ["mine", "#/mine", t.mine],
          ] as const
        ).map(([id, to, word]) => (
          <a key={id} href={to} aria-current={page === id ? "page" : undefined}>
            {word}
          </a>
        ))}
      </nav>

      <button
        type="button"
        lang={t.code === "ar" ? "en" : "ar"}
        aria-label={t.switchLang}
        title={t.switchLang}
        onClick={() => setLang(t.code === "ar" ? "en" : "ar")}
        className="h-9 shrink-0 rounded-full px-2.5 font-display text-[15px] font-semibold text-[#fff1ed] hover:bg-black/25"
      >
        {t.switchLangShort}
      </button>
      <button type="button" onClick={onSearch} className={round} aria-label={t.search} title={t.search}>
        <svg {...icon} className="size-[18px]" aria-hidden>
          <circle cx="9" cy="9" r="5.5" />
          <path d="m13.5 13.5 4 4" />
        </svg>
      </button>
      <button
        type="button"
        className={`${round} max-sm:hidden`}
        aria-pressed={sound}
        aria-label={t.sounds}
        title={sound ? t.soundsOff : t.soundsOn}
        onClick={() => {
          setSound(!sound);
          setOn(!sound);
        }}
      >
        <svg {...icon} className="size-[18px]" aria-hidden>
          <path d="M3 8v4h3l4 3.5v-11L6 8H3Z" />
          {sound ? <path d="M13 7.5a3.5 3.5 0 0 1 0 5M15.2 5a7 7 0 0 1 0 10" /> : <path d="m13.5 8 4 4m0-4-4 4" />}
        </svg>
      </button>
      <button
        type="button"
        className={round}
        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        aria-label={theme === "dark" ? t.daylight : t.lamplight}
        title={theme === "dark" ? t.daylight : t.lamplight}
      >
        <svg {...icon} className="size-[18px]" aria-hidden>
          {theme === "dark" ? (
            <>
              <circle cx="10" cy="10" r="3.4" />
              <path d="M10 2.5v1.6M10 15.9v1.6M2.5 10h1.6M15.9 10h1.6M4.7 4.7l1.1 1.1M14.2 14.2l1.1 1.1M15.3 4.7l-1.1 1.1M5.8 14.2l-1.1 1.1" />
            </>
          ) : (
            <path d="M16.5 11.8A7 7 0 0 1 8.2 3.5a7 7 0 1 0 8.3 8.3Z" />
          )}
        </svg>
      </button>
      <a href={REPO} target="_blank" rel="noreferrer" className={round} aria-label={t.source} title={t.source}>
        <svg viewBox="0 0 16 16" className="size-[18px]" fill="currentColor" aria-hidden>
          <path d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.49c-2.23.48-2.7-.95-2.7-.95-.36-.92-.89-1.17-.89-1.17-.73-.5.05-.49.05-.49.8.06 1.23.83 1.23.83.72 1.22 1.87.87 2.33.66.07-.52.28-.87.5-1.07-1.77-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 8 0Z" />
        </svg>
      </a>
    </header>
  );
}
