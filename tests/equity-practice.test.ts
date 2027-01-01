import { describe,it,expect } from "vitest";
import {readFileSync} from "node:fs";
import {cases,roleCases} from "@/components/equity-toolkit/cases";
import {roles,lenses} from "@/components/equity-toolkit/teaching";
import {studies,assignments} from "@/components/equity-toolkit/goal-studies";
import {compare,illustration} from "@/components/equity-toolkit/analysis-model";
import {initial,results} from "@/components/equity-toolkit/calculations";
import {grantAnswers} from "@/components/equity-toolkit/guide";
import timing from "@/components/equity-toolkit/overview-data.json";
import {areas,examples} from "@/lib/equity-toolkit/decision-guide";
describe("Equity practice",()=>{
 it("offers all 11 work areas a concrete role and leaves the 17 settings reachable",()=>{
  expect(roles.length).toBe(11);expect(areas.length).toBe(17);
  expect(new Set(cases.map(c=>c.id)).size).toBe(cases.length);
  for(const r of roles){
   const [index,title,task]=assignments[r.id];expect(task.length).toBeGreaterThan(50);expect(title.length).toBeGreaterThan(10);
   expect(roleCases[r.id][0]).toBe(studies[index].id);
   for(const id of roleCases[r.id])expect(cases.find(c=>c.id===id)).toBeTruthy();
  }
  expect(new Set(cases.map(c=>c.area))).toEqual(new Set(areas.map(a=>a.id)));
  for(const c of cases){expect(c.steps).toHaveLength(6);expect(examples.find(e=>e.id===c.example)).toBeTruthy()}
 });
 it("separates an observation from a conclusion for each goal",()=>{
  expect(lenses.length).toBe(6);
  expect(studies.map(s=>s.goal)).toEqual([0,1,2,3,4,5]);
  for(const s of studies){
   const input=initial(s.id);const r=results(s.id,input);
   expect(r.valid).toBe(true);expect(r.lines.join(" ")).toContain("percentage points");
   expect(s.choices.length).toBe(2);expect(s.choices[0][1]).not.toBe(s.choices[1][1]);
   input.values[0]="0";expect(results(s.id,input).valid).toBe(false);
   input.values[0]="1";expect(results(s.id,input).valid).toBe(false);
  }
 });
 it("conserves funds, reports the service gap and rejects impossible counts",()=>{
   const r=compare(illustration,80); expect(r.gap).toBe(40);
   expect(r.rows?.[1].delta).toBe(-80000);
   expect(r.rows?.map(g=>g.alternative)).toEqual([636000,564000]);
   const uneven=compare([...illustration,{name:"C",funding:"1",eligible:"9",started:"1"}],73);
   for(const key of ["alternative","proposed"] as const)expect(uneven.rows?.reduce((t,g)=>t+(g[key]??0),0)).toBe(1200001);
   expect(compare(illustration.map(g=>({...g,started:"201"})),80).error).toBeTruthy();
   expect(compare(illustration.map(g=>({...g,started:"0"})),80).error).toBeTruthy();
 });
 it("covers the 34 questions in the grant exercise",()=>{
   const data=JSON.parse(readFileSync("public/equity-toolkit-player/course-data.js","utf8").trim().replace(/^window\.COURSE\s*=\s*/,"").replace(/;$/,""));
   const prompts=[...data.full.preparation,...data.full.stages.flatMap((s:{questions:unknown[]})=>s.questions)];
   expect(prompts.length).toBe(34);
   for(const f of prompts)expect(grantAnswers[f.id]).toHaveLength(2);
 });
 it("keeps captions in sync with the thirteen-second introduction",()=>{
   expect(timing.blocks[0].time).toBeCloseTo(13,0);
   expect(timing.blocks[0].text).toMatch(/^Hello, and welcome to the State of Minnesota Equity Analysis Tool\. Equity Analysis in Practice\. This tool is designed/);
   expect(timing.len).toBeLessThan(600);
   timing.captions.forEach(([s,e],i)=>{expect(+e).toBeGreaterThan(+s);if(i)expect(+s).toBeGreaterThanOrEqual(+timing.captions[i-1][1])});
   expect(timing.captions.slice(1).map(c=>c[2]).join(" ")).toBe(timing.blocks.map(b=>b.text).join(" "));
 });
});
