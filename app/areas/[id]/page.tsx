import { ProgramLinks } from "@/components/program-pathways";
import Link from "next/link";
import { resourceCount } from "@/lib/kb/list-labels";
import { currentUnit } from "@/lib/unit";
import { redirect } from "next/navigation";
import { notFound, permanentRedirect } from "next/navigation";
import { legacyDomainDestination } from "@/lib/workforce/legacy-domains";
import { cookies } from "next/headers";
import { databaseConfigured } from "@/lib/db";
import { Unavailable } from "@/components/unavailable";
import { AREAS } from "@/lib/workforce/areas";
import { FAMILY_COOKIE, parseFamily } from "@/lib/workforce/family";
import { areaCollections, areaResources } from "@/lib/workforce/resources";
import { AREA_DOORS } from "@/lib/workforce/area-doors";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return { title: AREAS.find(area => area.id === id)?.title ?? "Area unavailable" };
}

/** One administration, office or division: what concerns its work, with links up and down the organization. */
export default async function AreaPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  if (id === "dsd" && currentUnit().id === "dsd") redirect("/start");
  const area = AREAS.find(a => a.id === id);
  if (!area) {
    const destination = legacyDomainDestination(id, await searchParams ?? {});
    if (destination) permanentRedirect(destination);
    notFound();
  }
  if (!databaseConfigured()) return <Unavailable what="This area" />;
  const family = parseFamily((await cookies()).get(FAMILY_COOKIE)?.value);
  const door = AREA_DOORS[area.id];
  const [resources, collections] = await Promise.all([areaResources(area.id, family), areaCollections(area.id, door?.collections.map(([c]) => c) ?? [])]);
  const line = (id: string) => door?.collections.find(([c]) => c === id)?.[1];
  const ordered = door ? door.collections.map(([c]) => collections.find(x => x.id === c)).filter((x): x is NonNullable<typeof x> => Boolean(x)) : collections;
  const parent = AREAS.find(a => a.id === area.parent);
  const children = AREAS.filter(a => a.parent === area.id);
  return <div className="shell">
    <p className="crumbs"><Link href="/areas">Across DHS</Link>{parent ? <> › <Link href={`/areas/${parent.id}`}>{parent.title}</Link></> : null}</p>
    <h1>{area.title}</h1>
    <p className="reading">{area.about}</p>
    <p className="reading"><a href={`/work#decision-${area.id}`}>Apply a community brief to a decision in {area.title}</a></p>
    {area.id === "dsd" ? <section><h2>HBCS Work Group</h2><p>A shared space for the Home and Community-Based Services (HCBS) Services and Standards unit, with each part of the unit&apos;s work leading straight to the tools, rules and learning that help.</p><p><Link href="/areas/dsd/hbcs-work-group">Open the HBCS Work Group</Link></p></section> : null}
    {area.id === "dsd" ? <section><h2>One DSD Workplace</h2><p>Explore the division’s workplace learning, employee experience, reflection and practical tools within One DHS.</p><p><Link href="/one-dsd/workplace">Explore One DSD Workplace</Link></p></section> : null}
    <ProgramLinks area={area.id}/>
    {children.length ? <p className="meta">Includes {children.map((c, i) => <span key={c.id}>{i ? ", " : ""}<Link href={`/areas/${c.id}`}>{c.title}</Link></span>)}</p> : null}
    {ordered.length ? <><h2>Collections</h2>
      <ul className="cards">{ordered.map(c => <li className="card" key={c.id}>
        <h3><Link href={`/library?collection=${c.id}`}>{c.title}</Link></h3>{line(c.id) ?? resourceCount(c.count) ? <p>{line(c.id) ?? resourceCount(c.count)}</p> : null}
      </li>)}</ul></> : null}
    {door?.tools.length ? <><h2>Tools</h2>
      <ul className="cards">{door.tools.map(([label, href, text]) => <li className="card" key={href}>
        <h3><a href={href}>{label}</a></h3><p>{text}</p>
      </li>)}</ul></> : null}
    <h2>Resources for this area</h2>
    {resources.length ? <ul className="list">{resources.map(r => <li key={r.slug}>
      <Link href={`/r/${r.slug}`}><strong>{r.title}</strong></Link>
      {r.origin_unit === "dsd" ? <div className="meta">From the Disability Services Division</div> : null}
      {r.summary ? <p>{r.summary}</p> : null}
    </li>)}</ul> : <p className="reading">Resources specific to this area have not been added yet. You can find learning and guidance connected to your responsibilities in <Link href="/work">Your work</Link>.</p>}
    <p className="reading">For learning and resources from across the agency, explore <Link href="/work">Your work</Link> and <Link href="/learn">Learn</Link>.</p>
  </div>;
}
