import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "My Work" };

const TOOLS = [
  { href: "/my-work/action-plan", title: "Your action plans", text: "Prepare a next step and a date to review what happened." },
  { href: "/my-work/plan", title: "Your practice plans", text: "Develop and revisit plans for the responsibilities you are working on." },
  { href: "/my-work/reflections", title: "Your reflection notebook", text: "Record what happened and what you learned." },
  { href: "/my-work/decision-records", title: "Decision records", text: "Keep the reasoning, evidence and responsibilities behind a decision." },
  // The original's "saved work and learning" view and "Move your work" page: notes now live in the journal, and
  // Your work holds learning for the role a person holds.
  { href: "/journal", title: "Your journal", text: "Keep notes and drafts from across the application in one place." },
  { href: "/work", title: "Your work", text: "Find learning connected to the role you hold." },
] as const;

/**
 * The My work hub, moved from the original application at step 11 of docs/ONE-CODEBASE-PLAN.md. One DSD opens Your
 * work at this address instead (next.config.ts); One DHS keeps this short list of the four personal tools. The
 * original's "saved work" view and "Move your work" page are replaced by Your work and the journal.
 */
export default function MyWorkPage() {
  return <article className="shell">
    <h1>My work</h1>
    <p className="reading">Return to saved resources, working plans, reflection notes, and course progress. These items are stored in this browser on this computer, so someone else using the same browser may be able to see them.</p>
    <section aria-labelledby="put-to-work">
      <h2 id="put-to-work">Put learning to work</h2>
      <ul className="cards">{TOOLS.map(tool => <li key={tool.href} className="card"><h3><Link href={tool.href}>{tool.title}</Link></h3><p>{tool.text}</p></li>)}</ul>
    </section>
  </article>;
}
