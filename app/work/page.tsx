import { HubConsultativeStrip } from "@/components/hub-consultative-strip";
import { PageBand } from "@/components/page-band";
import Link from "next/link";
import { cookies } from "next/headers";
import { databaseConfigured } from "@/lib/db";
import { Unavailable } from "@/components/unavailable";
import { AreaPicker, FamilyPicker } from "@/components/family-picker";
import { AREAS, AREA_COOKIE, parseArea } from "@/lib/workforce/areas";
import { COMPETENCIES, JOB_FAMILIES, MATRIX } from "@/lib/workforce/matrix";
import { LearningPathways } from "@/components/learning-pathways";
import { FAMILY_COOKIE, parseFamily } from "@/lib/workforce/family";
import { crossFamilyResources, familyResources } from "@/lib/workforce/resources";
import { currentUnit } from "@/lib/unit";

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
    .sort((a, b) => {
      const rank = { deep: 0, practice: 1, awareness: 2 };
      return family ? rank[MATRIX[family][a.id]] - rank[MATRIX[family][b.id]] : 0;
    });

  return <div className="shell">
    <PageBand title={"Your work"} lead="Find learning connected to the role you hold." image="/images/leadership-development/leadership-working-session.png"><p className="reading">Find learning pathways and resources connected to your responsibilities. Choose a job family to see relevant material first, or explore another role when it offers a useful perspective.</p></PageBand>
    <p><Link href="/learn/leadership">{`${currentUnit().short} Leadership`}</Link> is open to anyone who influences a decision, leads a team or is considering a leadership role.</p>
    <p className="meta">Your selected job family helps order resources and gives Ask general work context. It does not define your duties or authority. Choose All staff to remove that context.</p>
    <FamilyPicker families={JOB_FAMILIES.map(f => ({ id: f.id, title: f.title }))} current={family} cookie={FAMILY_COOKIE} />
    <AreaPicker areas={AREAS.map(a => ({ id: a.id, title: a.title }))} current={area} cookie={AREA_COOKIE} />
    {areaInfo ? <p className="meta">Resources for your area: <a href={`/areas/${areaInfo.id}`}>{areaInfo.title}</a></p> : null}
    {!info ? <><p className="reading">Choose your job family to see what fits your work first.</p><p><Link href="/learn#roles">Find a family by job title or work</Link></p></> : <>
      <p className="meta">{info.typical_roles}</p>
      <LearningPathways family={family} />
      <p><Link href={`/learn?family=${family}&browse=all`}>Browse courses for this work</Link></p>
      <details className="learning-library"><summary>Browse resources by competency</summary>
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
      </details>
    </>}
      <HubConsultativeStrip
      eyebrow="From role context to daily action"
      title="Turn your role responsibilities into a steady next step"
      guidance="Knowing what applies to your job family is the starting point. When a real meeting, notice, or policy question is in front of you, step into a guided track or build a working draft you can use today."
      actions={[
        { label: "Open Four-Level Practice Tracks", href: "/practice-tracks", note: "Start at Grounding, Real Encounters, Operational Practice, or Culture Stewardship at your own pace." },
        { label: "Build a Work Packet (8 drafts)", href: "/work-packets", note: "Create a downloadable Word or text draft—including the Intercultural Encounter Prep Sheet." },
        { label: "Prepare a Human Consultation Handoff", href: "/practice-tracks#handoff", note: "Package your de-identified 80% prep before bringing a high-stakes question to an equity professional." },
      ]}
      guardrailNote="Participation is voluntary, private to your browser, and non-credit. Keep client names and private case identifiers out of working drafts."
    />
</div>;
}
