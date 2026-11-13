import { countries } from "../lib/markets";
import { href, type Route } from "../lib/route";
import { setTheme, useTheme } from "../lib/theme";

function Logo() {
  // A tiny treemap: the product's main view, as a mark.
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden>
      <rect x="2" y="2" width="11" height="20" rx="2.5" className="fill-accent" />
      <rect x="15" y="2" width="7" height="9" rx="2" className="fill-pearl" />
      <rect x="15" y="13" width="7" height="9" rx="2" className="fill-dim" />
    </svg>
  );
}

export default function SiteHeader({ route }: { route: Route }) {
  const theme = useTheme();
  const active = route.page === "country" ? route.country : "GCC";
  const link = (isActive: boolean) =>
    `shrink-0 rounded-full px-3 py-1.5 text-sm font-medium ${
      isActive ? "bg-raised text-pearl" : "text-mist hover:text-pearl"
    }`;

  return (
    <header className="sticky top-0 z-20 border-b border-line/60 bg-night/85 backdrop-blur">
      <div className="mx-auto flex max-w-[1240px] items-center gap-x-6 px-4 py-3 sm:px-6">
        <a href="#/" className="flex shrink-0 items-center gap-2.5">
          <Logo />
          <span className="text-lg font-bold tracking-tight">GCC Market Watch</span>
        </a>
        <nav aria-label="Markets" className="-my-1 flex min-w-0 flex-1 gap-0.5 overflow-x-auto py-1">
          <a href="#/" className={link(active === "GCC")} aria-current={active === "GCC" ? "page" : undefined}>
            All GCC
          </a>
          {countries.map((c) => (
            <a
              key={c.code}
              href={href(c.code)}
              className={link(active === c.code)}
              aria-current={active === c.code ? "page" : undefined}
            >
              {c.name === "United Arab Emirates" ? "UAE" : c.name}
            </a>
          ))}
        </nav>
        <span lang="ar" dir="rtl" className="hidden shrink-0 font-arabic text-sm text-dim lg:block">
          مرصد أسواق الخليج
        </span>
        <button
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          title={theme === "dark" ? "Light mode" : "Dark mode"}
          className="shrink-0 rounded-full border border-line p-2 text-mist hover:bg-raised hover:text-pearl"
        >
          <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            {theme === "dark" ? (
              <>
                <circle cx="10" cy="10" r="3.5" />
                <path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M4.3 15.7l1.4-1.4M14.3 5.7l1.4-1.4" />
              </>
            ) : (
              <path d="M16.5 11.5A7 7 0 0 1 8.5 3.5a7 7 0 1 0 8 8z" />
            )}
          </svg>
        </button>
      </div>
    </header>
  );
}
