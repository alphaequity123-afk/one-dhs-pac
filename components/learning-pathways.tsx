import Link from "next/link";
import { learningHref, pathsForFamily } from "@/lib/learning/paths";
export function LearningPathways({ family }: { family?: string | null }) {
  return <section id="tasks" aria-labelledby="tasks-title">
    <h2 id="tasks-title">What would you like to develop in your work?</h2>
    <p>Consider a decision, responsibility or professional interest you want to examine more closely. Each pathway connects relevant courses with a guided practice to help you apply the ideas thoughtfully.</p>
    <ul className="cards learning-cards">{pathsForFamily(family).map(path => <li className="card" key={path.id}>
      <h3><Link href={learningHref({ family, task: path.id })}>{path.title}</Link></h3>
      <p>{path.summary}</p><span className="meta">{path.steps.length} courses and a guided practice</span>
    </li>)}</ul>
    {family ? <p><Link href="/learn#tasks">Explore tasks across all roles</Link></p> : null}
  </section>;
}
