import type { ImportResource } from '../../scripts/kb/build-import.ts';
import { reviewedManualPages, manualBody, manualSlug, manualHref } from '../manual-companion/content.ts';
const related:Record<string,string>={cm:'sp',sp:'pcpf',noa:'cm',risk:'protocol',protocol:'risk',move:'sp',term:'move',backup:'sp',pcpf:'sp'};
export const MANUAL_TOPICS=['person-centered-practice-and-informed-choice','the-minnesota-disability-service-system'];
export const MANUAL_AUDIENCE=['all-staff','policy-program','eligibility-public'];
/** Only reviewed pages become published learning resources. Queued topics stay in the companion. */
export function manualCompanionResources():ImportResource[]{
 return reviewedManualPages.map((p,i)=>({slug:manualSlug(p),legacy_id:`manual-companion:${p.id}`,legacy_href:manualHref(p),kind:'job_aid',title:p.title,summary:p.plain||'',body:manualBody(p),collection_id:'manual-practice-companion',collection_title:'Disability Services Practice Companion',parent_slug:null,position:i+1,tier:'intermediate',outcome_area_id:'disability-inclusion',audience:MANUAL_AUDIENCE,source_url:p.sourceUrl,source_name:`Minnesota DHS Community-Based Services Manual: ${p.title}`,status:'published',links:[{to_slug:`manual-companion-${related[p.id]}`,kind:'related'}]}));
}
export function manualCompanionMetadata(){return manualCompanionResources().map(r=>({slug:r.slug,origin:'dsd',home:'equity-practice',topics:MANUAL_TOPICS,audience:MANUAL_AUDIENCE,areas:['dsd']}));}
/** Never overwrite an owner edit or restore an archived resource during a replay. */
export function assertManualCompanionReplay(existing:Record<string,unknown>|undefined,expected:ImportResource){
 if(!existing)return;
 for(const field of ['title','summary','body','source_url','source_name','kind','legacy_href','status'] as const){
  if(existing[field]!==expected[field])throw new Error(`Review existing owner content before publishing ${expected.slug}: ${field}.`);
 }
}
