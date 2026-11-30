import { Suspense } from "react";
import { PageBand } from "@/components/page-band";
import { WorkPacketBuilder } from "@/components/work-packet-builder";
import { currentUnit } from "@/lib/unit";

export function generateMetadata() {
  return {
    title: `Work packets · ${currentUnit().short}`,
    description:
      "Voluntary preparation drafts for accessible meetings, plain-language notices, hard conversations, policy walk-throughs, community listening, and 15-minute team learning labs.",
  };
}

export default function WorkPacketsPage() {
  const unit = currentUnit();

  return (
    <div className="shell">
      <PageBand
        title="Work packets"
        image="/images/leadership-development/leadership-working-session.png"
        lead="Turn equity and access principles into a working draft you can edit, download, and use today."
      >
        <p>
          Choose the work moment in front of you, add a few de-identified details, and leave with a
          Word or text draft tailored to {unit.short}. Participation is voluntary and non-credit;
          saved drafts stay strictly in your own browser.
        </p>
      </PageBand>
      <Suspense fallback={<p>Loading work packets...</p>}>
        <WorkPacketBuilder unitShort={unit.short} />
      </Suspense>
    </div>
  );
}
