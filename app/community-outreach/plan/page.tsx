import type { Metadata } from "next";
import { CommunityOutreach } from "../outreach";

export const metadata: Metadata = {
  title: "Plan an engagement",
  description: "Questions to answer before you reach out to a community, and a fill-in engagement and report-back plan you can print or copy.",
};

// Keep saved links working, including #report-back, with the same planner expanded in Outreach.
export default function PlanPage() {
  return <CommunityOutreach openPlan />;
}
