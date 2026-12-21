import type { Metadata } from "next";
import Link from "next/link";
import { RequirementsWorksheet } from "@/components/planning/requirements-worksheet";
import { ResourceDownloads } from "@/components/resource-downloads";
import styles from "@/components/planning/planning.module.css";

export const metadata: Metadata = {
  title: "Requirements and review evidence",
  description: "Keep a requirement, its governing source, the work it affects and the evidence for review together.",
};

/**
 * Moved from the original One DSD application at step 11 of docs/ONE-CODEBASE-PLAN.md; serves both sites. Working
 * files saved from the original page open here (same format).
 */
export default function RequirementsPage() {
  return <article className="shell">
    <p className="crumbs"><Link href="/practice">Practice</Link> › Requirements and review evidence</p>
    <h1>Requirements and review evidence</h1>
    <p className="reading">Keep a requirement, its governing source, the work it affects and the evidence for review together.</p>
    <ResourceDownloads slug="requirements-and-review-evidence" title="Requirements and review evidence" noun="page" download="/api/downloads/page?path=%2Fpractice%2Frequirements" share="/practice/requirements" />
    <nav aria-labelledby="on-this-page" className={styles.actions}><span id="on-this-page" className={styles.navLabel}>On this page</span><a href="#requirements-start">Before you begin</a><a href="#requirements-working-title">Prepare the crosswalk</a><a href="#requirements-next">Use your crosswalk</a></nav>
    <div className={styles.tool}>
      <section id="requirements-start" aria-labelledby="requirements-start-title">
        <h2 id="requirements-start-title">Begin with the governing source</h2>
        <p>When a policy, service or practice is changing, the people responsible need to see both what is required and how the proposed work addresses it. Use this crosswalk to make those connections visible, including missing evidence and questions about authority.</p>
        <p>Begin with applicable law and binding requirements, then current approved agency policy and delegated procedures. Keep guidance, examples and proposed commitments clearly identified. If sources conflict or applicability is uncertain, record the question and seek the responsible review before relying on an interpretation.</p>
      </section>
      <RequirementsWorksheet />
      <section id="requirements-next" aria-labelledby="requirements-next-title">
        <h2 id="requirements-next-title">Use the crosswalk with the work it supports</h2>
        <p>Download the summary and keep it with the draft analysis or recommendation through the appropriate review channel. Carry unresolved requirements, responsible roles and next actions into implementation planning. When the work changes, reopen the editable file and revise the affected entries.</p>
        <nav aria-label="Related work"><ul>
          <li><Link href="/practice/gp-2">Policy, form or notice change</Link></li>
          <li><Link href="/learn/equity-toolkit">Equity Analysis Toolkit</Link></li>
          <li><Link href="/practice/measurement">Plan evidence of results</Link></li>
          <li><a href="/support/right-person">Find the person or area responsible</a></li>
        </ul></nav>
      </section>
    </div>
  </article>;
}
