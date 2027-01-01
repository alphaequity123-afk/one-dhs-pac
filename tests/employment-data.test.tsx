import { expect,it,describe } from "vitest";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import index from "@/data/program/employment-index.json";
import { statewide, employmentId } from "@/lib/program/employment-first";
import { browserReview } from "@/lib/program/browser-review";
import { evidence,metricEvidence } from "@/lib/program/evidence";
import SourceReview from "@/app/work/equity-data/source-review";
import Page from "@/app/work/equity-data/page";

type Series = Record<string, [(number|string)[], (number|string)[]|null]>;
const load=(file:string):Record<string,Series>=>JSON.parse(readFileSync("public/data/employment-first/"+file,"utf8"));
describe("Employment First in One DHS",()=>{
 it("keeps every income row and preserves absent employer rows",()=>{
  for(const scope of ["County","Provider"] as const){
   const section=index[scope];
   const records=Object.assign({},...Array.from(new Set(Object.values(section.locations)),load)) as Record<string,Series>;
   expect(new Set(Object.keys(records))).toEqual(new Set(section.names));
   const pairs=Object.values(records).flatMap(r=>Object.values(r));
   expect(pairs.length).toBe(section.counts[0]);
   expect(pairs.filter(v=>v[1]).length).toBe(section.counts[1]);
   expect(pairs.every(([a,b])=>a.length===9&&(b===null||b.length===7))).toBe(true);
   expect(pairs.some(([a])=>a.includes("Not Available")&&a.includes("<6"))).toBe(true);
   expect(section.total).toBe(3570);
   expect(section.wages.some(([,v])=>v==="<10")).toBe(true);
   expect(section.wages.length).toBe(scope==="County"?87:59);
   const all=records[section.names[0]];
   for(const [i,row] of statewide.entries()){
    const [earn,employer]=all[i];
    expect([earn[0],earn[1],earn[3],earn[5],earn[7]]).toEqual([row.total,row.working,row.atLeast600,row.below600,row.none]);
    expect([employer![0],employer![1],employer![3]]).toEqual([row.working,row.competitive,row.provider]);
    expect(employer!.slice(5).map(v=>Math.round(Number(v)))).toEqual([row.competitiveMean,row.providerMean]);
   }
  }
 });
 it("matches independent county and provider examples without filling in missing counts",()=>{
  expect(load(index.County.locations.Hennepin).Hennepin[2][0].slice(0,2)).toEqual([20350,5342]);
  expect(load(index.Provider.locations["4 ABC HOME CARE SERVICES"])["4 ABC HOME CARE SERVICES"][2]).toEqual([["Not Available",0,0,0,"Not Available",0,"Not Available","<6","Not Available"],null]);
  expect(index.County.wages.find(([n])=>n==="Ramsey County")?.[1]).toBe(189);
  expect(index.Provider.wages.find(([n])=>n==="Wacosa")?.[1]).toBe(279);
 });
 it("serves the comparison, reports, official map and four original downloads at the linked entry",async()=>{
  const out=renderToStaticMarkup(await Page({searchParams:Promise.resolve({source:employmentId})}));
  for(const term of ["81,852","28,025","34.2%","3,570","17,954","$1,261","14(c)","Live DHS dashboard","public.tableau.com","County or Tribal agency","Statewide","Age group"])expect(out).toContain(term);
  expect(out.match(/\.xlsx/g)).toHaveLength(4);
  for(const q of ["Employment First data dashboards","14(c) wage reports","subminimum wages"]) {
   const [p]=metricEvidence(q); expect(p.slug).toBe("agency-metric-"+employmentId); expect(p.content).toContain("3,570");
  }
 });
 it("tracks all 28 original browser outcomes separately from the automated checks",()=>{
  const rows=evidence.filter(r=>r.access==="Automated check limited");
  expect(rows).toHaveLength(28);
  expect(rows.filter(r=>browserReview(r.id)?.opened)).toHaveLength(25);
  expect(rows.filter(r=>browserReview(r.id)?.opened===false)).toHaveLength(3);
  const page=renderToStaticMarkup(<SourceReview/>);
  expect(page.match(/target="_blank"/g)).toHaveLength(28);
  for(const row of rows)expect(page).toContain(row.url.replaceAll("&","&amp;"));
  expect(page).toContain("25 opened without a sign-in prompt");
 });
});
