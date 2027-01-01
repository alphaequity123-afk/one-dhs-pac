import {describe,it,expect,vi} from "vitest";
vi.mock("server-only",()=>({}));
vi.mock("@/lib/db",()=>({databaseConfigured:()=>true,sql:()=>Object.assign(async()=>[],{unsafe:async()=>[]})}));
vi.mock("@/lib/ask/openai",()=>({aiConfigured:()=>false,embed:vi.fn(),MODELS:{answer:()=>"test",rerank:()=>"test"},respond:vi.fn(),respondStream:vi.fn()}));
import {GET} from "@/app/api/search/route";
import {decisions,decisionUrl} from "@/lib/program/action";
import {pathways} from "@/lib/ask/pathways";
import {agency,officeUrl,byId,offices,practice} from "@/lib/program/agency";
import {bestBets} from "@/lib/search/best-bets";
const search=async(q:string)=>(await (await GET(new Request("http://localhost/api/search?q="+encodeURIComponent(q)))).json()).results.map((v:{href:string})=>v.href);
describe("Find any program or situation",()=>{
 it('advertises the index in both applications',()=>{
  for(const app of ["dsd","dhs"] as const)for(const term of ["87 program areas","program directory","12 working situations"])expect(bestBets(term,app).some(v=>v.href==="/work/programs")).toBe(true)
 });
 it('opens every program and situation directly in global search',async()=>{
  expect(decisions.length).toBe(12);expect(pathways.length).toBe(87);
  for(const p of pathways)expect((await search(p.name))[0],p.name).toBe("/dsd-operations?program="+p.id+"#program");
  for(const d of decisions)expect((await search(d.title))[0],d.title).toBe(decisionUrl(d.id));
 },60000);
 it('surfaces the directory when searching for a grant, service or operational function',async()=>{
  for(const p of agency.slice(87))expect((await search(p.name))[0],p.name).toBe(officeUrl(p.id));
  for(const t of practice)expect(t.method&&t.evidence,t.question).toBeDefined();
  for(const d of decisions)expect(offices[byId.get(d.program)!.unit]).toBeDefined();
 },60000);
});
