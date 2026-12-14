import Link from "next/link";
import { ProgramIntroduction } from "@/components/program-introduction";
import { currentUnit } from "@/lib/unit";
import "./program-introduction.css";

export const metadata = {
  title: "An introduction to the program",
  description: "What People, Access and Culture is, who it is for, and what it gives the people who use it — in twelve short segments.",
};

/**
 * The program introduction serves both front doors (unlike /walkthrough, the One DSD site tour).
 * It is the same program story either way, so the narration names the program rather than one
 * application, and the one segment about the two front doors describes both by name.
 */
export default function ProgramIntroductionPage() {
  const unit = currentUnit();
  return <div className="shell introduction-page">
    <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> / An introduction to the program</nav>
    <header>
      <h1>An introduction to the program</h1>
      <p className="lead">What {unit.name} is, who it is for, and what it gives the people who use it.</p>
      <p>Read it end to end for the whole picture, or take the one segment you came for. Nothing here asks you to sign in or sign up.</p>
    </header>
    {unit.id === "dsd" ? (
      <section className="introduction-note" aria-labelledby="dsd-equity-practice">
        <h2 id="dsd-equity-practice">Equity in practice</h2>
        <p>A team reports that 90% finished online. Who is missing from that count? Join Gary Banks for a short introduction, examine the evidence and practice using the DHS Equity Analysis Toolkit.</p>
        <p><a href="/dsd-equity-practice.html?v=4a461888">Start the practice case</a> · About 20 minutes · Fictional data</p>
      </section>
    ) : null}
    <ProgramIntroduction />
  </div>;
}
