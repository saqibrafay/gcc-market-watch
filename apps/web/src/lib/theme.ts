import { useSyncExternalStore } from "react";

// Dark is the default. The choice is kept in localStorage and applied as
// <html data-theme="…">; index.html sets it before first paint to avoid a flash.

export type Theme = "dark" | "light";
const KEY = "gcc-theme";
const listeners = new Set<() => void>();

function read(): Theme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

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
    () => "dark",
  );
}
