/** Paired synthetic evaluation. No staff conversations, production questions or attachments are read. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { SYNTHETIC_CASES, compareEvaluations, type EvaluationAnswer, type EvaluationPair } from '../../lib/quality/evaluation.ts';
const args=process.argv.slice(2);const arg=(name:string)=>args[args.indexOf(name)+1];
if(!args.includes('--baseline')||!args.includes('--candidate'))throw new Error('Use --baseline https://current-app --candidate https://test-app [--output output/quality-evaluation.json].');
const baseline=new URL(arg('--baseline')).origin;const candidate=new URL(arg('--candidate')).origin;
if(![baseline,candidate].every(url=>url.startsWith('https://')||/^http:\/\/(localhost|127\.0\.0\.1)(:|$)/.test(url)))throw new Error('Use HTTPS application endpoints, or local development servers.');
const output=args.includes('--output')?arg('--output'):'output/quality-evaluation.json';
async function answer(base:string,test:typeof SYNTHETIC_CASES[number]):Promise<EvaluationAnswer> {
  const start=performance.now();let first:number|null=null;let pending='';let result:EvaluationAnswer={answer:'',citations:[],firstTextMs:null,totalMs:0};
  try {
    const response=await fetch(base+'/api/ask',{method:'POST',headers:{'content-type':'application/json',accept:'application/x-ndjson',...(test.family?{cookie:`job-family=${test.family}`}:{})},body:JSON.stringify({question:test.question,history:test.history??[]}),signal:AbortSignal.timeout(90000)});
    if(!response.ok||!response.body)throw new Error(`HTTP ${response.status}`);
    const decoder=new TextDecoder();
    for await(const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
      pending+=decoder.decode(chunk,{stream:true});let at:number;
      while((at=pending.indexOf('\n'))>=0){const line=pending.slice(0,at);pending=pending.slice(at+1);if(!line.trim())continue;const event=JSON.parse(line);
        if(event.type==='text'&&event.delta?.trim()&&first===null)first=Math.round(performance.now()-start);
        if(event.type==='error')throw new Error(String(event.error));
        if(event.type==='done')result={answer:String(event.answer??''),citations:event.citations??[],invalidRefs:event.timings?.invalid_refs??0,firstTextMs:first,totalMs:0};
      }
    }
  }catch(error){result.error=error instanceof Error?error.message:String(error);}
  return {...result,firstTextMs:first,totalMs:Math.round(performance.now()-start)};
}
const results:EvaluationPair[]=[];mkdirSync('output',{recursive:true});
for(const [index,test] of SYNTHETIC_CASES.entries()) {
  // Alternate arm order to reduce systematic warm-up/order bias; keep concurrency bounded.
  const first=await answer(index%2?candidate:baseline,test);const second=await answer(index%2?baseline:candidate,test);
  results.push({...test,baseline:index%2?second:first,candidate:index%2?first:second});
  writeFileSync(output,JSON.stringify({suiteVersion:'2026-11-26.v1',syntheticOnly:true,createdAt:new Date().toISOString(),baseline,candidate,summary:compareEvaluations(results,baseline===candidate),results},null,2));
  console.log(`${index+1}/${SYNTHETIC_CASES.length} ${test.id}`);
}
console.log(JSON.stringify(compareEvaluations(results,baseline===candidate),null,2));
