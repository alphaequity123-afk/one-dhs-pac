import type { Metadata } from "next";
import { AmplifyGuide } from "@/components/amplify/amplify-guide";
import { amplifyGuide } from "@/lib/amplify/guides";

export const metadata: Metadata = { title: "Room to recharge | Amplify Equity", description: amplifyGuide("well-being").intro };

/** Moved from the original One DSD application at step 11 of docs/ONE-CODEBASE-PLAN.md; serves both sites. */
export default function Page() {
  return <AmplifyGuide id="well-being" />;
}
