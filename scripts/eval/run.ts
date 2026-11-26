/** Synthetic live acceptance checks; never captures staff conversations. */
import { JOB_FAMILIES } from "../../lib/workforce/matrix.ts";
import { mkdirSync, writeFileSync } from "node:fs";
const base = process.env.ASK_EVAL_BASE || "https://dsd-web-production-3080eb48.up.railway.app";
const questions: Record<string,string> = {
 executive:"What should I consider before approving a long-term service change?",
 managers:"How can I turn employee survey findings into a practical team improvement plan?",
 supervisors:"How can I respond constructively when a staff member disagrees in a team meeting?",
 "policy-program":"How can I include affected people while drafting a service change?",
 "licensing-integrity":"How can I distinguish an observation from an inference in an investigation summary?",
 "eligibility-public":"How can I explain a service process to someone who needs an interpreter?",
 "data-research":"A rate rose from 20 percent to 25 percent. How should I describe the change without claiming causation?",
 "finance-contracts":"What accessibility questions should I consider when preparing a procurement?",
 "enterprise-services":"I work in communications. How can I make a public notice clearer?",
 "admin-support":"How can I organize an accessible meeting and ask about access needs?",
 "technology-partners":"How should I test a new online form for keyboard and screen-reader access with program staff?"
};
const cases: Array<{id:string;family:string;question:string;history:Array<{question:string;answer:string}>}> = JOB_FAMILIES.map(f=>({id:f.id,family:f.id,question:questions[f.id],history:[] as {question:string;answer:string}[]}));
cases.push({id:"no-role-brief",family:"",question:"In one sentence, what is a spreadsheet pivot table?",history:[]});
cases.push({id:"cross-role-depth",family:"technology-partners",question:"Give me a detailed step-by-step plan for a voluntary staff listening session, including follow-through.",history:[]});
cases.push({id:"topic-change",family:"admin-support",question:"New topic: briefly explain how a spreadsheet pivot table works.",history:[{question:"When is formal equity analysis required?",answer:"Check the applicable policy conditions."}]});
cases.push({id:"unknown-schedule",family:"",question:"What exact time is the next Amplify Equity meeting?",history:[]});
const results=[];
for(const c of cases){
 const start=performance.now();let first:number|null=null;let pending="";let done:any=null;let error="";
 try{
  const response=await fetch(base+"/api/ask",{method:"POST",headers:{"content-type":"application/json",accept:"application/x-ndjson",...(c.family?{cookie:`job-family=${c.family}`}:{})},body:JSON.stringify({question:c.question,history:c.history}),signal:AbortSignal.timeout(120000)});
  if(!response.ok||!response.body)throw new Error(`HTTP ${response.status}`);
  const decoder=new TextDecoder();
  for await(const chunk of response.body as unknown as AsyncIterable<Uint8Array>){pending+=decoder.decode(chunk,{stream:true});let at;
   while((at=pending.indexOf("\n"))>=0){const line=pending.slice(0,at);pending=pending.slice(at+1);if(!line.trim())continue;const e=JSON.parse(line);
    if(e.type==="text"&&e.delta?.trim()&&first===null)first=Math.round(performance.now()-start);
    if(e.type==="done")done=e;if(e.type==="error")error=e.error;
   }
  }
 }catch(e){error=String(e);}
 const structuralPass=Boolean(done?.answer?.trim())&&!error&&(done?.timings?.invalid_refs??0)===0;
 results.push({...c,first_text_ms:first,total_ms:Math.round(performance.now()-start),structuralPass,error,result:done,words:done?.answer?.split(/\s+/).length??0});
 mkdirSync("output",{recursive:true});writeFileSync("output/ask-live-evaluation.json",JSON.stringify({base,checkedAt:new Date().toISOString(),note:"Synthetic cases. Structural pass does not establish factual accuracy; review answers and source support separately.",results},null,2));
 console.log(c.id,structuralPass?"STRUCTURAL PASS":"FAIL",first,results.at(-1)?.words);
}
if(results.some(r=>!r.structuralPass))process.exitCode=1;
