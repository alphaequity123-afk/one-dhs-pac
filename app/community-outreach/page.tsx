import type { Metadata } from "next";
import { CommunityOutreach } from "./outreach";

export const metadata: Metadata = {
  title: "Community Outreach and Engagement",
  description: "Prepare to work with Minnesota communities, find organizations connected with the Disability Services Division, and involve people in decisions.",
};

export default function CommunityOutreachPage() {
  return <CommunityOutreach />;
}
