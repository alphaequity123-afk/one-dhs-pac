import Link from "next/link";
import { ProgramIntroduction } from "@/components/program-introduction";
import { currentUnit } from "@/lib/unit";
import short from "@/data/program-introduction-short.json";
import { MediaFailure } from "@/components/media-failure";
import { EquityChain } from "@/components/equity-toolkit/ecosystem-chain";
import { SixGoalsLine } from "@/components/six-goals-line";
import { AgencyOrientation } from "./agency-orientation";
import { EQUITY_IN_PRACTICE_COURSE as course } from "@/lib/elearning/equity-in-practice";
import { practiceByGoal } from "@/lib/elearning/goal-practice";
import "./program-introduction.css";
import "./agency-orientation.css";

export const metadata = {
  title: currentUnit().id === "dhs" ? { absolute: "What Brings Us Here" } : "An introduction to the program",
  description: "What People, Access and Culture is, who it is for, and what it gives the people who use it — in eleven short segments.",
};

// Agency staff can move from the welcome into any of the existing six narrated lessons.
export default function ProgramIntroductionPage() {
  const unit = currentUnit();
  if (unit.id === "dhs") {
    const goals = course.modules.slice(1).map(({id}) => ({
      href: course.basePath + "/" + id,
      meaning: practiceByGoal[id].meaning,
      check: practiceByGoal[id].check,
    }));
    return <div className="shell introduction-page agency-intro">
      <nav className="orientation-home" aria-label="Breadcrumb"><a href="/">← Home</a></nav>
      <h1 id="short-version">What Brings Us Here</h1>
      <AgencyOrientation goals={goals} />
      <details className="orientation-more" id="where-this-program-sits">
        <summary>Where this program sits</summary>
        <p>See how the DHS Equity Policy connects to decisions across the agency.</p>
        <EquityChain />
      </details>
      <details className="orientation-more">
        <summary>Read the full program introduction</summary>
        <ProgramIntroduction />
      </details>
    </div>;
  }
  return <div className="shell introduction-page">
    <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> › An introduction to the program</nav>
    <header>
      <h1>An introduction to the program</h1>
      <p className="lead">What {unit.name} is, who it is for, and what it gives the people who use it.</p>
      <p>Read it end to end for the whole picture, or take the one segment you came for.</p>
    </header>
    {/* The short version, about two minutes, read aloud (the reader is not named on the page): the landing page's "Start with the introduction"
        opens here (owner, 2026-12-21). */}
    <section className="introduction-short" id={unit.id==="dsd" ? "short-version" : undefined} aria-labelledby="short-version-title">
      <h2 id="short-version-title">Listen to the welcome</h2>
      <p>Hear how the program can help you bring an equity lens to everyday decisions.</p>
      <MediaFailure message="This recording could not be loaded. Read the short version below, or try again."><audio controls preload="metadata" src={short.audio} aria-label="Listen to the welcome" /></MediaFailure>
      <details>
        <summary>Read the welcome transcript</summary>
        {short.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
      </details>
      <p className="introduction-short-next">The full introduction follows, in eleven short parts.</p>
    </section>
    {/* Outside the narrated segments, so no approved recording or transcript changes (docs/MAPPING.md). */}
    <details className="introduction-note introduction-chain" id="where-this-program-sits">
      <summary>Where this program sits</summary>
      <p>The program grows from one foundation: the DHS Equity Policy and the tools and goals that carry it into everyday work. Here is how they fit together, from the agency to the division.</p>
      <EquityChain />
      <p><Link href="/learn/equity-toolkit/goals">Explore the six goals and where they sit</Link></p>
    </details>
    {/* One plain line in view, outside the narrated segments and the closed note above (BLUEPRINT.md, move 3). */}
    <SixGoalsLine className="introduction-goals-line" />
    {unit.id === "dsd" ? (
      <section className="introduction-note" aria-labelledby="dsd-equity-practice">
        <h2 id="dsd-equity-practice">Equity in practice</h2>
        <p>A team reports that 90% finished online. Who is missing from that count? Examine the evidence and practice using the DHS Equity Analysis Toolkit.</p>
        <p><a href="/dsd-equity-practice.html?v=20261220">Start the practice case</a> · About 20 minutes · Fictional data</p>
      </section>
    ) : null}
    <ProgramIntroduction />
  </div>;
}
