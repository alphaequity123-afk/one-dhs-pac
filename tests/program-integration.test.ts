import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { situations } from "../app/situations";
import cases from "../components/brief-cases.json";
import { questionPairs } from "../components/brief-questions";
import series from "../data/adsa-series.json";

describe("One DSD program integration",()=>{
 it("keeps a distinct conversation for each brief",()=>{
  expect(Object.keys(cases)).toHaveLength(42);
  expect(Object.keys(questionPairs).sort()).toEqual(Object.keys(cases).sort());
  const prompts=Object.values(questionPairs).flat();
  expect(new Set(prompts).size).toBe(84);
  for(const line of prompts) expect(line).toMatch(/\?$/);
 });
 it("preserves six practical choices with a consequence and a way to follow up",()=>{
  expect(new Set(situations.map(s=>s.id)).size).toBe(6);
  for (const s of situations) {
    expect(s.fields).toHaveLength(3);
    expect(s.options).toHaveLength(2);
    expect(s.ask).toMatch(/\?$/);
    for (const [label,feedback] of s.options) {
      expect(label.length).toBeGreaterThan(10);
      expect(feedback.length).toBeGreaterThan(25);
    }
  }
 });
 it("keeps the examples off unrelated pages and excludes notes from the Ask link",()=>{
   const read=(name:string)=>readFileSync("app/"+name,"utf8");
   expect(read("layout.tsx")).not.toMatch(/RelatedPractice|practice\.js|Workshop/);
   expect(read("workshop.tsx")).toContain("encodeURIComponent(s.ask)");
   expect(read("workshop.tsx")).not.toMatch(/localStorage|sessionStorage|fetch\(/);
   expect(read("dsd-home.tsx").match(/<Workshop/g)).toHaveLength(1);
 });
 it("makes the overview and all six ADSA videos portable with the application",()=>{
    expect(series.films).toHaveLength(7);
    for(const film of series.films)for(const name of ["captions.vtt","transcript.txt","video.mp4"]){
      expect(readFileSync("public"+film.media+"/"+name).length).toBeGreaterThan(name==="video.mp4"?100000:100);
    }
 });
});