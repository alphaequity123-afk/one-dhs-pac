/**
 * "A walk through the program": the front page of One DSD in twelve stops, the second of the four parts that
 * introduce the program (components/introduction-path.tsx). It is shown in the Rise view the catalog courses
 * use, from its own file, and it is not a catalog record: it has no page under /r/, and nothing about it is loaded
 * into the database. One DSD only, like the tour at /walkthrough, because it walks One DSD's front page.
 */
import data from "@/data/program-walkthrough-course.json";
import { isApplicationPage } from "@/lib/kb/application-pages";
import { blockStrings } from "@/lib/rise/text";
import type { RiseNavCourse } from "@/lib/rise/page";
import type { RiseBlock } from "@/lib/rise/types";

export type WalkthroughStop = { id: string; title: string; summary: string; minutes: number; blocks: RiseBlock[] };

export const WALKTHROUGH_PATH = "/program-introduction/walkthrough";
export const walkthrough = data as unknown as {
  id: string; title: string; eyebrow: string; summary: string; description: string[]; outcomes: string[];
  sections: { title: string; lessons: WalkthroughStop[] }[];
};
export const walkthroughStops: WalkthroughStop[] = walkthrough.sections.flatMap(section => section.lessons);
export const walkthroughStop = (id: string) => walkthroughStops.find(stop => stop.id === id);

/** The lesson list the Rise view draws: every stop is followed, and each has its own page under the introduction. */
export const walkthroughNav: RiseNavCourse = {
  slug: walkthrough.id, title: walkthrough.title, href: WALKTHROUGH_PATH,
  lessons: walkthroughStops.map(stop => ({ id: stop.id, title: stop.title, href: `${WALKTHROUGH_PATH}/${stop.id}`, minutes: stop.minutes, tracked: true, summary: stop.summary })),
};

/** Every link written into a stop. */
export function walkthroughHrefs(blocks: RiseBlock[]): string[] {
  return [...new Set(blocks.flatMap(block => blockStrings(block)).flatMap(text => [...text.matchAll(/href="([^"]+)"/g)].map(match => match[1])))];
}

/** The links a stop may follow: pages of this application, and published records by their page address. */
export function walkthroughLinks(blocks: RiseBlock[]): Record<string, string> {
  return Object.fromEntries(walkthroughHrefs(blocks).filter(href => isApplicationPage(href) || /^\/r\/[a-z0-9-]+$/.test(href)).map(href => [href, href]));
}
