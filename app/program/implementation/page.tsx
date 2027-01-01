import doc from "@/data/reference-pages/program/implementation.json";
import { ReferencePage } from "@/components/reference/reference-page";
import { referenceMetadata, type ReferenceDoc } from "@/lib/reference-pages/types";

/** Moved from the original application (docs/ONE-CODEBASE-PLAN.md, steps 6 and 7); wording in data/reference-pages/program/implementation.json. */
export const metadata = referenceMetadata({...doc,documentTitle:doc.title} as ReferenceDoc);

export default function Page() {
  return <ReferencePage doc={doc as ReferenceDoc} path="/program/implementation" />;
}
