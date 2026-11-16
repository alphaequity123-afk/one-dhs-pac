import Link from "next/link";
import { cookies } from "next/headers";
import { databaseConfigured } from "@/lib/db";
import { Unavailable } from "@/components/unavailable";
import { AreaPicker, FamilyPicker } from "@/components/family-picker";
import { AREAS, AREA_COOKIE, parseArea } from "@/lib/workforce/areas";
import { COMPETENCIES, JOB_FAMILIES } from "@/lib/workforce/matrix";
import { FAMILY_COOKIE, parseFamily } from "@/lib/workforce/family";
import { crossFamilyResources, familyResources } from "@/lib/workforce/resources";

export const metadata = { title: "Your work" };
export const dynamic = "force-dynamic";

/** Resources for a job family, by competency, the ones deepest for that family first. Nothing is hidden. */
export default async function WorkPage({ searchParams }: { searchParams: Promise<{ family?: string }> }) {
  if (!databaseConfigured()) return <Unavailable what="Your work" />;
  const [{ family: asked }, jar] = await Promise.all([searchParams, cookies()]);
  const family = parseFamily(asked) ?? parseFamily(jar.get(FAMILY_COOKIE)?.value);
  const info = JOB_FAMILIES.find(f => f.id === family);
  const area = parseArea(jar.get(AREA_COOKIE)?.value);
  const areaInfo = AREAS.find(a => a.id === area);
  const [resources, across] = family ? await Promise.all([familyResources(family), crossFamilyResources(family)]) : [[], []];
  const byCompetency = COMPETENCIES.map(c => ({ ...c, items: resources.filter(r => r.competency_id === c.id) })).filter(c => c.items.length)
    // A competency with deep resources for this family comes first.
    .sort((a, b) => Number(b.items.some(i => i.depth === "deep")) - Number(a.items.some(i => i.depth === "deep")));

  return <div className="shell">
    <h1>Your work</h1>
    <FamilyPicker families={JOB_FAMILIES.map(f => ({ id: f.id, title: f.title }))} current={family} cookie={FAMILY_COOKIE} />
    <AreaPicker areas={AREAS.map(a => ({ id: a.id, title: a.title }))} current={area} cookie={AREA_COOKIE} />
    {areaInfo ? <p className="meta">Material specific to your area: <a href={`/areas/${areaInfo.id}`}>{areaInfo.title}</a></p> : null}
    {!info ? <p className="reading">Choose your job family to see what fits your work first.</p> : <>
      <p className="meta">{info.typical_roles}</p>
      {byCompetency.map(c => <section key={c.id} aria-labelledby={`c-${c.id}`}>
        <h2 id={`c-${c.id}`}>{c.title}</h2>
        <p className="meta">{c.definition}</p>
        <ul className="list">{c.items.map(r => <li key={r.slug}>
          <Link href={`/r/${r.slug}`}><strong>{r.title}</strong></Link>
          {r.origin_unit === "dsd" ? <div className="meta">From the Disability Services Division</div> : null}
          {r.summary ? <p>{r.summary}</p> : null}
        </li>)}</ul>
      </section>)}
      {across.length ? <section aria-labelledby="across">
        <h2 id="across">From other job families</h2>
        <ul className="list">{across.map(r => <li key={`${r.family}:${r.slug}`}>
          <Link href={`/r/${r.slug}`}><strong>{r.title}</strong></Link>
          <div className="meta">{[JOB_FAMILIES.find(f => f.id === r.family)?.title, r.origin_unit === "dsd" ? "From the Disability Services Division" : ""].filter(Boolean).join(" · ")}</div>
        </li>)}</ul>
      </section> : null}
    </>}
  </div>;
}
