import "./learn.css";
import Link from "next/link";
import { currentUnit } from "@/lib/unit";
import { LEARNING_PATHS } from "@/lib/learning/paths";
import { JOB_FAMILIES } from "@/lib/workforce/matrix";
import { DhsLearn, type Query } from "./dhs-learn";
import { DsdLearn } from "./dsd-learn";
import { ResistanceLink } from "./resistance-link";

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
  if (currentUnit().id === "dsd") return DsdLearn({ searchParams });
  if (Object.keys(params).length) return DhsLearn({ searchParams });
  const dsd = false;
  return <div className="shell decision-detail"><h1>{dsd ? "Learning that supports choice and belonging" : "Learning for the work you do"}</h1>
    <p>What are you working on? Choose a familiar task to find a course, try an example or look at the sources behind it.</p>
    <ResistanceLink />
    <nav aria-label="Ways to find learning">{dsd ? <Link href="/learn?view=task">Explore task pathways</Link> : <><a href="#tasks">By task</a> · <a href="#roles">By role</a></>}</nav>
    <div className="decision-choices" id={dsd ? "find-courses" : "tasks"}><ul>{LEARNING_PATHS.map(path => <li key={path.id}><Link href={"/learn?task=" + path.id}><strong>{path.title}</strong><span>{path.practice.title}</span></Link></li>)}</ul></div>
    <div className="learn-practice-row"><p id={dsd ? undefined : "roles"}><Link href={dsd ? "/learn?view=role" : "/learn?view=role#roles"}>Find learning by job title or responsibility</Link> · <Link href="/learn/leadership">Leadership development</Link></p></div>
    <p id={dsd ? undefined : "find-courses"}><Link href="/learn?browse=all">Browse every course</Link></p>
  </div>;
}
