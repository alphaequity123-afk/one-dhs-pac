import data from "../../data/search/acronyms.json" with { type: "json" };

/**
 * Which program acronyms a search uses (data/search/acronyms.json). Kept free of server and bundler-only imports so
 * the header Search (lib/essentials/render.ts, which plain Node also runs) and the server searches read one map.
 */
export type AcronymTerm = { acronym: string; expansion?: string; matchCase?: boolean; records: string[] };

export const ACRONYMS: AcronymTerm[] = (data as { terms: AcronymTerm[] }).terms;

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function hits(term: AcronymTerm, question: string): boolean {
  const name = escape(term.acronym);
  // Short acronyms that are also everyday words ("ac", "bi", "ics") count only in capitals, or just before "waiver".
  if (term.matchCase) return new RegExp(`(?<![A-Za-z0-9])${name}(?![A-Za-z0-9])`).test(question) || new RegExp(`(?<![a-z0-9])${name}\\s+waivers?\\b`, "i").test(question);
  return new RegExp(`(?<![a-z0-9])${name}(?![a-z0-9])`, "i").test(question);
}

/** The acronyms a question uses, in map order. A full name already searches well on its own words, so only the letters count. */
export function matchAcronyms(question: string): AcronymTerm[] {
  return ACRONYMS.filter(term => hits(term, question));
}
