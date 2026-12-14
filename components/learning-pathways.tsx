import { thumbnail } from "@/lib/learning/thumbnail";
import Link from "next/link";
import { byUnit } from "@/lib/unit";
import { learningHref, pathsForFamily } from "@/lib/learning/paths";
export function LearningPathways({ family }: { family?: string | null }) {
  return <section id="tasks" aria-labelledby="tasks-title">
    {family ? <h2 id="tasks-title">What are you working on?</h2> : byUnit({
      dhs: <><h2 id="tasks-title">Find learning for a task</h2>
        <p>Start with a responsibility or decision—for example, interpreting data, developing policy, designing a service, or supporting a team. Each pathway brings together relevant courses in a suggested sequence and includes an opportunity to apply the learning.</p></>,
      dsd: <><h2 id="tasks-title">Follow a question into learning</h2>
        <p>A finding may leave you wondering whose experience is missing. A policy draft may raise questions about choice or access. Choose a starting point below to explore the issue, consider a realistic situation and prepare a thoughtful next step.</p></>,
    })}
    <ul className="study-paths">{pathsForFamily(family).map(path => <li className="study-path" key={path.id}>
      <img className="study-photo" loading="lazy" decoding="async" width="160" height="110" alt="" src={thumbnail(path.id)} />
      <h3><Link href={learningHref({ family, task: path.id })}>{path.title}</Link></h3>
      <p>{path.summary}</p><span className="meta">{path.steps.length} courses and a guided practice</span>
    </li>)}</ul>
    {family ? <p><Link href={byUnit({ dsd: "/learn?view=task#tasks", dhs: "/learn#tasks" })}>Explore tasks across all roles</Link></p> : null}
  </section>;
}
