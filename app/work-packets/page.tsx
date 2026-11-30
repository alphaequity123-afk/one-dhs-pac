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
        <p className="eyebrow">Try it</p>
        <h1>Work packets</h1>
        <p className="planner-lede">
          Choose the moment in front of you, add a few details without names, and leave with a draft for your work
          in {unit.short} that you can edit, download and use today.
        </p>
      </header>
      <Suspense fallback={<p>Loading the work packets…</p>}>
        <WorkPacketBuilder unitShort={unit.short} />
      </Suspense>
    </div>
  );
}
