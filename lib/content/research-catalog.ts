/**
 * The Research and evidence catalog (owner request, 2026-11-29): one place to find the program's research,
 * data, laws, guidance, community briefs and books. Entries point to where each item already lives; nothing is
 * copied. Built by scripts/research/build_catalog.py, which includes an outside link only after it opens.
 */
import records from "./research-catalog.json";
import { byUnit } from "@/lib/unit";

export type ResearchEntry = {
  title: string;
  type: string;
  evidence: string;
  href: string;
  topics: string[];
  authors?: string;
  year?: string;
  source?: string;
  note?: string;
  cited?: { title: string; href: string }[];
};

/** One study the two applications link to at different addresses of the same repository (docs/ONE-CODEBASE.md, section 7). */
const CORNELL_STUDY = byUnit({
  dsd: "https://ecommons.cornell.edu/entities/publication/e1f19f26-86ee-48f4-97f8-7d8a61088d70",
  dhs: "https://ecommons.cornell.edu/bitstream/1813/71443/1/Perry_3_A_meta_analysis.pdf",
});

export const RESEARCH_ENTRIES: ResearchEntry[] = (records as ResearchEntry[])
  .map(entry => entry.href.startsWith("https://ecommons.cornell.edu/entities/publication/e1f19f26-") ? { ...entry, href: CORNELL_STUDY } : entry);

export const RESEARCH_SECTIONS: { name: string; about: string }[] = [
  { name: "Research studies", about: "Peer-reviewed studies and published articles." },
  { name: "Case studies", about: "Accounts of how organizations applied an approach. Not independent research." },
  { name: "Data and measures", about: "Population data, statistics and the agency's equity measures." },
  { name: "Laws and policies", about: "Statutes, rules, orders and plain-language policy summaries." },
  { name: "Government guidance and reports", about: "Guidance, evaluations and reports from public agencies." },
  { name: "Guides and toolkits", about: "Technical standards, practitioner guides and university resources." },
  { name: "Minnesota Communities", about: "Background briefs to prepare for working with communities." },
  { name: "Books and reading summaries", about: "Summaries of books. Useful for ideas; not research evidence." },
];

export const PER_PAGE = 30;

export type ResearchQuery = { q: string; section: string; topic: string; letter: string };

const sortKey = (title: string) => title.toLowerCase().replace(/^(the|a|an)\s+/, "").replace(/^[^a-z0-9]+/, "");
export const letterOf = (title: string) => { const c = sortKey(title).charAt(0).toUpperCase(); return /[A-Z]/.test(c) ? c : "0–9"; };

export function searchResearch({ q, section, topic, letter }: ResearchQuery): ResearchEntry[] {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return RESEARCH_ENTRIES.filter(entry => {
    if (section && entry.type !== section) return false;
    if (topic && !entry.topics.includes(topic)) return false;
    if (letter && letterOf(entry.title) !== letter) return false;
    if (!words.length) return true;
    const text = `${entry.title} ${entry.authors ?? ""} ${entry.note ?? ""} ${entry.source ?? ""}`.toLowerCase();
    return words.every(word => text.includes(word));
  });
}

export const researchTopics = () => Array.from(new Set(RESEARCH_ENTRIES.flatMap(e => e.topics))).sort();
export const researchLetters = (entries: ResearchEntry[]) => Array.from(new Set(entries.map(e => letterOf(e.title)))).sort();

/** Material a training session can be built on: laws, studies, government guidance and data, never book summaries. */
const TRAINING_ORDER = ["Laws and policies", "Research studies", "Government guidance and reports", "Data and measures"];
export function trainingBasis(topic: string) {
  return TRAINING_ORDER.map(section => ({
    section,
    entries: RESEARCH_ENTRIES.filter(e => e.type === section && e.topics.includes(topic))
      // Sources the program already teaches from come first.
      .sort((a, b) => (b.cited?.length ?? 0) - (a.cited?.length ?? 0) || sortKey(a.title).localeCompare(sortKey(b.title)))
      .slice(0, 8),
  })).filter(group => group.entries.length);
}
