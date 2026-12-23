import data from "../../data/search/best-bets.json" with { type: "json" };
import { ACRONYMS, matchAcronyms } from "./acronym-match.ts";
import { calendarDate } from "./calendar-date.ts";

/**
 * Best bets: pages of this site that a search offers first for words people commonly type (usability re-measure,
 * 2026-12-21). "CADI" or "waiver" offers the home and community-based services pages, "community briefs" offers
 * Minnesota Communities, "leadership styles" offers the style finder and "Culture Calendar" opens the calendar.
 * The header Search (lib/essentials/render.ts), the Library and /api/search read this one list
 * (data/search/best-bets.json). No database or server imports, so plain Node and tests can use it.
 */
type Unit = "dsd" | "dhs";
type Entry = { group: string; title: string; titleDhs?: string; href: string; hrefDhs?: string; description: string; acronyms?: boolean; byCommunity?: boolean; exact?: string[]; terms: string[] };
export type BestBet = { group: string; title: string; href: string; description: string };

const ENTRIES = (data as { bets: Entry[] }).bets;
/** Words people use for a community, and the community's name in the organization directory's own filter. */
const COMMUNITIES = Object.entries((data as { communities: Record<string, string> }).communities);

/** Lower case, accents and punctuation removed, words separated by single spaces and padded, for whole-word matching. */
export function normalizeSearch(text: string): string {
  return " " + text.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim() + " ";
}

const shown = (entry: Entry, unit: Unit): BestBet => ({
  group: entry.group,
  title: unit === "dhs" ? entry.titleDhs ?? entry.title : entry.title,
  href: unit === "dhs" ? entry.hrefDhs ?? entry.href : entry.href,
  description: entry.description,
});

/** How closely a page answers the search: the length of its longest term found as whole words (0 for none). */
function closeness(entry: Entry, query: string, acronyms: boolean): number {
  const q = normalizeSearch(query);
  const found = entry.terms.map(normalizeSearch).filter(term => term.trim() && q.includes(term)).map(term => term.trim().length);
  return Math.max(0, ...found, entry.acronyms && acronyms ? 1 : 0);
}

/** A directory with a community filter opens on the community a search names: "Somali organizations". */
function forCommunity(entry: Entry, bet: BestBet, query: string): BestBet {
  if (!entry.byCommunity) return bet;
  const q = normalizeSearch(query);
  const found = COMMUNITIES.find(([words]) => q.includes(normalizeSearch(words)));
  return found ? { ...bet, href: `${bet.href}?community=${found[1]}` } : bet;
}

/** The day or month a search names, in the full calendar: "March 9 observance". */
function calendarBet(query: string, unit: Unit, now?: string): BestBet[] {
  const date = calendarDate(query, now);
  const calendar = ENTRIES.find(entry => entry.group === "calendar");
  if (!date || !calendar) return [];
  return [{ group: "calendar", title: `${shown(calendar, unit).title}: ${date.label}`, href: date.href, description: `Observances listed for ${date.label} across Minnesota communities.` }];
}

/**
 * The pages to offer for a search, closest first. When one page of a group matches, the rest of its group is offered
 * after it, so "Waiver Reimagine" offers that page and then the other HCBS pages. A date opens the calendar at that
 * date, before anything else.
 */
export function bestBets(query: string, unit: Unit, max = 3, now?: string): BestBet[] {
  if (!query.trim()) return [];
  const acronyms = matchAcronyms(query).length > 0;
  const scored = ENTRIES.map((entry, order) => ({ entry, order, score: closeness(entry, query, acronyms) }));
  const groups = new Set(scored.filter(s => s.score > 0).map(s => s.entry.group));
  const pages = scored
    .filter(s => s.score > 0 || groups.has(s.entry.group))
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .map(s => forCommunity(s.entry, shown(s.entry, unit), query));
  return [...calendarBet(query, unit, now), ...pages].slice(0, max);
}

/** A page whose name is exactly what was typed ("Culture Calendar"), which Enter opens directly. */
export function exactBet(query: string, unit: Unit): BestBet | null {
  const q = normalizeSearch(query);
  const entry = ENTRIES.find(e => [e.title, e.titleDhs ?? "", ...(e.exact ?? [])].some(name => name && normalizeSearch(name) === q));
  return entry ? shown(entry, unit) : null;
}

/**
 * The header Search's quick list: one row per page, with its terms (and, for the HCBS pages, the program acronyms) as
 * hidden match words, and the names Enter opens directly. Full program names stay out of the quick list's match words
 * so an everyday word such as "community" does not put the HCBS pages first; the Library reads them (lib/search/acronyms.ts).
 */
export function quickEntries(unit: Unit): { title: string; href: string; key: string; exact: string[] }[] {
  const acronymWords = ACRONYMS.map(term => term.acronym).join(" ");
  return ENTRIES.map(entry => {
    const bet = shown(entry, unit);
    return {
      title: bet.title,
      href: bet.href,
      key: [...entry.terms, entry.acronyms ? acronymWords : ""].join(" ").replace(/\s+/g, " ").trim(),
      exact: [...new Set([entry.title, entry.titleDhs ?? "", ...(entry.exact ?? [])].filter(Boolean).map(name => normalizeSearch(name).trim()))],
    };
  });
}
