"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

const tasks = [
  ["Equity Analysis Toolkit", "Make a policy or service decision"],
  ["inclusive meetings", "Plan a meeting"],
  ["plain language", "Improve a form or process"],
  ["community engagement", "Plan community engagement"],
  ["review a change", "Review a change"],
  ["learning", "Build my understanding"],
  ["responsibilities", "Understand decision-making responsibilities"],
  ["equity director", "Lead equity work across DHS"],
] as const;

export function HomeTaskFinder() {
  const router = useRouter();
  return <form className="pilot-task" onSubmit={event => {
    event.preventDefault();
    const task = String(new FormData(event.currentTarget).get("task"));
    if (!tasks.some(([value]) => value === task)) return;
    router.push(task === "learning" ? "/learn" : `/library?q=${encodeURIComponent(task)}`);
  }}>
    <label htmlFor="home-task">What are you working on?</label>
    <div className="pilot-task-fields">
      <select id="home-task" name="task" defaultValue={tasks[0][0]}>
        {tasks.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      <button type="submit" className="pilot-primary">Show resources</button>
    </div>
    <Link href="/user-guide">New to DHS? Get started here</Link>
  </form>;
}
