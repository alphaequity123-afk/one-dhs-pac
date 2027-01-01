import {it,expect,vi} from "vitest";
vi.mock("server-only",()=>({}));
import {retrievalQuestion} from "@/lib/ask/response-shape";
import {metricEvidence} from "@/lib/program/evidence";
import {counties,groups} from "@/lib/program/ltss";
it("audits all five county and four group changes against the actual local citation selector",()=>{
 const rows:{kind:string;first:string;next:string;expected:string;actual:string|undefined;ok:boolean}[]=[];
 const prompt=(name:string,who:string)=>"What share of "+who.toLowerCase()+" in "+name+" County received HCBS in FY 2024?";
 function check(kind:string,first:string,next:string,k:string,i:number){
  const query=retrievalQuestion(next,first),result=metricEvidence(query)[0],actual=result?.slug;
  const expected="agency-ltss-outcomes-"+k+(i?"-"+i:"");
  rows.push({kind,first,next,expected,actual,ok:actual===expected});
 }
 for(const c of counties)for(const [i,w] of groups.entries()){
  const prior=prompt(c.name,w);
  check("standalone","",prior,c.key,i);
  for(const d of counties)if(d!==c)check("county",prior,"What about "+d.name+" County for the same group and year?",d.key,i);
  for(const [j,v] of groups.entries())if(i!==j)check("group",prior,"What about "+v.toLowerCase()+" in the same county and year?",c.key,j);
 }
 const classes=["standalone","county","group"].map(kind=>({kind,n:rows.filter(x=>x.kind===kind).length,correct:rows.filter(x=>x.kind===kind&&x.ok).length}));
 expect(classes.map(x=>x.correct)).toEqual([20,80,60]);
 expect(rows).toHaveLength(160);
});
