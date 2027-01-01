import { withoutSourceDates } from "../source-dates";
import { currentUnit } from "../unit";
import { guides } from "./guides";
import { sources } from "./sources";
import { serviceDesignLessons } from "./service-design-lessons";
type EditableResource = { slug: string; title: string; summary: string; body: string };
export function hasResourceRevision(slug:string):boolean {
  return currentUnit().id === "dsd" && (Object.hasOwn(serviceDesignLessons,slug) || Object.hasOwn(revisions,slug));
}
const charter = guides.find(g => g.id === "service-design")!;
const revisions: Record<string, {title:string; summary:string; body:string}> = {
  "ipe-13-program-service-design--writing-impact-on-people-into-the-charter": {
    title: "Write disability access and choice into the charter",
    summary: "Six questions for a DSD project charter: whose daily life changes, whose experience shapes the work, what people must do, how access will work, who decides trade-offs and how the team will check the result.",
    body: [`## Make the effect on people part of the project`, "When DSD changes a form, service process, guidance document or digital tool, the project changes what people with disabilities must understand and do. Put those effects in the charter so they shape requirements, resources, testing and approval.", "This is a suggested charter section for learning and adaptation, not a new mandatory DSD form.", ...charter.actions.map((action,i) => `## ${["Who will experience the change?","Whose experience will shape the design?","What will people have to do?","How will access work?","Who will decide the trade-offs?","How will we know the change helped?"][i]}\n\n${action}`), "## An example: replacing a paper form with an online process", "A shorter processing time is useful, but it does not tell you whether a person can use the form. Include keyboard and screen-reader use, understandable instructions, ways to obtain communication support and a usable alternative for someone who cannot use the portal. Involve people with disabilities in testing the tasks. Do not assume a family member will complete the process for them.", "## Reopen the questions as the work develops", "Review this section at scoping, requirements, testing, launch and follow-up. These are suggested review points. If an answer is not known, write the question, who needs to contribute and when the team proposes to return to it. Explain to contributors what changed because of their input and what could not change.", "## Sources for this learning application", ...charter.sources.map(id=>`${sources[id].title}\n${sources[id].url}`)].join("\n\n")
  },
};
/** Local source overlay: no database writes, embeddings, or changes to original publications. */
export function reviseResource<T extends EditableResource>(resource:T):T {
  if(currentUnit().id !== "dsd") return resource;
  const revision=serviceDesignLessons[resource.slug] ?? revisions[resource.slug]; return revision ? {...resource,...revision} : resource;
}
export function revisedSummary<T extends {slug:string;title:string;summary:string}>(resource:T):T { return undated(revisedSummaryText(resource)); }
function revisedSummaryText<T extends {slug:string;title:string;summary:string}>(resource:T):T { if(currentUnit().id !== "dsd") return resource; const revision=serviceDesignLessons[resource.slug] ?? revisions[resource.slug]; return revision ? {...resource,title:revision.title,summary:revision.summary}:resource; }
export function revisedSearchHit<T extends {slug:string;title:string;content:string}>(hit:T):T { return undated(revisedSearchHitText(hit)); }
function revisedSearchHitText<T extends {slug:string;title:string;content:string}>(hit:T):T { if(currentUnit().id !== "dsd") return hit; const revision=serviceDesignLessons[hit.slug] ?? revisions[hit.slug]; return revision ? {...hit,title:revision.title,content:revision.summary}:hit; }
export function revisedEvidence<T extends {slug:string;title:string;content:string;heading:string}>(hit:T):T { return undated(revisedEvidenceText(hit)); }
function revisedEvidenceText<T extends {slug:string;title:string;content:string;heading:string}>(hit:T):T { if(currentUnit().id !== "dsd") return hit; const revision=serviceDesignLessons[hit.slug] ?? revisions[hit.slug]; return revision ? {...hit,title:revision.title,heading:"Revised One DSD learning application",content:revision.body}:hit; }

/** Owner rule 2027-01-01: no page, list or answer shows the date of a source. */
function undated<T extends object>(row:T):T {
  const out={...row} as Record<string,unknown>;
  for(const key of ["title","summary","content","body","heading"]) if(typeof out[key]==="string") out[key]=withoutSourceDates(out[key] as string);
  return out as T;
}
