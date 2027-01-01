import { ActionView } from "@/components/action-view";
import doc from "@/data/reference-pages/program/model.json";
import { ReferencePage } from "@/components/reference/reference-page";
import { referenceMetadata, type ReferenceDoc } from "@/lib/reference-pages/types";

/** Moved from the original application (docs/ONE-CODEBASE-PLAN.md, steps 6 and 7); wording in data/reference-pages/program/model.json. */
export const metadata = referenceMetadata({...doc,documentTitle:doc.title} as ReferenceDoc);

export default async function Page({searchParams}:{searchParams:Promise<{decision?:string;role?:string}>}){
  const q=await searchParams;
  return <ReferencePage doc={doc as ReferenceDoc} path="/program/model" widgets={{decisionView:<ActionView choice={q.decision} role={q.role}/>}}/>;
}
