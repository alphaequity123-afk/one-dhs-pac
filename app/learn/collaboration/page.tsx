import type { Metadata } from "next";
import { CollaborationPage } from "@/components/reference/collaboration-page";

export const metadata: Metadata = {
  title: "Teams and Cross-Collaboration",
  description: "Strengthen your team, work across the Disability Services Division and the Aging and Disability Services Administration, and collaborate with partners. Find learning at Foundation, Intermediate, and Advanced levels.",
};

/** Moved from the original application (docs/ONE-CODEBASE-PLAN.md, step 7). Choices of focus and level are prebuilt pages (./[view]). */
export default function Page() {
  return <CollaborationPage filters={{}} />;
}
