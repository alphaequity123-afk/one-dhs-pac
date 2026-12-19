import { thumbnail } from "@/lib/learning/thumbnail";
import { PageBand } from "@/components/page-band";
import Link from "next/link";
import { byUnit, currentUnit } from "@/lib/unit";
import "./work.css";
import { cookies } from "next/headers";
import { databaseConfigured } from "@/lib/db";
import { Unavailable } from "@/components/unavailable";
import { AreaPicker, FamilyPicker } from "@/components/family-picker";
import { AREAS, AREA_COOKIE, parseArea } from "@/lib/workforce/areas";
import { COMPETENCIES, JOB_FAMILIES, MATRIX } from "@/lib/workforce/matrix";
import { LearningPathways } from "@/components/learning-pathways";
import { FAMILY_COOKIE, parseFamily } from "@/lib/workforce/family";
import { crossFamilyResources, familyResources } from "@/lib/workforce/resources";

export const metadata = { title: "Your work" };
export const dynamic = "force-dynamic";

/** Resources for a job family, by competency, the ones deepest for that family first. Nothing is hidden. */
export default async function WorkPage({ searchParams }: { searchParams: Promise<{ family?: string | string[] }> }) {
  if (!databaseConfigured()) return <Unavailable what="Your work" />;
  const [{ family: asked }, jar] = await Promise.all([searchParams, cookies()]);
  const family = typeof asked === "string" ? parseFamily(asked) : parseFamily(jar.get(FAMILY_COOKIE)?.value);
  const info = JOB_FAMILIES.find(f => f.id === family);
  const area = parseArea(jar.get(AREA_COOKIE)?.value);
  const equityFocus = currentUnit().id === "dsd";
  const areaInfo = AREAS.find(a => a.id === area);
  const [resources, across] = family ? await Promise.all([familyResources(family), crossFamilyResources(family)]) : [[], []];
  const byCompetency = COMPETENCIES.map(c => ({ ...c, items: resources.filter(r => r.competency_id === c.id) })).filter(c => c.items.length)
    // A competency with deep resources for this family comes first.
    .sort((a, b) => {
      const rank = { deep: 0, practice: 1, awareness: 2 };
      return family ? rank[MATRIX[family][a.id]] - rank[MATRIX[family][b.id]] : 0;
    });

  return <div className="shell work-page">
    <PageBand title={"Your work"} lead="Find learning connected to the role you hold." image="/images/leadership-development/leadership-working-session.png"><p className="reading">{byUnit({ dhs: "Find learning pathways and resources connected to your responsibilities. Choose a job family to see relevant material first, or explore another role when it offers a useful perspective.", dsd: "People experience DSD through many decisions: the guidance a partner receives, the form someone completes, the services a contract supports and the way a colleague is welcomed. Find learning that helps you see those connections and contribute from the role you hold." })}</p></PageBand>
    {currentUnit().id==="dsd"&&<p className="learning-context"><a href="/pathways/practice">Practice with feedback</a> · <a href="/pathways/act">Draft something for work</a> · <a href="/pathways/leadership">Guide a team decision</a></p>}
    <p><Link href="/onboarding">New employee onboarding and orientation</Link> — Start with equity and orient to this application (for new staff, supervisors, and teams).</p>
    <p><Link href="/understanding-into-action">Understanding into Action</Link> — Apply cultural understanding to decisions and interactions in your work.</p>
    <p><Link href="/culture-navigator">Culture Navigator and Simulator</Link> — Prepare for a situation, practice an approach, and find a next step.</p>
    <section className="work-selection" aria-labelledby="work-selection-title">
      <h2 id="work-selection-title">Explore from your role</h2>
      <p className="meta">Choose a role to see related learning. You can explore other responsibilities at any time.</p>
      <div className="work-selection-grid">
        <FamilyPicker families={JOB_FAMILIES.map(f => ({ id: f.id, title: f.title }))} current={family} explicit={typeof asked === "string"} />
        {!equityFocus ? <AreaPicker areas={AREAS.map(a => ({ id: a.id, title: a.title }))} current={area} cookie={AREA_COOKIE} /> : null}
      </div>
      <p><Link href="/learn?view=role#roles">Find a role by job title or responsibility</Link></p>
      {areaInfo && !equityFocus ? <p>Resources for your area: <Link href={`/areas/${areaInfo.id}`}>{areaInfo.title}</Link></p> : null}
    </section>
    {!info ? <section aria-labelledby="work-start-title">
      <h2 id="work-start-title">Starting points for all staff</h2>
      <p>You can explore any of these without selecting a role.</p>
      <ul className="cards work-starts">
        <li className="card"><h3><Link href="/one-dsd/workplace">One DSD Workplace</Link></h3><p>Explore workplace culture, employee voice, connection and growth.</p></li>
        <li className="card"><h3><Link href="/learn?view=task">Explore a learning pathway</Link></h3><p>Find a learning pathway for a decision or responsibility.</p></li>
        <li className="card"><h3><Link href="/library">Find guidance and resources</Link></h3><p>Search the Library or explore its collections.</p></li>
        <li className="card"><h3><Link href="/start">Begin with equity</Link></h3><p>Consider what dignity, access and belonging look like when someone encounters a barrier.</p></li>
      </ul>
    </section> : <>
      <section className="work-context" aria-labelledby="work-context-title">
        <h2 id="work-context-title">Resources for {info.title.toLowerCase()}</h2>
        <p className="meta">{info.typical_roles}</p>
        {["policy-program", "licensing-integrity", "data-research", "finance-contracts", "managers", "supervisors"].includes(info.id) ? <p>For waiver, rate and program changes, start with the <Link href="/one-dsd/workplace/project-practice/policy-tools">HCBS policy and program tools</Link> or the <Link href="/practice/analysis-toolkit">analysis toolkit</Link>.</p> : null}
        <a href="#job-family">Change role or choose All staff</a>
      </section>
      <LearningPathways family={family} />
      <p><Link href={`/learn?family=${family}&browse=all`}>Browse courses for this role</Link></p>
      <section className="work-competencies" aria-labelledby="work-resources-title">
      <h2 id="work-resources-title">Guidance and resources by competency</h2>
      <p>Open a subject to explore selected resources relevant to this role.</p>
      {byCompetency.map(c => <details className="work-competency" key={c.id} id={`c-${c.id}`}>
        <summary>{c.title}<span className="meta">{c.items.length} resources</span></summary>
        <p className="meta">{c.definition}</p>
        <ul className="list study-resources">{c.items.map(r => <li key={r.slug}><img className="study-photo" loading="lazy" decoding="async" width="160" height="110" alt="" src={thumbnail(r.slug, r.title)} />
          <Link data-hint={r.summary || undefined} href={`/r/${r.slug}`}><strong>{r.title}</strong></Link>
          {r.origin_unit === "dsd" ? <div className="meta">From the Disability Services Division</div> : null}
          {r.summary ? <p>{r.summary}</p> : null}
        </li>)}</ul>
      </details>)}
      </section>
      {across.length ? <section className="work-across" aria-labelledby="across">
        <h2 id="across">Perspectives from other roles</h2>
        <ul className="list study-resources">{across.map(r => <li key={`${r.family}:${r.slug}`}><img className="study-photo" loading="lazy" decoding="async" width="160" height="110" alt="" src={thumbnail(r.slug, r.title)} />
          <Link href={`/r/${r.slug}`}><strong>{r.title}</strong></Link>
          <div className="meta">{[JOB_FAMILIES.find(f => f.id === r.family)?.title, r.origin_unit === "dsd" ? "From the Disability Services Division" : ""].filter(Boolean).join(" · ")}</div>
        </li>)}</ul>
      </section> : null}
    </>}
    <section className="work-leadership" aria-labelledby="work-leadership-title">
      <h2 id="work-leadership-title">{`${currentUnit().short} Leadership`}</h2>
      <p>{byUnit({ dhs: "Leadership development is open to anyone who influences a decision, leads a team or is considering a leadership role.", dsd: "Leadership can begin with listening carefully, following through on a concern or helping a team see a barrier it has overlooked. Explore those responsibilities wherever you sit in the division." })}</p>
      <Link href="/learn/leadership">Explore leadership development for any role</Link>
    </section>
  </div>;
}
