import Link from "next/link";
import { PageBand } from "@/components/page-band";
import { JOB_FAMILIES } from "@/lib/workforce/matrix";
import { SKILLS, scenariosFor } from "@/lib/simulator/scenarios";
import { currentUnit } from "@/lib/unit";
import "./simulator.css";

export const metadata = { title: "Culture Simulator" };
type Query = Record<string, string | string[] | undefined>;

/** The Culture Simulator catalog: scenarios for this application, filtered by skill. */
export default async function SimulatorPage({ searchParams }: { searchParams: Promise<Query> }) {
  const params = await searchParams;
  const unit = currentUnit();
  const skill = typeof params.skill === "string" && SKILLS.includes(params.skill) ? params.skill : "";
  const list = scenariosFor(unit.id).filter(s => !skill || s.skills.includes(skill));
  const family = (v: string) => v === "all-staff" ? "All staff" : JOB_FAMILIES.find(f => f.id === v)?.title ?? v;
  return <div className="shell">
    <nav className="crumbs" aria-label="Breadcrumb"><Link href="/learn">Learn</Link> › Culture Simulator</nav>
    <PageBand title="Culture Simulator" lead="Practice the moments where culture, communication and service meet." image="/images/water/01.webp">
      <p className="reading">Each scenario starts with a real moment from {unit.id === "dsd" ? "disability services" : "human services"} work. You decide what you think is happening, step into the scene and see how your choices play out, then use the community briefs to prepare better questions. Every scenario ends the same way: the skill is asking the person, not assuming.</p>
    </PageBand>
    <nav className="sim-filter" aria-label="Filter by skill"><Link className={skill ? "pill" : "pill intermediate"} href="/learn/simulator">All skills</Link>{SKILLS.map(k => <Link key={k} className={k === skill ? "pill intermediate" : "pill"} href={`/learn/simulator?skill=${encodeURIComponent(k)}`}>{k}</Link>)}</nav>
    <ul className="cards learning-cards">{list.map(s => <li className="card" key={s.id}>
      <p className="meta">{s.setting} · {family(s.simulation.version)} · about {s.minutes} minutes</p>
      <h2><Link href={`/learn/simulator/${s.id}`}>{s.simulation.title}</Link></h2>
      <p>{s.interpret.situation}</p>
      <p>{s.skills.map(k => <span key={k} className="pill">{k}</span>)}</p>
    </li>)}</ul>
    <p className="reading">Want the ideas behind the practice? Read <Link href="/r/intercultural-communication-conflict-and-belonging">Intercultural Communication, Conflict and Belonging</Link>, <Link href="/r/gc-using-community-briefs">Using Community Briefs Well</Link>, or explore the <Link href="/library?collection=minnesota-communities">community briefs</Link>.</p>
  </div>;
}
