import {describe,it,expect,vi} from "vitest";
vi.mock("server-only",()=>({}));
vi.mock("@/lib/db",()=>({databaseConfigured:()=>true,sql:()=>Object.assign(async()=>[],{unsafe:async()=>[]})}));
vi.mock("@/lib/ask/openai",()=>({aiConfigured:()=>true,embed:vi.fn(),MODELS:{answer:()=>"test",rerank:()=>"test"},respond:vi.fn(),respondStream:vi.fn()}));
import {staffDirections} from "../lib/ask/staff-directions";
import {ask} from "../lib/ask/ask";
import {askCitationHref} from "../lib/ask/citation-href";
describe("Staff directions follow the controls and program guide",()=>{
 it("separates the County and Provider views and reads years as columns",async()=>{
  const r=await ask("Where can I compare employment and earnings by county in Employment First? I need the figures.");
  expect(r.answer).toContain("fiscal-year columns");
  expect(r.citations.map(askCitationHref).join(" ")).toContain("source=employment-first-data-dashboards");
  expect(r.citations.map(askCitationHref).join(" ")).toContain("source=employment-first-dashboard-guide");
 });
 it("keeps review of a proposed grant change on the agency guidance",async()=>{
  const r=await ask("What should I check before recommending a change to a behavioral health grant?");
  expect(r.answer).toContain("unmet demand");
  expect(r.citations.map(askCitationHref)).toEqual(["/dsd-operations?work=bha#work"]);
 });
 it.each(["Where was the highest income by county for Employment First?","What do we check before changing grant eligibility?","What should we check for a federal change to the behavioral health grant?","What should we check when changing a housing grant?","How much did someone earn by county in Employment First?"])("leaves unrelated decisions to retrieval",q=>expect(staffDirections(q)).toBeUndefined());
});