import { useSyncExternalStore } from "react";
import { ar } from "./ar";
import { en, type Strings } from "./en";

export type { Strings };
export type Lang = "en" | "ar";

// The language is <html lang>. index.html sets it before first paint, from a
// ?lang= in the link, then the last choice, then the browser.

const KEY = "gcc-lang";
const listeners = new Set<() => void>();
const read = (): Strings => (document.documentElement.lang === "ar" ? ar : en);

export function setLang(lang: Lang) {
  // Say the language in the link too, so an Arabic page is shared as one.
  const url = new URL(window.location.href);
  if (lang === "ar") url.searchParams.set("lang", lang);
  else url.searchParams.delete("lang");
  window.history.replaceState(null, "", url);
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* private mode: the choice just won't be remembered */
  }
  listeners.forEach((l) => l());
}

/** The words, in the chosen language. */
export function useStrings(): Strings {
  return useSyncExternalStore((cb) => {
    listeners.add(cb);
    return () => listeners.delete(cb);
  }, read);
}
