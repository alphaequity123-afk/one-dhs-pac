import DsdOrientation from "./dsd";
import Link from "next/link";
import { ProgramIntroduction } from "@/components/program-introduction";
import { currentUnit } from "@/lib/unit";
import short from "@/data/program-introduction-short.json";
import { MediaFailure } from "@/components/media-failure";
import { EquityChain } from "@/components/equity-toolkit/ecosystem-chain";
import { SixGoalsLine } from "@/components/six-goals-line";
import "./program-introduction.css";

export const metadata = {
  title: currentUnit().id === "dhs" ? { absolute: "What Brings Us Here" } : "An introduction to the program",
  description: "What People, Access and Culture is, who it is for, and what it gives the people who use it — in eleven short segments.",
};

/**
 * The program introduction serves both front doors (unlike /walkthrough, the One DSD site tour).
 * It is the same program story either way, so the narration names the program rather than one
 * application, and the one segment about the two front doors describes both by name.
 */
export default function ProgramIntroductionPage() {
  const unit = currentUnit();
  if (unit.id === "dsd") return <DsdOrientation />;
  return <div className="shell introduction-page">
    <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> › An introduction to the program</nav>
    <header id="short-version">
      <h1>What Brings Us Here</h1>
    </header>
    {/* The short version, about two minutes, read aloud (the reader is not named on the page): the landing page's "Start with the introduction"
        opens here (owner, 2026-12-21). */}
    <section className="introduction-short" aria-labelledby="short-version-title">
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
    <ProgramIntroduction />
  </div>;
}
