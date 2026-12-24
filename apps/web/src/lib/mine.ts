import type { Token } from "./weigh";

// "My pearls": the companies a visitor picked. Saved in their browser only. The
// address holds the list too, so a string can be shared; opening someone else's
// doesn't replace your own until you change it.

export const MAX_MINE = 40;
const KEY = "gcc-mine";

export function loadMine(): Token[] {
  try {
    const got: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(got) ? got.filter((x): x is string => typeof x === "string").slice(0, MAX_MINE) : [];
  } catch {
    return []; // private windows can refuse storage
  }
}

export function saveMine(ids: Token[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    /* the address still holds it */
  }
}

/** Null is "whatever I saved". */
export const mineHref = (ids: Token[] | null) => (ids ? `#/mine/${ids.map(encodeURIComponent).join("+")}` : "#/mine");

export const addMine = (ids: Token[], id: Token) => (ids.includes(id) ? ids : [...ids, id].slice(0, MAX_MINE));
export const same = (a: Token[], b: Token[]) => a.length === b.length && a.every((x) => b.includes(x));
