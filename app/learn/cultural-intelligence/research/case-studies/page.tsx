import doc from "@/data/reference-pages/learn/cultural-intelligence/research/case-studies.json";
import { ReferencePage } from "@/components/reference/reference-page";
import { referenceMetadata, type ReferenceDoc } from "@/lib/reference-pages/types";

/** Moved from the original application (docs/ONE-CODEBASE-PLAN.md, steps 6 and 7); wording in data/reference-pages/learn/cultural-intelligence/research/case-studies.json. */
export const metadata = referenceMetadata(doc as ReferenceDoc);

export default function Page() {
  return <ReferencePage doc={doc as ReferenceDoc} path="/learn/cultural-intelligence/research/case-studies" />;
}
