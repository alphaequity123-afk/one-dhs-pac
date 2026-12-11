import Link from "next/link";
import type { FinderTask } from "@/components/task-finder";

/** Direct first steps, with the remaining recommendations available without JavaScript. */
export function LandingActions({ tasks }: { tasks: FinderTask[] }) {
  return <section className="task-finder landing-actions" aria-label="Ways to get started">
    <nav className="task-finder-chips" aria-label="Choose a task">{tasks.map(task => {
      const first = task.picks[0];
      if (!first) return null;
      return <Link key={task.id} href={first.href} className="task-chip"><span className="landing-action-arrow" aria-hidden="true" /><span>{task.label}</span></Link>;
    })}</nav>
    <details className="landing-related"><summary>More options for these tasks</summary>
      <div><h3>For new staff and supervisors</h3><ul><li><Link href="/onboarding">New employee onboarding</Link><p>Open the Day-1 handout and the supervisor guide.</p></li></ul></div>
      {tasks.filter(task => task.picks.length > 1).map(task => <div key={task.id}>
      <h3>{task.label}</h3><ul>{task.picks.slice(1).map(pick => <li key={pick.href}><Link href={pick.href}>{pick.title}</Link><p>{pick.text}</p></li>)}</ul>
    </div>)}</details>
  </section>;
}
