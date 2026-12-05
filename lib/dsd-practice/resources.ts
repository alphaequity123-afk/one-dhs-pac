import { currentUnit } from "../unit";
import type { ResourceRow } from "../kb/resources";
import { guides, guideFor } from "./guides";
import { sources } from "./sources";
/** The disability practice guides are part of both applications' catalogs (owner, 2026-12-05: full catalog). */
export function practiceResource(slug:string): ResourceRow | undefined {
  const i=guides.findIndex(g=>`dsd-practice-${g.id}`===slug); if(i<0)return;
  const g=guides[i];
  return { id:`00000000-d5d0-4000-8000-${String(i+1).padStart(12,"0")}`, slug, kind:"guide", title:g.title, summary:g.summary,
    body:["## Why it matters",g.principle,"## Put it into practice",...g.actions,"## Consider a situation",g.scenario,...g.choices.map(c=>`${c.text}\n\nFeedback: ${c.feedback}`),"## A next step to try",g.output,`What would help you learn? ${g.check}`,"## Sources and further support", "The situation and suggested next steps were written for learning in One DSD. Public sources checked November 21, 2026.",...g.sources.map(id=>`${sources[id].title}\n${sources[id].url}\n${sources[id].use}`)].join("\n\n"), collection_id:null, collection_title:"Disability services in practice", parent_id:null,parent_slug:null,parent_title:null,tier:null,outcome_area_id:null,outcome_title:null,audience:[g.roles],source_url:null,source_name:null,status:"published",updated_at:new Date("2026-11-21T12:00:00Z"),legacy_id:null,legacy_href:null,origin_unit:"dsd" };
}
export function practiceEvidence(question:string) {
  if(currentUnit().id !== "dsd")return [];
  const g=guideFor(question); if(!g)return [];
  const resource=practiceResource(`dsd-practice-${g.id}`)!;
  return [{passageId:-(guides.indexOf(g)+1),resourceId:resource.id,slug:resource.slug,title:g.title,kind:"guide",tier:null,collection:null,parentTitle:null,sourceUrl:null,heading:"One DSD learning application; verify procedural details with linked authorities",content:resource.body,score:1,keywordRank:1,semanticRank:null}];
}
