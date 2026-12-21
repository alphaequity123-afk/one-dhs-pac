import doc from "@/data/reference-pages/learn/clas.json";
import { ReferencePage } from "@/components/reference/reference-page";
import { referenceMetadata, type ReferenceDoc } from "@/lib/reference-pages/types";
import { PageFilter } from "@/components/reference/page-filter";
/** Moved from the original application (docs/ONE-CODEBASE-PLAN.md, steps 6 and 7); wording in data/reference-pages/learn/clas.json. */
export const metadata = referenceMetadata(doc as ReferenceDoc);

export default function Page() {
  return <ReferencePage doc={doc as ReferenceDoc} path="/learn/clas" widgets={{ "page-filter": <PageFilter scope=".reference-page" label="Find something in this collection" placeholder="Try interpretation, leadership or language access" /> }} />;
}
