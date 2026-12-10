import Link from "next/link";
import { notFound } from "next/navigation";
import { findDecision } from "@/lib/staff-decisions";
import { currentUnit } from "@/lib/unit";
import { LEARNING_PATHS } from "@/lib/learning/paths";
import { GuidedDecision } from "@/components/guided-decision";
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  return { title: findDecision((await params).id)?.title ?? "Work through a task" };
}
export default async function DecisionPage({ params }: { params: Promise<{ id: string }> }) {
  const task = findDecision((await params).id);
  if (!task) notFound();
  const path = LEARNING_PATHS.find(p => p.id === task.path)!;
  return <div className="shell decision-detail"><Link className="decision-back" href="/">Back to everyday tasks</Link>
    <h1>{task.title}</h1><p className="decision-lead">{task.first}</p><p>{task.why}</p>
    <GuidedDecision task={task} example={task[currentUnit().id]} />
    <details className="decision-secondary"><summary>Learning and sources for this task</summary>
    <p><Link href={"/r/" + path.steps[0].slug}>{path.steps[0].purpose}</Link></p>
    <p><Link href={"/learn?task=" + path.id}>{path.title}</Link></p></details>
  </div>;
}