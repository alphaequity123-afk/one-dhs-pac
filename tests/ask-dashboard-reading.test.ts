import {describe,it,expect,vi} from "vitest";
vi.mock("server-only",()=>({}));
vi.mock("@/lib/db",()=>({databaseConfigured:()=>true,sql:()=>Object.assign(async()=>[],{unsafe:async()=>[]})}));
vi.mock("@/lib/ask/openai",()=>({aiConfigured:()=>true,embed:vi.fn(),MODELS:{answer:()=>"test",rerank:()=>"test"},respond:vi.fn(),respondStream:vi.fn()}));
import {ask} from "../lib/ask/ask";
import {dashboardReading,practiceDefinitions} from "../lib/ask/dashboard-reading";
import {askCitationHref} from "../lib/ask/citation-href";
const path="/work/equity-data", title="Data and dashboards";
const focus="Employment First data dashboards. People with earnings. FY 2022 34.5% 25,501 of 73,833 FY 2024 34.2% 28,025 of 81,852";
const question="Why did the number rise but the percentage fall here? What should we check next?";
describe("Saved dashboard evidence",()=>{
  it("uses the displayed statewide numerators and denominators and points to their exact source",()=>{
    const answer=dashboardReading(question,{path,title,focus})!;
    for (const part of ["2,524","34.5%","34.2%","81,852","90 days"]) expect(answer.answer).toContain(part);
    expect(askCitationHref(answer.citations[0])).toContain("source=employment-first-data-dashboards");
  });
  it("distinguishes the paid service claim from earnings and job quality",()=>{
    const answer=dashboardReading("Do those figures prove everyone with earnings has a competitive integrated job?",{path,title,focus})!;
    expect(answer.answer).toContain("paid service claim puts someone in the group");
    expect(answer.answer).toContain("cannot establish");
    expect(dashboardReading("What unemployment rate is shown here?",{path,title,focus})?.answer).toContain("does not show");
  });
  it("does not transfer statewide earnings to another filter or a different question",()=>{
    for(const test of [{path:"/library",focus},{path,focus:"A county result"},{path,focus:focus.replace("34.2%","22%")}])expect(dashboardReading(question,{title,...test})).toBeUndefined();
    for(const q of ["What about Clay County here?","What was the rate here in 2016?","What changed here in 2023?","How do I request an interpreter?"])expect(dashboardReading(q,{path,title,focus})).toBeUndefined();
  });
  it("cites MnCHOICES only for the expanded yearly figures",()=>{
    const intro="What the MnCHOICES dashboard counts",q="I opened the numbers by year. Give me the two figures now and say who is missing.";
    expect(dashboardReading(q,{path,title,focus:intro})).toBeUndefined();
    const r=dashboardReading(q,{path,title,focus:intro+" 2024 11,853 56.7% 2025 19,762 54.8%"})!;
    expect(askCitationHref(r.citations[0])).toContain("topic=completion");
    expect(r.answer).toContain("still waiting");
  });
});
describe("Program definitions",()=>{
  it("distinguishes an employer category from the conditions of a job",()=>{
    const r=practiceDefinitions("What does Employment First count as competitive integrated employment?")!;
    expect(r.answer).toContain("comparable pay");
    expect(askCitationHref(r.citations[1])).toContain("dol.gov/");
  });
  it("distinguishes ending support from ending the person's tenancy or a state program",()=>{
    const r=practiceDefinitions("What can staff do when a housing provider proposes to terminate services?")!;
    expect(r.answer).toContain("person’s tenancy");
    expect(askCitationHref(r.citations[0])).toContain("245D.10");
    expect(practiceDefinitions("What can we do about Housing Stabilization Services program closure?")).toBeUndefined();
    expect(practiceDefinitions("How should staff handle an appeal deadline when a provider terminates services?")).toBeUndefined();
  });
});
describe("Staff answers through Ask",()=>{
  it("opens the evidence for the current task",async()=>{
    const rows=[
      ["An HCBS service was authorized but never started. What should a case manager check?",undefined,"provider"],
      ["Using this page, which link should I use for interpreters and translation, and which for accessible documents?",{path:"/community-briefs",title:"Communities",text:"Language access"},"#digital"],
      ["What does Employment First count as competitive integrated employment?",undefined,"dol.gov/"],
      ["What can staff do when a housing provider proposes to terminate services?",undefined,"245D.10"],
      ["Explain why the number rose but the percentage went down here. Give both percentages and the difference in people. What should I check next?",{path,title,focus},"source=employment-first"],
      ["Do those figures prove every person with earnings has a competitive integrated job? Explain.",{path,title,focus},"dol.gov/"],
    ] as const;
    for(const [question,screen,href] of rows){
      const result=await ask(question,[],undefined,{screen});
      expect(result.citations.map(askCitationHref).join(" "),question).toContain(href);
    }
  });
});
describe("Employment First chart before and after disclosure",()=>{
 const saved="Employment First data dashboards Are more people earning money from work? In the programs shown, 2,524 more people earned money from work in fiscal year 2024 than in 2022. The number of people served grew faster, so the share with earnings slipped from 34.5% to 34.2%. Saved figures";
 const description=" Employment and earnings for FY 2022–2024 by county, Tribal agency, provider, program and age.";
 const jobs="Do those figures prove every person with earnings has a competitive integrated job? Explain.";
 it.each([saved,saved+description])("grounds only the visible summary",async text=>{
    const answer=await ask(question,[],undefined,{screen:{path,title,focus:text,text}});
    expect(answer.answer).toContain("2,524");
    expect(answer.answer).toContain("34.5% to 34.2%");
    expect(answer.answer+answer.citations[0].excerpt).not.toMatch(/73,833|81,852|25,501|28,025/);
    const follow=await ask(jobs,[{question,answer:answer.answer}],undefined,{screen:{path,title,focus:text,text}});
    expect(follow.answer).toContain("Only people with reported earnings");
    expect(follow.answer).not.toContain("28,025");
    expect(follow.citations.map(askCitationHref).join(" ")).toContain("dol.gov/");
 });
 it("uses the opened table even when other available views are described",()=>{
    const result=dashboardReading(question,{path,title,focus:saved+" "+focus+description})!;
    expect(result.answer).toContain("81,852");
    for(const text of [saved.replace("34.2%","37.8%"),saved+" Live dashboard",saved+" selected county",saved.replace("2,524","1,000")]){
      expect(dashboardReading(question,{path,title,focus:text})).toBeUndefined();
    }
 });
});
