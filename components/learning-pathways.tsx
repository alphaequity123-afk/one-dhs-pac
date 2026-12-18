import { thumbnail } from "@/lib/learning/thumbnail";
import Link from "next/link";
import { byUnit } from "@/lib/unit";
import { learningHref, pathsForFamily } from "@/lib/learning/paths";
export function LearningPathways({ family }: { family?: string | null }) {
  return <section id="tasks" aria-labelledby="tasks-title">
    {family ? <h2 id="tasks-title">What are you working on?</h2> : byUnit({
      dhs: <><h2 id="tasks-title">What are you working on?</h2>
        <p>You may be drafting policy, making sense of data or helping a team through a change. Find a task that fits and try an example before you decide what to do.</p></>,
      dsd: <><h2 id="tasks-title">What would you like to look into?</h2>
        <p>Whose experience might be missing from the data? How could a change in policy affect someone’s choices? Choose a task to explore questions like these.</p></>,
    })}
    <ul className="study-paths">{pathsForFamily(family).map(path => <li className="study-path" key={path.id}>
      <img className="study-photo" loading="lazy" decoding="async" width="160" height="110" alt="" src={thumbnail(path.id)} />
      <h3><Link href={learningHref({ family, task: path.id })}>{path.title}</Link></h3>
      <p>{path.summary}</p>
    </li>)}</ul>
    {family ? <p><Link href={byUnit({ dsd: "/learn?view=task#tasks", dhs: "/learn#tasks" })}>Explore tasks across all roles</Link></p> : null}
  </section>;
}
