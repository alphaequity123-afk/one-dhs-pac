import {expect,it} from "vitest";
import mapping from "@/app/work/equity-data/goal-sources.json";
import sources from "@/data/program/equity-sources.json";
import {goals} from "@/data/equity-toolkit/equity-goals.json";
it("maps all evidence and only known evidence to each work goal",()=>{
 expect(mapping.length).toBe(6);
 expect(new Set(mapping.flat())).toEqual(new Set(sources.map(s=>s.id)));
 goals.forEach((g,i)=>{expect(g.number).toBe(i+1);expect(mapping[i].length).toBeGreaterThan(0)});
});

import connections from "@/app/work/equity-data/connections.json";
it("connects every added source in both directions and provides one request per goal",()=>{
 const linked:Record<string,string>=connections.pair;
 expect(connections.fields.length).toBe(goals.length);
 expect(Object.keys(connections.guide)).toHaveLength(10);
 for(const [id,other] of Object.entries(linked)){
  expect(sources.some(r=>r.id===id)).toBe(true);
  expect(linked[other]).toBe(id);
 }
});
