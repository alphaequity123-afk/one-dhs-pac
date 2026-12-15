import { Suspense } from "react";
import Link from "next/link";
import { LivingProgramHub } from "@/components/living-program-hub";
import { currentUnit } from "@/lib/unit";

export function generateMetadata() {
  return {
    title: `Practice tracks · ${currentUnit().short}`,
    description:
      "Four steps of practice, from noticing everyday assumptions to stewarding culture, each with its courses, tools, scenarios and working drafts.",
  };
}

/** Same page pattern as the live inner pages (Design B): breadcrumb, eyebrow, title, one line under it. No photo banner. */
export default function PracticeTracksPage() {
  const unit = currentUnit();

  return (
    <div className="shell planner-page">
      <p className="crumbs"><Link href="/learn">Learn</Link></p>
      <header className="planner-head">
        <h1>Build a skill through practice</h1>
        <p className="planner-lede">Choose a situation you face in your work. Start by noticing an assumption, try a different conversation or work with your team to change a routine.</p>
      </header>
      <Suspense fallback={<p>Loading the practice tracks…</p>}>
        <LivingProgramHub unitShort={unit.short} />
      </Suspense>
    </div>
  );
}
