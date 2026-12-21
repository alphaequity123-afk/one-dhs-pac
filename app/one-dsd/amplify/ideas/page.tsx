import type { Metadata } from "next";
import { AmplifyGuide } from "@/components/amplify/amplify-guide";
import { amplifyGuide } from "@/lib/amplify/guides";

export const metadata: Metadata = { title: "Ideas into practice | Amplify Equity", description: amplifyGuide("ideas").intro };

/** Moved from the original One DSD application at step 11 of docs/ONE-CODEBASE-PLAN.md; serves both sites. */
export default function Page() {
  return <AmplifyGuide id="ideas" />;
}
