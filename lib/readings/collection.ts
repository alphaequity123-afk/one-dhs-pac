import records from "@/data/readings/reading-collection.json";
import connections from "@/data/readings/reading-connections.json";

/**
 * Reading notes for 304 books, moved from the original One DSD app (lib/content/reading-collection.json) on
 * 2026-12-07. The copy in data/readings keeps only the fields the pages show; review and provenance fields stay in the
 * original repository. Each reading is also published as a resource (/r/<slug>, legacy address /learn/readings/<id>).
 */
export type Reading = (typeof records)[number];
export type ReadingConnection = (typeof connections)[number];

export const readings: Reading[] = records;

export const READING_SECTIONS = [
  "Foundations of equity practice", "Workplace inclusion and leadership",
  "Equity strategy, systems change and measurement", "Disability, accessibility and disability justice",
  "Cultural intelligence and intercultural competence", "Race, ethnicity and history",
  "Gender, LGBTQ+ and intersectional identity", "Allyship, dialogue and personal growth",
  "Public sector, health and human services equity",
] as const;

export const READING_THEMES = [
  { id: "identity", title: "Culture, identity and intercultural practice" },
  { id: "access", title: "Accessibility, language and communication" },
  { id: "disability", title: "Disability rights and person-centered services" },
  { id: "policy", title: "Policy, programs and public decisions" },
  { id: "workforce", title: "Workplace culture and staff development" },
  { id: "partnership", title: "Community partnership and shared influence" },
  { id: "leadership", title: "Leadership and organizational change" },
  { id: "evidence", title: "Evidence, learning and improvement" },
] as const;

export const READINGS_HOME = "/learn/readings";
export const readingHref = (id: string) => `${READINGS_HOME}/${id}`;
export const readingById = (id: string) => /^reading-\d{3}$/.test(id) ? readings.find(reading => reading.id === id) : undefined;
export const sectionTitle = (section: number) => READING_SECTIONS[section - 1] ?? "";
export const themeTitle = (id: string) => READING_THEMES.find(theme => theme.id === id)?.title ?? id;
export const connectionsFor = (reading: Reading): ReadingConnection[] => connections.filter(item => item.book === reading.number);

/** Readings whose "connections to your work" notes were written for Disability Services Division staff. */
export const writtenForDsd = (reading: Reading) => /\b(?:DSD|Disability Services Division)\b/.test(reading.relevance.join(" "));

/** The service-notice practice example draws on these three readings. */
export const SERVICE_NOTICE_READINGS = ["reading-196", "reading-198", "reading-105"] as const;

export function searchReadings(query: string, theme: string, section: string): Reading[] {
  const words = query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  return readings.filter(book => (!theme || book.themes.includes(theme))
    && (!section || String(book.section) === section)
    && words.every(word => `${book.title} ${book.authors} ${book.overview.join(" ")} ${book.mainPoints.join(" ")}`.toLocaleLowerCase().includes(word)));
}

/** A one-line preview of a longer sentence, cut at a word boundary. */
export function oneLine(text: string, max = 180): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,;:]$/, "")}…`;
}
