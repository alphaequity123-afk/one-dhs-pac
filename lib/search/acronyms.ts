import data from "../../data/search/acronyms.json";
import { discoverySearchText } from "../discovery/catalog";
import { keywordQuery, words } from "../kb/text";

/**
 * Acronym-aware search for home and community-based services (HCBS) work.
 *
 * People search for "CADI", "CDCS" or "PCA"; many library records spell the program out in full, so a search for the
 * letters alone returned unrelated pages. The map in data/search/acronyms.json is the only place these are listed.
 * Plain functions with no database or server imports, so tests can use them directly.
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

/** A group that matches either the acronym or every word of its full name: `(cadi | (community & access & disability & inclusion))`. */
function group(term: AcronymTerm): string {
  const short = term.acronym.toLowerCase();
  const long = term.expansion ? words(term.expansion).filter(word => /^[a-z0-9]+$/.test(word) && word !== short) : [];
  return long.length ? `(${short} | (${long.join(" & ")}))` : short;
}

/**
 * The Postgres text-search query for a question. With no acronym it is exactly the query search used before:
 * every word ORed ("any") or ANDed ("all"). Each acronym, or its full name, becomes one group, so "CADI eligibility"
 * in "all" mode finds passages about eligibility that say either "CADI" or "Community Access for Disability Inclusion".
 */
export function searchKeywordQuery(question: string, mode: "all" | "any" = "any"): string {
  const base = keywordQuery(discoverySearchText(question));
  const join = mode === "all" ? " & " : " | ";
  const found = matchAcronyms(question);
  if (!found.length) return mode === "all" ? base.replaceAll(" | ", " & ") : base;
  const covered = new Set(found.map(term => term.acronym.toLowerCase()));
  const rest = base ? base.split(" | ").filter(word => !covered.has(word)) : [];
  return [...rest, ...found.map(group)].join(join);
}

/** The program records to place first for the acronyms a question uses: at most four, each once. */
export function acronymRecords(question: string, max = 4): string[] {
  return [...new Set(matchAcronyms(question).flatMap(term => term.records))].slice(0, max);
}
