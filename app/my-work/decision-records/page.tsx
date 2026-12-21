import type { Metadata } from "next";
import Link from "next/link";
import { RecordWorkbench } from "@/components/planning/record-workbench";

export const metadata: Metadata = { title: "Decision records" };

/**
 * Moved from the original application at step 11 of docs/ONE-CODEBASE-PLAN.md. One DSD opens Your work at this
 * address (next.config.ts); One DHS keeps the tool. Records made on the original page open here. The original's
 * "Save to the team space" button belonged to a team tool that was not moved (plan step 13).
 */
export default function DecisionRecordsPage() {
  return <article className="shell">
    <p className="crumbs"><Link href="/my-work">My work</Link> › Decision records</p>
    <p className="eyebrow">Write down why</p>
    <h1>Decision records</h1>
    <p className="reading">A short, plain record of a consequential decision: who it affects, what was heard, the options weighed and why one was chosen. Someone reading it next year should be able to follow the reasoning.</p>
    <details className="reading">
      <summary>When to keep a decision record</summary>
      <p>Use a decision record when others need to understand the reasons for a policy, form, notice, budget, hiring or service choice. Follow the applicable agency process for the official record. If equity analysis is required, identify where the authorized analysis is kept. This learning tool supports preparation; the person or area responsible still makes the decision.</p>
    </details>
    <RecordWorkbench kind="decision-record" />
  </article>;
}
