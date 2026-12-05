import {expect,it} from "vitest";
import {groupDocumentParts} from "../lib/kb/document-parts";
import {workplaceSlugs,WORKPLACE_AREAS,WORKPLACE_TOPIC_RESOURCES} from "../lib/workplace/catalog";
import {RESOURCE_HOMES} from "../lib/kb/organization";
it("groups source pages without discarding content or mismatching a different collection",()=>{
 const base={parent_slug:null,position:0,kind:"reference",collection_id:"sources",body:"source text"};
 const rows=groupDocumentParts([{...base,slug:"guide"},{...base,slug:"guide-pdf-page-2",body:"page text"},{...base,slug:"guide-pdf-page-3",collection_id:"other"}]);
 expect(rows[1]).toMatchObject({parent_slug:"guide",position:2,body:"page text"});expect(rows[2].parent_slug).toBeNull();expect(rows).toHaveLength(3);
});
it("includes the requested workplace subjects and avoids duplicate canonical references",()=>{
 const slugs=workplaceSlugs();expect(new Set(slugs).size).toBe(slugs.length);
 for(const slug of ["employee-viewpoint-and-wellbeing-surveys","stay-and-exit-interviews","workforce-equity-and-culture-of-safety","fair-recruitment-and-selection-through-relevant-evidence","dc-l56-retaining-employees-from-underrepresented-groups"])expect(slugs).toContain(slug);
 expect(WORKPLACE_TOPIC_RESOURCES.length).toBeGreaterThan(70);expect(RESOURCE_HOMES).toHaveLength(7);
});
