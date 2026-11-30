import { Suspense } from "react";
import { PageBand } from "@/components/page-band";
import { LivingProgramHub } from "@/components/living-program-hub";
import { currentUnit } from "@/lib/unit";

export function generateMetadata() {
  return {
    title: `Practice tracks · ${currentUnit().short}`,
    description:
      "Voluntary four-level developmental practice tracks, 12 Minnesota intercultural scenarios, 15-minute facilitation guides for equity committees and teams, and non-PII human consultation handoffs.",
  };
}

export default function PracticeTracksPage() {
  const unit = currentUnit();

  return (
    <div className="shell">
      <PageBand
        title="Guided practice tracks"
        image="/images/home/people-access-culture-hero.webp"
        lead="Move from noticing everyday assumptions to steadier conversations, fairer routines, and lasting culture stewardship."
      >
        <p>
          Start at the level that fits the work in front of you today. Everything here is voluntary,
          private to your own browser, and free of scores or credit tracking—built to support staff,
          supervisors, and equity committees and teams across {unit.short}.
        </p>
      </PageBand>
      <Suspense fallback={<p>Loading guided practice tracks...</p>}>
        <LivingProgramHub unitShort={unit.short} />
      </Suspense>
    </div>
  );
}
