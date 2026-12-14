import "./learn.css";
import Link from "next/link";
import { StaffScenarioLinks } from "@/components/staff-scenario-links";
import { currentUnit } from "@/lib/unit";
import { LEARNING_PATHS } from "@/lib/learning/paths";
import { JOB_FAMILIES } from "@/lib/workforce/matrix";
import { DhsLearn, type Query } from "./dhs-learn";
import { DsdLearn } from "./dsd-learn";

/** Each application keeps its approved Learn landing (One DSD: 2026-11-22). The catalog behind both is shared. */
export async function generateMetadata({ searchParams }: { searchParams: Promise<Query> }) {
  const params = await searchParams;
  const task = LEARNING_PATHS.find(p => p.id === params.task);
  const family = JOB_FAMILIES.find(f => f.id === params.family);
  return { title: task ? `${task.title} — Learn` : family ? `${family.title} — Learn` : "Learn" };
}
export const dynamic = "force-dynamic";

export default async function LearnPage({ searchParams }: { searchParams: Promise<Query> }) {
  const params = await searchParams;
  if (Object.keys(params).length) return currentUnit().id === "dsd" ? DsdLearn({ searchParams }) : DhsLearn({ searchParams });
  const dsd = currentUnit().id === "dsd";
  if (dsd) return <div className="shell combined-learn">
    <h1>Learning that supports choice and belonging</h1>
    <StaffScenarioLinks />
    <section className="learn-practice-row">
      <h2><Link href="/learn/adsa-goals">The six ADSA equity goals in practice</Link></h2>
      <p>Choose a video or open the <a href="/learn/adsa-goals#resources">companion resources</a> to work through a decision with your team.</p>
    </section>
    <section className="learn-practice-row"><h2>I lead or support a team</h2>
      <p>Explore leadership styles, prepare a team discussion or work through a concern raised by staff.</p>
      <Link href="/learn/leadership">Leadership development</Link>
    </section>
    <details id="find-courses" className="decision-secondary"><summary>Browse all learning</summary>
      <ul><li><Link href="/learn?view=role">Find learning by job title or responsibility</Link></li>
      <li><Link href="/learn?view=task">Explore task pathways</Link></li>
      <li><Link href="/learn?browse=all">Browse every course</Link></li></ul>
    </details>
  </div>;
  return <div className="shell decision-detail"><h1>{dsd ? "Learning that supports choice and belonging" : "Learning for the work you do"}</h1>
    <p>Choose a responsibility to see the learning, practice and source material that go with it.</p>
    <nav aria-label="Ways to find learning">{dsd ? <Link href="/learn?view=task">Explore task pathways</Link> : <><a href="#tasks">By task</a> · <a href="#roles">By role</a></>}</nav>
    <div className="decision-choices" id={dsd ? "find-courses" : "tasks"}><ul>{LEARNING_PATHS.map(path => <li key={path.id}><Link href={"/learn?task=" + path.id}><strong>{path.title}</strong><span>{path.practice.title}</span></Link></li>)}</ul></div>
    <div className="learn-practice-row"><p id={dsd ? undefined : "roles"}><Link href={dsd ? "/learn?view=role" : "/learn?view=role#roles"}>Find learning by job title or responsibility</Link> · <Link href="/learn/leadership">Leadership development</Link></p></div>
    <p id={dsd ? undefined : "find-courses"}><Link href="/learn?browse=all">Browse every course</Link></p>
  </div>;
}
