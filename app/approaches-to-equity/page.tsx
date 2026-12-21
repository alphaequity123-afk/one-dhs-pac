import doc from "@/data/reference-pages/approaches-to-equity.json";
import { ReferencePage } from "@/components/reference/reference-page";
import { referenceMetadata, type ReferenceDoc } from "@/lib/reference-pages/types";

/** Moved from the original application (docs/ONE-CODEBASE-PLAN.md, steps 6 and 7); wording in data/reference-pages/approaches-to-equity.json. */
export const metadata = referenceMetadata(doc as ReferenceDoc);

export default function Page() {
  return <ReferencePage doc={doc as ReferenceDoc} path="/approaches-to-equity" />;
}
