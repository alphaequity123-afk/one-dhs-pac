import Link from "next/link";
import { unitId } from "@/lib/unit";
import { GOALS_LINE, GOALS_PAGE } from "@/lib/essentials/goals-band";

/**
 * One plain line that links to the six goals page (BLUEPRINT.md, move 3). The same words as the line under the Learn,
 * Act and Begin with equity introductions. On One DHS it says the goals are one administration's, offered as an example.
 */
export function SixGoalsLine({ className }: { className?: string }) {
  const line = GOALS_LINE[unitId()];
  return <p className={className ?? "six-goals-line"}>{line.before}<Link href={GOALS_PAGE}>{line.label}</Link>{line.after}</p>;
}
