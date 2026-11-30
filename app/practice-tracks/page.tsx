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
        <p className="eyebrow">Practice</p>
        <h1>Practice tracks</h1>
        <p className="planner-lede">
          Move from noticing everyday assumptions to steadier conversations, fairer routines and lasting culture
          across {unit.short}. Start with the step that fits the work in front of you today.
        </p>
      </header>
      <Suspense fallback={<p>Loading the practice tracks…</p>}>
        <LivingProgramHub unitShort={unit.short} />
      </Suspense>
    </div>
  );
}
