import { useSyncExternalStore } from "react";

// Red cloth by day is the default; "dark" is the same table by lamplight. The
// choice is kept in localStorage and applied as <html data-theme="…">;
// index.html sets it before first paint to avoid a flash.

export type Theme = "dark" | "light";
const KEY = "gcc-cloth";
const listeners = new Set<() => void>();

const read = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* private mode: the choice just won't be remembered */
  }
  listeners.forEach((l) => l());
}

export function useTheme(): Theme {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    read,
    () => "light",
  );
}
