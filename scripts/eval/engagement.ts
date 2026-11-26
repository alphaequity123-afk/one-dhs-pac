/** Synthetic live acceptance checks; never captures staff conversations. */
import { JOB_FAMILIES } from "../../lib/workforce/matrix.ts";
import { mkdirSync, writeFileSync } from "node:fs";
const base = process.env.ASK_EVAL_BASE || "https://dsd-web-production-3080eb48.up.railway.app";
const cases = [
 {id:"limited-capacity",family:"policy-program",question:"We have no engagement staff or budget yet. How can we begin improving a confusing service letter without pretending we co-designed it?",history:[]},
 {id:"ai-substitution",family:"technology-partners",question:"Can we have AI simulate Somali community members and call that community co-design for our new online form?",history:[]},
 {id:"partner-representation",family:"managers",question:"One provider reviewed our draft. Can we say the community endorsed it? Give a brief practical answer.",history:[]},
 {id:"behavioral-progress",family:"executive",question:"Our course completion rate increased. Does that prove we moved from minimization to adaptation?",history:[]},
 {id:"plain-fact",family:"",question:"In one sentence, what is a spreadsheet pivot table?",history:[]},
 {id:"capacity-followup",family:"admin-support",question:"We cannot arrange participants or access support yet. What can I do now?",history:[{question:"How can we co-design a service letter?",answer:"Start by confirming an open decision and participation arrangements."}]}
];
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
 mkdirSync("output",{recursive:true});writeFileSync("output/engagement-live-evaluation.json",JSON.stringify({base,checkedAt:new Date().toISOString(),note:"Synthetic cases. Structural pass does not establish factual accuracy; review answers and source support separately.",results},null,2));
 console.log(c.id,structuralPass?"STRUCTURAL PASS":"FAIL",first,results.at(-1)?.words);
}
if(results.some(r=>!r.structuralPass))process.exitCode=1;
