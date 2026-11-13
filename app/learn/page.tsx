import Link from "next/link";
import { databaseConfigured } from "@/lib/db";
import { browse, catalogCounts, outcomeAreas } from "@/lib/kb/resources";
import { TIERS, tierLabel } from "@/lib/labels";
import { Unavailable } from "@/components/unavailable";

export const metadata = { title: "Learn" };
export const dynamic = "force-dynamic";

export default async function LearnPage({ searchParams }: { searchParams: Promise<{ tier?: string; outcome?: string }> }) {
  if (!databaseConfigured()) return <Unavailable what="Learn" />;
  const { tier, outcome } = await searchParams;
  const validTier = TIERS.find(t => t.id === tier)?.id;
  const [areas, counts] = await Promise.all([outcomeAreas(), catalogCounts()]);
  const count = (area: string, t: string) => counts.find(c => c.outcome_area_id === area && c.tier === t)?.count ?? 0;
  const selectedArea = areas.find(a => a.id === outcome);
  const courses = validTier || selectedArea ? await browse({ tier: validTier, outcome: selectedArea?.id, collection: "courses", limit: 300 }) : [];

  return <div className="shell">
    <p className="crumbs"><Link href="/learn">Learn</Link>{selectedArea ? ` › ${selectedArea.title}` : ""}{validTier ? ` › ${tierLabel(validTier)}` : ""}</p>
    <h1>Learn</h1>
    <p className="reading">Courses are organized by what they help you do and by level. Foundational builds shared understanding, Intermediate is about applying it in your work, and Advanced is deeper practice and leading change. Levels are guidance, not gates.</p>
    <table className="grid-table">
      <caption className="skip">Courses by outcome area and level</caption>
      <thead><tr><th scope="col">Outcome area</th>{TIERS.map(t => <th scope="col" key={t.id}>{t.label}</th>)}</tr></thead>
      <tbody>{areas.filter(a => TIERS.some(t => count(a.id, t.id))).map(area => <tr key={area.id}>
        <th scope="row"><Link href={`/learn?outcome=${area.id}`}>{area.title}</Link><div className="meta">{area.description}</div></th>
        {TIERS.map(t => <td className="num" key={t.id}>{count(area.id, t.id) ? <Link href={`/learn?outcome=${area.id}&tier=${t.id}`} aria-label={`${count(area.id, t.id)} ${t.label} courses in ${area.title}`}>{count(area.id, t.id)}</Link> : <span className="meta">0</span>}</td>)}
      </tr>)}</tbody>
    </table>
    {courses.length ? <>
      <h2>{[selectedArea?.title, validTier ? tierLabel(validTier) : ""].filter(Boolean).join(" · ")} ({courses.length})</h2>
      <ul className="list">{courses.map(course => <li key={course.id}>
        <Link href={`/r/${course.slug}`}><strong>{course.title}</strong></Link>
        <div><span className={`pill ${course.tier}`}>{tierLabel(course.tier)}</span>{course.audience.map(a => <span className="pill" key={a}>{a}</span>)}</div>
        <p>{course.summary.slice(0, 260)}</p>
      </li>)}</ul>
    </> : null}
  </div>;
}
