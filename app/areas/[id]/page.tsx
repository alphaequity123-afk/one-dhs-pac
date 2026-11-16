import Link from "next/link";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { databaseConfigured } from "@/lib/db";
import { Unavailable } from "@/components/unavailable";
import { AREAS } from "@/lib/workforce/areas";
import { FAMILY_COOKIE, parseFamily } from "@/lib/workforce/family";
import { areaResources } from "@/lib/workforce/resources";

export const dynamic = "force-dynamic";

/** One administration, office or division: what concerns its work, with links up and down the organization. */
export default async function AreaPage({ params }: { params: Promise<{ id: string }> }) {
  if (!databaseConfigured()) return <Unavailable what="This area" />;
  const { id } = await params;
  const area = AREAS.find(a => a.id === id);
  if (!area) notFound();
  const family = parseFamily((await cookies()).get(FAMILY_COOKIE)?.value);
  const resources = await areaResources(area.id, family);
  const parent = AREAS.find(a => a.id === area.parent);
  const children = AREAS.filter(a => a.parent === area.id);
  return <div className="shell">
    <p className="crumbs"><Link href="/areas">Across DHS</Link>{parent ? <> › <Link href={`/areas/${parent.id}`}>{parent.title}</Link></> : null}</p>
    <h1>{area.title}</h1>
    <p className="reading">{area.about}</p>
    {children.length ? <p className="meta">Includes {children.map((c, i) => <span key={c.id}>{i ? ", " : ""}<Link href={`/areas/${c.id}`}>{c.title}</Link></span>)}</p> : null}
    <h2>Specific to this area</h2>
    {resources.length ? <ul className="list">{resources.map(r => <li key={r.slug}>
      <Link href={`/r/${r.slug}`}><strong>{r.title}</strong></Link>
      {r.origin_unit === "dsd" ? <div className="meta">From the Disability Services Division</div> : null}
      {r.summary ? <p>{r.summary}</p> : null}
    </li>)}</ul> : <p className="reading">Nothing here is specific to this area yet. Everything across DHS applies: see <Link href="/work">Your work</Link>.</p>}
    <p className="reading">For what applies across DHS, see <Link href="/work">Your work</Link> and <Link href="/learn">Learn</Link>.</p>
  </div>;
}
