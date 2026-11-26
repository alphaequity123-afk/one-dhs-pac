import { z } from "zod";
import { compareEvaluations, SYNTHETIC_CASES } from "./evaluation";
const endpoint=z.string().url().max(300).refine(value=>{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password;},'Use public HTTPS application endpoints.');
const answer=z.object({answer:z.string().max(20000),firstTextMs:z.number().nonnegative().nullable(),totalMs:z.number().nonnegative(),citations:z.array(z.object({n:z.number().int().positive(),slug:z.string().max(200)})).max(40),error:z.string().max(500).optional(),invalidRefs:z.number().int().nonnegative().optional()});
const schema=z.object({suiteVersion:z.literal('2026-11-26.v1'),syntheticOnly:z.literal(true),baseline:endpoint,candidate:endpoint,results:z.array(z.object({id:z.string(),family:z.string(),question:z.string(),baseline:answer,candidate:answer})).length(SYNTHETIC_CASES.length)});
export function parseEvaluation(input:unknown) {
  const data=schema.parse(input);const seen=new Set<string>();
  const results=data.results.map(row=>{const test=SYNTHETIC_CASES.find(t=>t.id===row.id);if(!test||seen.has(row.id)||test.question!==row.question||test.family!==row.family)throw new Error('The report must use the complete, unchanged synthetic test suite.');seen.add(row.id);return {...test,baseline:row.baseline,candidate:row.candidate};});
  return {...data,results,summary:compareEvaluations(results,new URL(data.baseline).origin===new URL(data.candidate).origin)};
}
