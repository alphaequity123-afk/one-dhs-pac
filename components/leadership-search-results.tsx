import Link from "next/link";
import { currentUnit } from "@/lib/unit";
import { leadershipPages, pageHref, readingTitle } from "@/lib/leadership/program";
import { dsdLeadershipReading } from "@/lib/dsd-practice/leadership-readings";
import { courses, courseHref, root } from "@/lib/leadership/collection";
import { absorbedBy, deepCourses } from "@/lib/leadership/deep";

const normalize = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/**
 * Leadership courses that match every word of a search. An earlier course now taught inside a newer one (for example
 * "Feedback across cultures", inside "Feedback that changes the next attempt") is listed under the newer course's
 * title, since that is the page its link opens, with the earlier name shown beneath it (usability re-measure,
 * 2026-12-21). Each course appears once; a course whose title holds the whole search comes first.
 */
export function leadershipCourseMatches(query: string): { id: string; title: string; includes: string[] }[] {
  const words = normalize(query).split(" ").filter(Boolean);
  if (!words.length) return [];
  const found = new Map<string, { id: string; title: string; includes: string[]; order: number }>();
  const add = (id: string, title: string, order: number, earlier?: string) => {
    const entry = found.get(id) ?? { id, title, includes: [], order };
    if (earlier && !entry.includes.includes(earlier)) entry.includes.push(earlier);
    entry.order = Math.min(entry.order, order);
    found.set(id, entry);
  };
  const phrase = normalize(query);
  const matches = (text: string) => words.every(word => normalize(text).includes(word));
  deepCourses.forEach((c, i) => { if (matches([c.title, c.theme, c.series].join(" "))) add(c.id, c.title, i); });
  courses.forEach((c, i) => {
    if (!matches([c.title, c.theme, c.series].join(" "))) return;
    const now = absorbedBy(c.id);
    if (now) add(now.id, now.title, deepCourses.length + i, c.title); else add(c.id, c.title, deepCourses.length + i);
  });
  const first = (c: { title: string; includes: string[] }) => [c.title, ...c.includes].some(title => normalize(title).includes(phrase)) ? 0 : 1;
  return [...found.values()].sort((a, b) => first(a) - first(b) || a.order - b.order).map(({ id, title, includes }) => ({ id, title, includes }));
}

/** A separate set of article matches keeps course filters, library counts and Ask sources accurate. */
export function LeadershipSearchResults({ query }: { query: string }) {
  const words = normalize(query).split(" ").filter(Boolean);
  if (!words.length) return null;
  const matches = leadershipPages.filter(page => {
    if (page.type !== "article") return false;
    const revised = dsdLeadershipReading(page.id);
    const keywords = normalize([page.title, readingTitle(page), revised?.opening, page.contentsTitle, page.competencyId, String(page.number)].filter(Boolean).join(" "));
    return words.every(word => keywords.includes(word));
  });
  const programMatch = words.every(word => "one dhs leadership development program self directed learning".includes(word));
  const courseMatches = leadershipCourseMatches(query);
  if (!matches.length && !programMatch && !courseMatches.length) return null;

  return <section className="leadership-discovery" aria-label={`${currentUnit().short} Leadership`}>
    <h2>{`${currentUnit().short} Leadership`}</h2>
    <p><Link href="/learn/leadership">Explore leadership development</Link> through articles, decisions and practice at your own pace.</p>
    {(programMatch || courseMatches.length > 0) && <p><Link href={root}>Browse the leadership courses</Link></p>}
    {courseMatches.length > 0 && <><h3>Matching self-directed courses</h3>
      <ul className="list">{courseMatches.slice(0,6).map(c=><li key={c.id}><Link href={courseHref(c.id)}>{c.title}</Link>{c.includes.length ? <p className="meta">Includes the earlier course {c.includes.map(t => `“${t}”`).join(" and ")}.</p> : null}</li>)}</ul>
      {courseMatches.length > 6 && <details><summary>Show {courseMatches.length - 6} more matching courses</summary><ul className="list">{courseMatches.slice(6).map(c=><li key={c.id}><Link href={courseHref(c.id)}>{c.title}</Link>{c.includes.length ? <p className="meta">Includes the earlier course {c.includes.map(t => `“${t}”`).join(" and ")}.</p> : null}</li>)}</ul></details>}
    </>}
    {matches.length > 0 && <><h3>Matching leadership articles</h3>
      <ul className="list">{matches.slice(0, 6).map(page => <li key={page.id}><Link href={pageHref(page.id)}>{readingTitle(page)}</Link></li>)}</ul>
      {matches.length > 6 && <details><summary>Show {matches.length - 6} more matching articles</summary>
        <ul className="list">{matches.slice(6).map(page => <li key={page.id}><Link href={pageHref(page.id)}>{readingTitle(page)}</Link></li>)}</ul>
      </details>}
    </>}
  </section>;
}
