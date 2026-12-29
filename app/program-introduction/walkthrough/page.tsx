import Link from "next/link";
import { notFound } from "next/navigation";
import { IntroductionPath } from "@/components/introduction-path";
import { PageBand } from "@/components/page-band";
import { RiseCourseOverview } from "@/components/rise/rise-course";
import { walkthrough, walkthroughNav } from "@/lib/program/walkthrough";
import { unitId } from "@/lib/unit";
import "../program-introduction.css";

export const metadata = { title: walkthrough.title, description: walkthrough.summary };

/**
 * The walk through the program: the front page in twelve stops, in the Rise view the catalog courses use.
 * It follows the introduction and is One DSD's, like the tour at /walkthrough (lib/program/walkthrough.ts).
 */
export default function WalkthroughCoursePage() {
  if (unitId() !== "dsd") notFound();
  return <div className="shell introduction-page">
    <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> › <Link href="/program-introduction">An introduction to the program</Link> › {walkthrough.title}</nav>
    <PageBand title={walkthrough.title} lead={walkthrough.summary} />
    {walkthrough.description.map(paragraph => <p key={paragraph} className="introduction-walkthrough-lead">{paragraph}</p>)}
    <RiseCourseOverview course={walkthroughNav} />
    <section aria-labelledby="walkthrough-outcomes">
      <h2 id="walkthrough-outcomes">What you’ll be able to do</h2>
      <ul>{walkthrough.outcomes.map(outcome => <li key={outcome}>{outcome}</li>)}</ul>
    </section>
    <IntroductionPath current="walkthrough" />
  </div>;
}
