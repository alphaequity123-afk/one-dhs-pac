import { notFound } from "next/navigation";
import Link from "next/link";
import { currentUnit } from "@/lib/unit";
import ReviewWorkspace from "@/components/document-review";
export const metadata = { title: "Analyze a document" };
export default function Page() {
  if (currentUnit().id !== "dsd") notFound();
  return <div className="shell"><p><Link href="/learn/equity-toolkit">Equity Analysis Toolkit</Link></p><h1>Analyze a document</h1><p>What might change for the people affected by your proposal? You can work through the questions yourself or ask for a first draft. Review the findings and evidence with an equity professional before acting.</p><ReviewWorkspace /></div>;
}
