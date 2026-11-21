import Link from "next/link";
import { learningHref, pathsForFamily } from "@/lib/learning/paths";
export function LearningPathways({ family }: { family?: string | null }) {
  return <section id="tasks" aria-labelledby="tasks-title">
    <h2 id="tasks-title">Follow a question into learning</h2>
    <p>A finding may leave you wondering whose experience is missing. A policy draft may raise questions about choice or access. Choose a starting point below to explore the issue, consider a realistic situation and prepare a thoughtful next step.</p>
    <ul className="cards learning-cards">{pathsForFamily(family).map(path => <li className="card" key={path.id}>
      <h3><Link href={learningHref({ family, task: path.id })}>{path.title}</Link></h3>
      <p>{path.summary}</p><span className="meta">{path.steps.length} courses and a guided practice</span>
    </li>)}</ul>
    {family ? <p><Link href="/learn#tasks">Explore tasks across all roles</Link></p> : null}
  </section>;
}
