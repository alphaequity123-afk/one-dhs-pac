import Link from "next/link";
import { AskForm } from "@/components/ask-form";

/** What colleagues most often come to do. Each opens Ask with the question already asked. */
const TASKS: Array<[string, string]> = [
  ["Plan an accessible meeting", "How do I plan a meeting so everyone can take part?"],
  ["Work with an interpreter", "How do I arrange and work well with an interpreter?"],
  ["Handle an accommodation request", "What do I do when an employee asks for a reasonable accommodation?"],
  ["Respond to a discrimination concern", "What do I do when someone raises a discrimination or harassment concern?"],
  ["Prepare for community engagement", "How do I prepare to engage a community about a service change?"],
  ["Analyze a decision for equity", "How do I carry out an equity analysis on a proposed decision?"],
  ["Write in plain language", "How do I rewrite a notice in plain language?"],
  ["Give difficult feedback", "How do I give a colleague difficult feedback respectfully?"],
];

export default function HomePage() {
  return <>
    <section className="hero"><div className="shell">
      <h1>People, Access and Culture</h1>
      <p className="lede">Ask a question about your work, or start from a task.</p>
      <AskForm compact />
      <ul className="tasks" aria-label="Common tasks">{TASKS.map(([label, question]) => <li key={label}><Link href={`/ask?q=${encodeURIComponent(question)}`}>{label}</Link></li>)}</ul>
    </div></section>
    <div className="shell">
      <h2>Browse</h2>
      <ul className="cards">
        <li className="card"><h3><Link href="/learn">Learn</Link></h3><p>Courses by outcome and level.</p></li>
        <li className="card"><h3><Link href="/library">Library</Link></h3><p>Policies, tools and readings.</p></li>
        <li className="card"><h3><Link href="/library?collection=minnesota-communities">Minnesota communities</Link></h3><p>Histories, perspectives and organizations.</p></li>
        <li className="card"><h3><Link href="/dsd">Disability Services Division</Link></h3><p>Division policies, data and tools.</p></li>
      </ul>
    </div>
  </>;
}
