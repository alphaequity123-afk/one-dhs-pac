import choices from "./learn-collections.json";
import type { LearningCourse } from "./catalog";

export const {groups: learningGroups, practices} = choices;
export const practiceSlugs = practices.map(item => item.slug);
export const practiceFor = (slug: string) => practices.find(p => p.slug === slug);
const normalize = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export function matchingPractices(query = "") {
  const q = normalize(query);
  return !query ? practices : q ? practices.filter(p =>
    normalize([p.title,p.format,p.question,p.example,p.apply].join(" ")).includes(q)
    || (p.slug === "anti-racism-resource" && normalize("equity in ordinary work equity and ordinary work").includes(q))
  ) : [];
}

export function groupMatches(query: string) {
  const q = normalize(query);
  return q ? learningGroups.filter(g => normalize(g.title).includes(q)).flatMap(g => g.slugs) : [];
}

export type Result = LearningCourse & {members?: LearningCourse[]};

// Only group the unfiltered browse view. Exact searches and role, topic and
// level filters still show each relevant course directly, with its own level.
export function groupForBrowsing(records: LearningCourse[]) {
  const remaining = new Map(records.map(c => [c.slug,c]));
  const groups: Result[] = [];
  for (const group of learningGroups) {
    const members = group.slugs.flatMap(s => remaining.get(s) ?? []);
    if (members.length < 2) continue;
    for (const member of members) remaining.delete(member.slug);
    groups.push({slug:"group-"+group.slugs[0],title:group.title,summary:group.summary,
      written_for:false,tier:null,outcome_area_id:null,audience:[],members});
  }
  const rows: Result[] = [...remaining.values(), ...groups];
  rows.sort((a,b)=>a.title.localeCompare(b.title,"en") || a.slug.localeCompare(b.slug,"en"));
  return {rows, groups:groups.length};
}

