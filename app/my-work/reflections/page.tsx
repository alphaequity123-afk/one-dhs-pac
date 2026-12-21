import type { Metadata } from "next";
import Link from "next/link";
import { RecordWorkbench } from "@/components/planning/record-workbench";
import { REFLECTION_PROMPTS } from "@/lib/planning/records";

export const metadata: Metadata = { title: "Your reflection notebook" };

/**
 * Moved from the original application at step 11 of docs/ONE-CODEBASE-PLAN.md. One DSD opens Your work at this
 * address (next.config.ts); One DHS keeps the notebook. Reflections made on the original page open here.
 */
export default function ReflectionsPage() {
  return <article className="shell">
    <p className="crumbs"><Link href="/my-work">My work</Link> › Your reflection notebook</p>
    <p className="eyebrow">Look back and learn</p>
    <h1>Your reflection notebook</h1>
    <p className="reading">Reflect after a lesson, a difficult interaction or a completed piece of work. Describe what happened, distinguish what you observed from what you inferred, and consider what the experience suggests for your next decision.</p>
    <details className="reading">
      <summary>Questions for each kind of reflection</summary>
      <ul>{REFLECTION_PROMPTS.map(prompt => <li key={prompt.kind}><strong>{prompt.kind}.</strong> {prompt.when} {prompt.questions.join(" ")}</li>)}</ul>
      <p>Set a date to look back. When it arrives, the notebook shows you the reflection the next time you open this page.</p>
    </details>
    <RecordWorkbench kind="reflection" prefillFrom={{ field: "about", titlePrefix: "Reflection: " }} />
    <p className="meta">Part of <a href="/leading/journey">your leadership journey</a>, and open to everyone.</p>
  </article>;
}
