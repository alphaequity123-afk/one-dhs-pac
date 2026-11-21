"use client";

import { useRouter } from "next/navigation";

const tasks = [
  ["Equity Analysis Toolkit", "Make a policy or service decision"],
  ["inclusive meetings", "Plan a meeting"],
  ["plain language", "Improve a form or process"],
  ["community engagement", "Plan community engagement"],
  ["review a change", "Review a change"],
  ["learning", "Build my understanding"],
  ["responsibilities", "Understand decision-making responsibilities"],
  ["Connect 700", "Explore Connect 700"],
  ["employment", "Support someone’s employment goals"],
  ["orientation", "Welcome and support a new colleague"],
  ["leadership", "Support an accessible DSD workplace"],
] as const;

export function HomeTaskFinder() {
  const router = useRouter();
  return <form className="home-task-form" onSubmit={event => {
    event.preventDefault();
    const task = String(new FormData(event.currentTarget).get("task"));
    if (!tasks.some(([value]) => value === task)) return;
    router.push(task === "learning" ? "/learn" : `/library?q=${encodeURIComponent(task)}`);
  }}>
    <label htmlFor="home-task">Where would guidance help?</label>
    <div className="pilot-task-fields">
      <select id="home-task" name="task" defaultValue="" required>
        <option value="" disabled>Choose a starting point</option>
        {tasks.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      <button type="submit" className="pilot-primary">Show resources</button>
    </div>
  </form>;
}
