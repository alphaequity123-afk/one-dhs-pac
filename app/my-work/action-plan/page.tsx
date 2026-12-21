import type { Metadata } from "next";
import Link from "next/link";
import { RecordWorkbench } from "@/components/planning/record-workbench";

export const metadata: Metadata = { title: "Your action plan" };

/**
 * Moved from the original application at step 11 of docs/ONE-CODEBASE-PLAN.md; serves both sites. Action plans made
 * on the original page open here in the same browser. Course pages link here with ?from=<lesson title>, which starts
 * a new plan from that lesson (read in the browser, so the page itself stays static).
 */
export default function ActionPlanPage() {
  return <article className="shell">
    <p className="crumbs"><Link href="/my-work">My work</Link> › Your action plan</p>
    <p className="eyebrow">Put it into practice</p>
    <h1>Your action plan</h1>
    <p className="reading">Connect one learning insight with a next step within your responsibility. Identify what you need to retain, examine or revise, who should be involved, and when to review the result. The form starts with a thirty-day review date; adjust it to fit the work.</p>
    <details className="reading">
      <summary>Make the plan specific enough to review</summary>
      <p>A specific step gives you something to examine later: what you did, what happened, and what remains uncertain. Use the plan to prepare rather than to claim authority or predict success. Follow required review and approval processes before changing actual work, and use the review to decide whether to retain, adjust or stop an approach.</p>
    </details>
    <RecordWorkbench kind="action-plan" prefillFrom={{ field: "source", titlePrefix: "Plan: " }} />
  </article>;
}
