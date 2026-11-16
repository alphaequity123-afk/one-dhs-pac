import Link from "next/link";
import { databaseConfigured, sql } from "@/lib/db";
import { Unavailable } from "@/components/unavailable";

export const metadata = { title: "Disability Services Division" };
export const dynamic = "force-dynamic";

/** The Division's own collections, in the order colleagues reach for them. */
const COLLECTIONS: Array<[string, string]> = [
  ["disability-services-policies", "Policies that shape disability services."],
  ["equity-data", "Who uses which services, by group and year."],
  ["equity-director-toolkit", "Templates and guides for equity work."],
  ["community-outreach", "Counties, providers and where to reach people."],
  ["program-foundation", "The program's purpose, model and plan."],
  ["curricula-water-we-swim-in-self-directed", "The Water We Swim In and self-directed courses."],
];
/** Division tools that still run on the Division's own site until they are moved here. */
const DSD_SITE = "https://one-people-access-culture.up.railway.app";
const TOOLS: Array<[string, string, string]> = [
  ["Analyze a document", "/equity-review/analyze", "Check a draft against equity questions."],
  ["Equity Analysis Toolkit", "/learn/equity-toolkit", "Work through an analysis step by step."],
  ["Practice planners", "/practice", "Plan a meeting, engagement or notice."],
  ["My Work", "/my-work", "Your plans, reflections and saved resources."],
];

export default async function DsdPage() {
  if (!databaseConfigured()) return <Unavailable what="This area" />;
  const counts = await sql()<Array<{ id: string; title: string; count: number }>>`
    select c.id, c.title, count(r.id)::int as count from collections c join resources r on r.collection_id = c.id and r.status = 'published' and r.parent_id is null
    where c.id = any(${COLLECTIONS.map(([id]) => id)}) group by c.id, c.title`;
  const byId = new Map(counts.map(row => [row.id, row]));
  return <div className="shell">
    <p className="crumbs"><Link href="/">Home</Link> › Disability Services Division</p>
    <h1>Disability Services Division</h1>
    <p className="reading lede-text">Policies, data and tools for the Division&rsquo;s work.</p>
    <h2>Collections</h2>
    <ul className="cards">{COLLECTIONS.filter(([id]) => byId.has(id)).map(([id, line]) => <li className="card" key={id}>
      <h3><Link href={`/library?collection=${id}`}>{byId.get(id)!.title}</Link></h3><p>{line}</p>
    </li>)}</ul>
    <h2>Tools</h2>
    <ul className="cards">{TOOLS.map(([label, path, line]) => <li className="card" key={path}>
      <h3><a href={`${DSD_SITE}${path}`}>{label}</a></h3><p>{line}</p>
    </li>)}</ul>
  </div>;
}
