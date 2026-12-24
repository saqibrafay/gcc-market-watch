/** Folds case and the Arabic spellings people type interchangeably, so "الاهلي" finds "الأهلي". */
export const fold = (s: string) =>
  s
    .toLowerCase()
    .replace(/[\u0640\u064b-\u0652]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه");

/** Search words, folded. */
export const wordsOf = (query: string) => fold(query).trim().split(/\s+/).filter(Boolean);
