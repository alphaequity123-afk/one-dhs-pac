import guide from "@/data/legacy/reading-pathways.json";
import { READINGS_COLLECTION } from "./legacy-addresses";
import { suppliedByOriginal } from "./dsd-zone";

export type GuideReading = { id: string; title: string; authors: string; slug: string };
export type GuideSection = { number: number; name: string; readings: GuideReading[] };
export type ReadingPathway = { section: number; title: string; question: string; tryIt: string; check: string; course: { title: string; slug: string }; tool: { title: string; href: string } };

/** "Books and ideas for your work": the readings are a Library collection now. */
export const READINGS_HREF = `/library?collection=${READINGS_COLLECTION}`;

/** The reading guide's sections, with their readings, and its nine questions (data/legacy/reading-pathways.json). */
export function readingGuide(): { sections: GuideSection[]; pathways: ReadingPathway[] } {
  return { sections: guide.sections, pathways: guide.pathways };
}

/** A reading of the collection by its original id (reading-001 to reading-304). */
export function guideReading(id: string): GuideReading | undefined {
  return guide.sections.flatMap(section => section.readings).find(reading => reading.id === id);
}

/** Addresses the original application still answers are opened as plain links, not by the in-app router. */
export const opensOriginal = (href: string) => {
  const path = href.split(/[?#]/)[0];
  return suppliedByOriginal(path) || /^\/practice\/(?:clas|requirements)(?:\/|$)/.test(path);
};
