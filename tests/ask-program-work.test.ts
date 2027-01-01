import {describe,it,expect,vi} from "vitest";
vi.mock("server-only",()=>({}));
vi.mock("@/lib/db",()=>({databaseConfigured:()=>true,sql:()=>Object.assign(async()=>[],{unsafe:async()=>[]})}));
vi.mock("@/lib/ask/openai",()=>({aiConfigured:()=>false,embed:vi.fn(),MODELS:{answer:()=>"test",rerank:()=>"test"},respond:vi.fn(),respondStream:vi.fn()}));
import {agency,offices,byId,browseAgency,agencyEvidence,officeUrl,workUrl,practice,draft,chosenWork,posts,handoffs} from '@/lib/program/agency';
import {workRequest,roleActions} from "@/lib/program/action";
import {askCitationHref} from "@/lib/ask/citation-href";
import {canonicalHref} from "@/lib/ask/canonical-sources";
import {ask} from "@/lib/ask/ask";
import {retrieve} from "@/lib/ask/retrieve";
import {JOB_FAMILIES} from "@/lib/workforce/matrix";
describe('Agency directory and applied work',()=>{
 it('resolves every title and connection to the correct program page and evidence',()=>{
 expect(agency.length).toBe(303);
 for(const x of agency){
  expect(browseAgency(x.name)[0]?.id,x.name).toBe(x.id);
  const p=agencyEvidence(x.name)[0];
  expect(askCitationHref(p),x.name).toEqual(officeUrl(x.id));
  expect(canonicalHref(p.slug),x.name).toEqual(officeUrl(x.id));
  expect(p.content).toContain(offices[x.unit].lead);
  for(const k of x.related)expect(byId.has(k),k).toBeTruthy();
  expect(practice.some(q=>q.p.id===x.route),x.route).toBeTruthy();
  x.refs.forEach(url=>expect(new URL(url).protocol).toMatch(/^https?:$/));
 }
 },30000);
 it('finds each work area, staff position and transfer',()=>{
 for(const u of Object.values(offices))expect(browseAgency(u.unit).some(z=>offices[z.unit].unit===u.unit),u.unit).toBeTruthy();
 for(const p of posts)expect(agencyEvidence(p.title).some(t=>t.title===p.title),p.title).toBeTruthy();
 for(const t of handoffs)expect(agencyEvidence(t.name)[0]?.title,t.name).toBe(t.name);
 });
 it('keeps all decisions together with their roles, suggested tool, evidence and outcome',async()=>{
  expect(practice.length).toBe(224);
  for(const q of practice){
   for(const f of JOB_FAMILIES){
    const text=draft(q,f.title);
    const selected=chosenWork(text);
    expect(selected?.q,q.question).toEqual(q);
    expect(selected?.role?.id).toBe(f.id);
   }
   const text=draft(q,'');
   const request=workRequest(text,"managers")!;
   const hit=request.primary[0];
   expect(hit.content,q.question).toContain(roleActions.managers);
   expect(hit.content).toContain(q.example.measure);
   expect(hit.content).toContain(q.method.product);
   expect(hit.sourceUrl).toBe(q.evidence.refs[0].url);
   expect(askCitationHref(hit)).toBe(workUrl(q.p.id,q.i));
   expect((await retrieve(text)).passages[0].slug).toBe(hit.slug);
   expect(chosenWork(text+" edited")).toBeUndefined();
  }
 },35000);
 it("returns a usable answer with no model for ordinary questions and applied work",async()=>{
   for(const [term,want] of [["Who administers Moving Home Minnesota?","Fund Accountant"],["Who oversees the Office of Strategy and Solutions?","Chief Strategy Officer"],["When did the CADI waiver start?","1987"],["Who oversees TEFRA?","July 1, 2023"],["Who administers Housing Stabilization Services?","October 31, 2025"]]){
     const a=await ask(term,[],undefined,{family:"managers"});
     expect(a.answer,term+" "+a.answer.slice(0,160)).toContain(want);
   }
   for(const id of ['managed-care','strategy-performance','cfss']){
    const q=practice.find(t=>t.p.id===id)!;
    const a=await ask(draft(q),[],undefined,{family:"supervisors"});
    expect(a.answer,id).toContain(q.method.product);
    expect(a.answer,id).toContain(roleActions.supervisors);
   }
 },30000)
});
