import {describe,expect,it,vi} from "vitest";
vi.mock("server-only",()=>({}));
import {practiceMatches} from "@/lib/ask/guidance";
import {quickWork} from "@/lib/search/connected";
import {askCitationHref} from "@/lib/ask/citation-href";
import {answerFromPassages} from "@/lib/ask/compose";
describe("Specific staff decisions",()=>{
 it.each([
 ["Who decides where I live under Olmstead?","home-choice"],
 ["What if my provider is ending support next week?","provider-exit"],
 ["Who is the employer in the CFSS agency model?","cfss-models"],
 ["Does the Employment First dashboard prove competitive integrated employment?","employment-definition"],
 ["CLAS and interpreting for a family","clas-interpreting"],
 ["Where can a job applicant request an accommodation?","workplace-access"],
 ["How do I deal with conflict between team members?","staff-conflict"],
 ["How can I see bias in my leadership style?","leadership-review"],
 ["What is the history of Rondo?","rondo"],
 ["How should a facilitator plan a Hmong community meeting?","hmong-meeting"],
 ["What to review in a mental health grant proposal?","grant-change"],
 ["Are managed care directories accurate about appointments?","directory-access"]
 ])("%s",(q,id)=>{
 const r=practiceMatches(q);
 expect(r.map(x=>x.slug)).toEqual(["agency-practice-"+id]);
 expect(askCitationHref(r[0])).toBe(r[0].sourceUrl);
 expect(quickWork(q)[0].href).toBe(r[0].sourceUrl);
 });
 it.each(["When did DHS end Housing Stabilization Services?","Can a provider terminate a service contract?","Who qualifies for the CFSS budget model?","What percentage of Employment First workers have competitive employers in Clay County?","How do I report discrimination by a supervisor?"])("defers unrelated questions to normal retrieval: %s",q=>{expect(practiceMatches(q)).toEqual([])});
 it("preserves a statutory section and decimals inside an excerpt",()=>{
 const reply=answerFromPassages([{n:1,passageId:1,slug:"sample",title:"Test",heading:"Sample",content:"Check the reference to Minnesota Statutes 256B.85 in this section. The reported proportion in this example was 72.81 percent.",parentTitle:null,sourceUrl:null}]);
 expect(reply.text).toContain("256B.85");expect(reply.text).toContain("72.81 percent");
 });
});
