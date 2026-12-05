import Link from "next/link";
import { currentUnit } from "@/lib/unit";
import { leadershipPages, pageHref, readingTitle } from "@/lib/leadership/program";
import { dsdLeadershipReading } from "@/lib/dsd-practice/leadership-readings";
import { courses, courseHref, root } from "@/lib/leadership/collection";

const normalize = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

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
  const courseMatches = courses.filter(c => {
    const terms = normalize([c.title,c.theme,c.series].join(" "));
    return words.every(word => terms.includes(word));
  });
  if (!matches.length && !programMatch && !courseMatches.length) return null;

  return <section className="leadership-discovery" aria-label={`${currentUnit().short} Leadership`}>
    <h2>{`${currentUnit().short} Leadership`}</h2>
    <p><Link href="/learn/leadership">Explore leadership development</Link> through articles, decisions and practice at your own pace.</p>
    {(programMatch || courseMatches.length > 0) && <p><Link href={root}>Browse the leadership courses</Link></p>}
    {courseMatches.length > 0 && <><h3>Matching self-directed courses</h3>
      <ul className="list">{courseMatches.slice(0,6).map(c=><li key={c.id}><Link href={courseHref(c.id)}>{c.title}</Link></li>)}</ul>
      {courseMatches.length > 6 && <details><summary>Show {courseMatches.length - 6} more matching courses</summary><ul className="list">{courseMatches.slice(6).map(c=><li key={c.id}><Link href={courseHref(c.id)}>{c.title}</Link></li>)}</ul></details>}
    </>}
    {matches.length > 0 && <><h3>Matching leadership articles</h3>
      <ul className="list">{matches.slice(0, 6).map(page => <li key={page.id}><Link href={pageHref(page.id)}>{readingTitle(page)}</Link></li>)}</ul>
      {matches.length > 6 && <details><summary>Show {matches.length - 6} more matching articles</summary>
        <ul className="list">{matches.slice(6).map(page => <li key={page.id}><Link href={pageHref(page.id)}>{readingTitle(page)}</Link></li>)}</ul>
      </details>}
    </>}
  </section>;
}
