"use client";
import {studies} from "./goal-studies";
import {useState} from "react";
import {compare,illustration,money,pct,type Group} from "./analysis-model";

type Result={valid:boolean;lines:string[]};
type Spec={labels:string[];starting:number[];calc:(n:number[])=>Result};
const valid=(...lines:string[]):Result=>({valid:true,lines});
const invalid=(msg:string):Result=>({valid:false,lines:[msg]});
const asPct=(a:number,b:number)=>pct(a/b*100)+"%";
const specs:Record<string,Spec>={
 grants:{labels:["Prior grantees who started","Prior grantees who finished","First-time prospects who started","First-time prospects who finished"],starting:[20,18,20,6],calc:([a,b,c,d])=>{
 if(!a||!c||b>a||d>c)return invalid("Both groups need at least one start. Completions cannot exceed starts.");
 return valid("Application completion was "+asPct(b,a)+" for prior grantees and "+asPct(d,c)+" for first-time prospects. The absolute gap is "+pct(Math.abs(b/a-d/c)*100)+" percentage points.",
 (c-d)+" first-time prospects stopped before completing the draft. The prior-award rule would exclude the "+d+" who finished. Removing that rule would let those "+d+" proceed to other checks.",
 "Test the difference between changing a file and changing a rule. Set first-time completions equal to starts. Does the rule still exclude anyone?");}},
 budget:{labels:["Completed sessions","Additional unmet requests","Base cost per session ($)","Sessions requiring an evening premium","Extra cost per evening session ($)"],starting:[800,120,75,100,15],calc:([a,b,c,d,e])=>{
 if(!c||a+b===0||d>a+b)return invalid("Check the base rate, total demand and evening sessions. Evening sessions are a subset of total demand.");
 return valid("Recorded cost at the base rate is "+money(a*c)+". Total documented demand is "+(a+b)+" sessions. "+asPct(a,a+b)+" of requests were filled.",
 "Funding the unmet requests at the same rate would add "+money(b*c)+". A premium on "+d+" sessions adds "+money(d*e)+".",
 "Scenario estimate "+money((a+b)*c+d*e)+". Difference from the recorded base "+money(b*c+d*e)+". Verify the evening price and reconcile duplicate requests before using this estimate.");}},
 contracts:{labels:["Weekly delivery cost ($)","Weeks before payment","Provider’s available operating cash ($)"],starting:[12000,8,48000],calc:([a,b,c])=>{
 if(!a)return invalid("Enter a positive weekly cost.");return valid("Cash needed before payment is "+money(a*b)+". The provider could cover "+pct(c/a)+" weeks.","The projected cash shortfall is "+money(Math.max(0,a*b-c))+". Test a different interval and ask which payment terms are permitted.");}},
 legislation:{labels:["Closures reviewed","Later confirmed eligible","Confirmed ineligible"],starting:[100,60,15],calc:([a,b,c])=>{
 if(!a||b+c>a)return invalid("Use a positive sample and count each reviewed closure once.");
 return valid("Of the reviewed files, "+asPct(b,a)+" were later confirmed eligible and "+asPct(c,a)+" were confirmed ineligible.",(a-b-c)+" remain unresolved. The sample does not establish statewide savings. Check how the files were selected and price appeals and re-entry.");}},
 other:{labels:["Applications at site A","Incomplete at A","Applications at site B","Incomplete at B"],starting:[400,40,60,18],calc:([a,b,c,d])=>!a||!c||b>a||d>c?invalid("Check both denominators and incomplete counts."):valid("Site A has "+asPct(b,a)+" incomplete. Site B has "+asPct(d,c)+". The absolute gap is "+pct(Math.abs(b/a-d/c)*100)+" percentage points.","Compare the counts with the rates. Check case definitions, follow-up time and who never entered either denominator.")}
};
for(const study of studies){
 const [x,y]=study.groups;
 specs[study.id]={labels:[x,"Of those, "+study.metric,y,"Of those, "+study.metric],starting:study.counts,calc:([a,b,c,d])=>{
  if(!a||!c||b>a||d>c)return invalid("Give each group a positive total. Successes cannot exceed that group’s total.");
  const gap=Math.abs(b/a-d/c)*100;
  return valid(x+" · "+b+" of "+a+" ("+asPct(b,a)+")",y+" · "+d+" of "+c+" ("+asPct(d,c)+")",
   "Together, "+(b+d)+" of "+(a+c)+" ("+asPct(b+d,a+c)+"). The gap is "+pct(gap)+" percentage points.",
   (b/a===d/c?"The rates match. Check whether both groups are getting a useful result.":"The lower rate is in the group “"+(b/a<d/c?x:y)+"”. Ask who is missing from these figures before explaining why."),
   "A comparison can flag a difference. It cannot establish a cause. "+study.verify);
 }};
}
export type Inputs={values:string[];groups:Group[];retained:number};
export function initial(id:string):Inputs{return {values:specs[id]?.starting.map(String)??[],groups:illustration.map(g=>({...g})),retained:80};}
export const hasCalc=(id:string)=>id==="ltss"||!!specs[id];
export function results(id:string,data:Inputs):Result{
 if(id==="ltss"){
  const r=compare(data.groups,data.retained);
  if(!r.rows)return invalid(r.error);
  return valid("Budget "+money(r.budget)+". Alternative keeps "+data.retained+"% in current proportions and assigns the rest by the number without recorded starts.",
   ...r.rows.map(g=>g.name+" — "+g.started+" of "+g.eligible+" ("+pct(g.rate)+"%) started. Current "+money(g.funding)+". Proposal "+money(g.proposed)+" (change "+money(g.delta)+"). Alternative "+(g.alternative===null?"unavailable":money(g.alternative))+"."),
   ...r.findings);
 }
 const spec=specs[id];if(!spec)return valid();
 if(data.values.some(x=>!/^\d{1,7}$/.test(x)))return invalid("Enter a whole number from 0 to 9,999,999 in each field. Leave out commas and currency symbols.");
 return spec.calc(data.values.map(Number));
}
export function Calculation({id,data,change}:{id:string;data:Inputs;change:(d:Inputs)=>void}){
 const spec=specs[id],out=results(id,data);
 const row=compare(data.groups,data.retained);
 const labels:Record<keyof Group,string>={name:"Group label",eligible:"Authorizations",started:"Starts in 30 days",funding:"Current funds ($)"};
 return <section className="ea-calc" aria-labelledby="figures">
  <h3 id="figures">Test the figures</h3>
  <p>Change a figure to see what changes in the recommendation. Use invented numbers. The worked answers keep the original figures for comparison.</p>
  {id==="ltss"?<>
   <p>Use separate groups from the same period. Count unique people whose authorization is at least 30 days old. A missing start could represent a delay, a personal choice or incomplete records.</p>
   {data.groups.map((g,i)=><fieldset key={i}><legend>Group {i+1}</legend><div className="ea-grid">{(Object.keys(labels) as (keyof Group)[]).map(k=><label key={k}>{labels[k]}
   <input inputMode={k==="name"?"text":"numeric"} maxLength={k==="name"?28:13} value={g[k]} onChange={e=>change({...data,groups:data.groups.map((v,j)=>i===j?{...v,[k]:e.target.value}:v)})}/></label>)}</div></fieldset>)}
   <div className="ea-row">{data.groups.length<8&&<button type="button" onClick={()=>change({...data,groups:[...data.groups,{name:"Region "+String.fromCharCode(65+data.groups.length),eligible:"",started:"",funding:""}]})}>Add a group</button>}
   {data.groups.length>2&&<button type="button" onClick={()=>change({...data,groups:data.groups.slice(0,-1)})}>Remove last group</button>}</div>
   <p>The proposal distributes funds by recorded starts. The alternative holds a portion in current proportions and divides the rest by each group’s share of people without a recorded start.</p>
   <label>Share kept in current proportions ({data.retained}%)<input type="range" min={0} max={100} step={5} value={data.retained} onChange={e=>change({...data,retained:Number(e.target.value)})}/></label>
   {row.rows&&<div className="ea-table" role="region" aria-label="Compare funding by group" tabIndex={0}><table><caption>Same total budget of {money(row.budget)}</caption>
    <thead><tr>{["Group","Start rate","Current","Proposal","Change","Alternative"].map(x=><th scope="col" key={x}>{x}</th>)}</tr></thead>
    <tbody>{row.rows.map(g=><tr key={g.name}><th scope="row">{g.name}</th><td>{pct(g.rate)}%</td><td>{money(g.funding)}</td><td>{money(g.proposed)}</td><td>{money(g.delta)}</td><td>{g.alternative===null?"Unavailable":money(g.alternative)}</td></tr>)}</tbody></table></div>}
  </>:<div className="ea-grid">{spec.labels.map((label,i)=><label key={i}>{label}<input inputMode="numeric" maxLength={7} value={data.values[i]} onChange={e=>change({...data,values:data.values.map((v,j)=>j===i?e.target.value:v)})}/></label>)}</div>}
  <div role="status" aria-atomic="true" className="ea-live">{out.lines.slice(id==="ltss"&&out.valid?data.groups.length+1:0).map((line,i)=><p key={i}>{line}</p>)}</div>
  <button type="button" onClick={()=>change(initial(id))}>Restore the example figures</button>
 </section>;
}
