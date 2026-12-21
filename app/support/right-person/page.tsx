import doc from "@/data/reference-pages/support/right-person.json";
import { ReferencePage } from "@/components/reference/reference-page";
import { referenceMetadata, type ReferenceDoc } from "@/lib/reference-pages/types";
import { RightPerson } from "@/components/reference/right-person";
import { unitId } from "@/lib/unit";
/** Moved from the original application (docs/ONE-CODEBASE-PLAN.md, steps 6 and 7); wording in data/reference-pages/support/right-person.json. */
export const metadata = referenceMetadata(doc as ReferenceDoc);

export default function Page() {
  return <ReferencePage doc={doc as ReferenceDoc} path="/support/right-person" widgets={{ "right-person": <RightPerson dsdView={unitId() === "dsd"} /> }} />;
}
