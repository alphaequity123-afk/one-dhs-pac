import { TeachingNote } from "@/components/teaching-note";
import { databaseConfigured } from "@/lib/db";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUnit } from "@/lib/unit";
import "@/components/equity-toolkit/equity-toolkit.css";

export const metadata = { title: "Apply the toolkit to your DSD work" };

const areas = [
  ["Home and Community-Based Services Policy and Waivers", "Equity-Analysis-Toolkit-HCBS-Node.html"],
  ["MnCHOICES Assessment and Access", "Equity-Analysis-Toolkit-MnCHOICES-Node.html"],
  ["Support Planning and Case Management", "Equity-Analysis-Toolkit-SupportPlanning-Node.html"],
  ["Positive Supports and Person-Centered Practice", "Equity-Analysis-Toolkit-PositiveSupports-Node.html"],
  ["Olmstead and Community Integration", "Equity-Analysis-Toolkit-Olmstead-Node.html"],
  ["Employment and Day Services", "Equity-Analysis-Toolkit-Employment-Node.html"],
  ["EIDBI and Children's Services", "Equity-Analysis-Toolkit-EIDBI-Node.html"],
  ["Brain Injury, Guardianship, and Related Programs", "Equity-Analysis-Toolkit-TBIGuardianship-Node.html"],
  ["Contracts, Grants, Fiscal, and Capacity Work", "Equity-Analysis-Toolkit-ContractsFiscal-Node.html"],
  ["Data, Quality, and Evaluation", "Equity-Analysis-Toolkit-DataQuality-Node.html"],
  ["Training, Communication, and Strategic Communications", "Equity-Analysis-Toolkit-Communications-Node.html"],
  ["Division Leadership, Legislative Work, and Strategy", "Equity-Analysis-Toolkit-Leadership-Node.html"],
] as const;

const roles = [
  ["DSD Leadership Team", "Equity-Analysis-Toolkit-JF-Leadership-Node.html"],
  ["Policy and Program Analysis", "Equity-Analysis-Toolkit-JF-Policy-Node.html"],
  ["Eligibility and Service Delivery", "Equity-Analysis-Toolkit-JF-Service-Node.html"],
  ["DSD Management Team", "Equity-Analysis-Toolkit-JF-Management-Node.html"],
  ["Hiring and Workforce Development", "Equity-Analysis-Toolkit-JF-Workforce-Node.html"],
  ["Budgets, Grants, and Contracts", "Equity-Analysis-Toolkit-JF-Fiscal-Node.html"],
  ["Data, Research, and Quality", "Equity-Analysis-Toolkit-JF-Data-Node.html"],
  ["Community Engagement and Partnership", "Equity-Analysis-Toolkit-JF-Engagement-Node.html"],
  ["Communication and Accessibility", "Equity-Analysis-Toolkit-JF-Communication-Node.html"],
  ["Equity Practice and Organizational Change", "Equity-Analysis-Toolkit-JF-Equity-Node.html"],
] as const;

/**
 * One DSD only, moved from the original One DSD app on 2026-12-07 (One DHS opens practice, as before). The examples
 * themselves are standalone pages still served by the original app under /toolkit-work/.
 */
function ChoiceGroup({ title, description, items }: { title: string; description: string; items: readonly (readonly [string, string])[] }) {
  const offline = !databaseConfigured();
  return <details className="apply-group">
    <summary>{title}</summary>
    <p>{description}</p>
    <ul>{items.map(([label, file]) => <li key={file}><a href={offline && file.endsWith("-JF-Leadership-Node.html") ? "/work?family=executive" : offline && file.endsWith("-JF-Management-Node.html") ? "/work?family=managers" : `/toolkit-work/${file}`}>{label}</a></li>)}</ul>
  </details>;
}

export default function ApplyToolkitPage() {
  if (currentUnit().id !== "dsd") redirect("/learn/equity-toolkit/practice");
  return <div className="shell">
    <p className="crumbs"><Link href="/learn/equity-toolkit/resources">Equity Analysis Toolkit</Link> › <Link href="/learn/equity-toolkit/goals">Six goals and work plan</Link> › Apply</p>
    <h1>Apply the toolkit to your work</h1>
    <p className="reading">Choose a DSD area of work or the kind of work you do. Each example helps you use the DHS Equity Analysis Toolkit in a real decision.</p>
    <TeachingNote subject="equity-lens-and-equity-analysis-of-policy" compact />
    <section aria-labelledby="apply-start">
      <h2 id="apply-start">Find your starting point</h2>
      <ChoiceGroup title="By area of work" description="Choose the part of DSD's work closest to your decision." items={areas} />
      <ChoiceGroup title="By job family" description="Choose the kind of work you do. These are examples, not official job classifications." items={roles} />
      <p>You can also <a href="/toolkit-work/Equity-Analysis-Toolkit-Guide.html">open the general guide</a> if neither group fits.</p>
    </section>
    <p className="toolkit-section"><Link className="button" href="/learn/equity-toolkit/practice">Continue to practice</Link></p>
  </div>;
}
