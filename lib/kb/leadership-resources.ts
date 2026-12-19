import { leadershipCourseHref } from "../leadership/course-href.ts";
import { readFileSync } from "node:fs";
import type { ImportResource } from "../../scripts/kb/build-import.ts";

type Text = { title: string; text: string };
type DeepCourseText = {
  id: string; series: string; title: string; theme: string; roles: string[]; objective: string; outcomes: string[];
  evidence: { summary: string; findings: { claim: string; detail: string; source: string }[] };
  counterintuitive: { headline: string; text: string };
  depths: Record<"brief" | "working" | "full", { sections: Text[] }>;
  mistakes: { mistake: string; why: string; instead: string }[];
  jobAid: { title: string; use: string; steps: string[] };
  sources: { title: string; authors: string; year: number; url: string }[];
};

export { leadershipCourseHref } from "../leadership/course-href.ts";

/** Each research-based leadership course as one searchable record, so Ask can draw on it and link to it. */
export function leadershipResources(file = new URL("../leadership/deep/courses.json", import.meta.url)): ImportResource[] {
  const courses: DeepCourseText[] = JSON.parse(readFileSync(file, "utf8"));
  const sections = (list: Text[]) => list.map(s => `${s.title}\n\n${s.text}`);
  return courses.map(c => ({
    slug: c.id, legacy_id: `leadership:${c.id}`, legacy_href: leadershipCourseHref(c.id), kind: "course",
    title: c.title, summary: c.objective,
    body: [
      `${c.series} · ${c.theme}`, c.objective, "What you will be able to do", ...c.outcomes,
      "What the research shows", c.evidence.summary, ...c.evidence.findings.map(f => `${f.claim} ${f.detail} (${f.source})`),
      "What surprises many leaders", c.counterintuitive.headline, c.counterintuitive.text,
      ...sections(c.depths.full.sections),
      "Common mistakes", ...c.mistakes.map(m => `${m.mistake} ${m.why} Instead: ${m.instead}`),
      `Job aid: ${c.jobAid.title}`, c.jobAid.use, ...c.jobAid.steps,
      "Sources", ...c.sources.map(s => `${s.title}, ${s.authors}, ${s.year}`),
    ].join("\n\n"),
    collection_id: "leading-others", collection_title: "Leadership courses",
    parent_slug: null, position: 0, tier: "advanced", outcome_area_id: c.series === "People and teams" ? "team-culture" : "intercultural",
    audience: c.roles.length ? c.roles : ["All staff"], source_url: null, source_name: null, status: "published" as const,
    links: [],
  }));
}
