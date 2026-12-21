import doc from "@/data/reference-pages/learn/cultural-intelligence.json";
import { ReferencePage } from "@/components/reference/reference-page";
import { referenceMetadata, type ReferenceDoc } from "@/lib/reference-pages/types";
import resources from "@/data/reference-pages/learn/ci-journey-resources.json";
import { CulturalIntelligenceWorkJourney } from "@/components/reference/ci-work-journey";
/** Moved from the original application (docs/ONE-CODEBASE-PLAN.md, steps 6 and 7); wording in data/reference-pages/learn/cultural-intelligence.json. */
export const metadata = referenceMetadata(doc as ReferenceDoc);

export default function Page() {
  return <ReferencePage doc={doc as ReferenceDoc} path="/learn/cultural-intelligence" widgets={{ "ci-work-journey": <CulturalIntelligenceWorkJourney resources={resources} /> }} />;
}
