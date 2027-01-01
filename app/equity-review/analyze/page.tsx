import { TeachingNote } from "@/components/teaching-note";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Analyze a document",
  description: "Ask reads a document you attach: a policy, program description, notice or plan.",
};

/**
 * Owner decision (plan question 4, 2026-12-21): "Analyze a document" stays switched off and does not come back.
 * Ask reads an attached document, so this address says so in one line and opens Ask.
 */
export default function AnalyzeDocumentPage() {
  return <article className="shell">
    <h1>Analyze a document</h1>
    <p className="reading">Ask reads a document you attach. Open Ask, attach the policy, program description, notice or plan, and ask what you want to know about it.</p>
    <TeachingNote subject="policy" compact />
    <p><Link className="button" href="/ask">Open Ask</Link></p>
    <p className="meta"><Link href="/equity-review">Review a policy, process, or service change</Link> · <Link href="/learn/equity-toolkit/resources">Equity Analysis Toolkit</Link></p>
  </article>;
}
