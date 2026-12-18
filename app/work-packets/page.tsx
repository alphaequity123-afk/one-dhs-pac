import { Suspense } from "react";
import Link from "next/link";
import { WorkPacketBuilder } from "@/components/work-packet-builder";
import { currentUnit } from "@/lib/unit";

export function generateMetadata() {
  return {
    title: `Work packets · ${currentUnit().short}`,
    description:
      "Working drafts for accessible meetings, plain-language notices, hard conversations, policy walk-throughs, community listening and team learning.",
  };
}

/** Same page pattern as the live inner pages (Design B): breadcrumb, eyebrow, title, one line under it. No photo banner. */
export default function WorkPacketsPage() {
  const unit = currentUnit();

  return (
    <div className="shell planner-page">
      <p className="crumbs"><Link href="/learn">Learn</Link></p>
      <header className="planner-head">
        <h1>Draft a notice, agenda or conversation plan</h1>
        <p className="planner-lede">What would you like to have ready for your next conversation? Choose a draft, adapt it to your work and keep a copy if it helps. Leave out names and personal details.</p>
      </header>
      <Suspense fallback={<p>Loading the work packets…</p>}>
        <WorkPacketBuilder unitShort={unit.short} />
      </Suspense>
    </div>
  );
}
