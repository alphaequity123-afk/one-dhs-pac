import type { Metadata } from "next";
import Link from "next/link";
import { PracticePlanner } from "@/components/planning/practice-planner";

export const metadata: Metadata = { title: "Your practice plans" };

/**
 * Moved from the original application at step 11 of docs/ONE-CODEBASE-PLAN.md; serves both sites. Plans made on the
 * original page open here in the same browser (same key and shape, lib/planning/practice-plans.ts).
 */
export default function PracticePlanPage() {
  return <article className="shell">
    <p className="crumbs"><Link href="/work">Your work</Link> › Your practice plans</p>
    <p className="eyebrow">Preparing to act</p>
    <h1>Your practice plans.</h1>
    <p className="reading">Connect what you are learning with a decision or practice you can influence. Describe the question, consider the people affected, and identify an action and a way to review it.</p>
    <PracticePlanner />
    <nav aria-label="Related work"><p><Link href="/work">Your work</Link> · <a href="/learn/equity-toolkit#analysis-1">Open the Equity Analysis Toolkit</a></p></nav>
  </article>;
}
