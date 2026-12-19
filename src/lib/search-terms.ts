const MAX_TERMS = 8;

/** Words of a search text: letters and digits only, so nothing in it can act as a search operator. */
export function searchTerms(q: string): string[] {
  return (q.normalize("NFKC").toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).slice(0, MAX_TERMS);
}
