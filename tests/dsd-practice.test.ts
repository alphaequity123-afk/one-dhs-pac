import { afterEach, describe, expect, it, vi } from "vitest";
import { guides, guideFor, matchingGuides } from "../lib/dsd-practice/guides";
import { sources } from "../lib/dsd-practice/sources";
import { practiceResource, practiceEvidence } from "../lib/dsd-practice/resources";
import { reviseResource, revisedEvidence, hasResourceRevision } from "../lib/dsd-practice/resource-revisions";
import { serviceDesignLessons } from "../lib/dsd-practice/service-design-lessons";
import { practiceRoutes } from "../lib/dsd-practice/legacy-routes";
afterEach(()=>vi.unstubAllEnvs());
describe("DSD learning and source connections",()=>{
 it("keeps revised service-design lessons and Ask evidence consistent without changing other units",()=>{
  vi.stubEnv("PAC_UNIT","dsd");
  for(const slug of Object.keys(serviceDesignLessons)) {
   const original={slug,title:"Original",summary:"Original",body:"Original"};
   const result=reviseResource(original);
   expect(hasResourceRevision(slug)).toBe(true);
   expect(result.body).toContain("Sources and scope");
   expect(revisedEvidence({slug,title:"Old",content:"Old passage",heading:"Old"}).content).toBe(result.body);
   expect(original.body).toBe("Original");
  }
  vi.stubEnv("PAC_UNIT","dhs");
  for(const slug of Object.keys(serviceDesignLessons)) expect(hasResourceRevision(slug)).toBe(false);
 });
 it("connects every guide and legacy practice route to usable content and verified source records",()=>{
  expect(new Set(guides.map(g=>g.id)).size).toBe(guides.length);
  for(const guide of guides){ expect(guide.choices.length).toBe(3); for(const id of guide.sources){expect(sources[id]).toBeDefined();expect(new URL(sources[id].url).protocol).toBe("https:");} }
  for(let i=1;i<=13;i++){const target=practiceRoutes[`gp-${i}`];expect(target.startsWith("/")||guides.some(g=>g.id===target)).toBe(true);}
 });
 it("keeps state hiring and employment support distinct",()=>{
  expect(guideFor("Connect 700 application")?.id).toBe("connect-700");
  expect(guideFor("Employment First and benefits")?.id).toBe("employment-first");
  expect(matchingGuides("Connect 700").map(g=>g.id)).toContain("connect-700");
  expect(guideFor("qzx unrelated")?.id).toBeUndefined();
 });
 it("makes guide downloads and Ask evidence use the same locally authored material",()=>{
  vi.stubEnv("PAC_UNIT","dsd");
  for(const guide of guides){const r=practiceResource(`dsd-practice-${guide.id}`)!;expect(r.body).toContain(guide.scenario);expect(r.body).toContain(guide.output);expect(r.body).toContain(sources[guide.sources[0]].url);}
  expect(practiceEvidence("Connect 700 application")[0].content).toContain("before");
  expect(practiceResource("dsd-practice-nonexistent")).toBeUndefined();
 });
 it("revises the flagged lesson without mutating its original record or another unit",()=>{
  const original={slug:"ipe-13-program-service-design--writing-impact-on-people-into-the-charter",title:"Original title",summary:"Original summary",body:"Original body"};
  vi.stubEnv("PAC_UNIT","dsd");const revised=reviseResource(original);expect(revised.body).toContain("screen-reader");expect(original.body).toBe("Original body");
  vi.stubEnv("PAC_UNIT","dhs");expect(reviseResource(original)).toBe(original);expect(practiceResource("dsd-practice-connect-700")?.slug).toBe("dsd-practice-connect-700");expect(practiceEvidence("Connect 700")).toEqual([]);
 });
});
