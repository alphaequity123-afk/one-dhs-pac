import "server-only";
import { createHash } from "node:crypto";
import { qualityDb as sql } from "./db";
import { repairedSourceUrl } from "../kb/external-link-repairs";
import policy from "../../data/editorial/external-link-repairs.json";
import sourceRegister from "../../data/editorial/external-source-register.json";
import { checkPublicSource, sourceUrl } from "./public-source";
import { STRUCTURAL_CHECKS, EXACT_DUPLICATES, SEMANTIC_DUPLICATES } from "./checks";
import { shouldReopen, type FindingInput, type FindingState } from "./model";

const hash=(text:string)=>createHash("sha256").update(text).digest("hex");
export async function recordFinding(input: FindingInput) {
  const db=sql(); const serialized=JSON.stringify(input.evidence);const evidence=JSON.parse(serialized);const digest=hash(JSON.stringify(input.evidenceIdentity??input.evidence));
  await db.begin(async tx=>{
    await tx`insert into quality_findings(fingerprint,kind,priority,resource_id,title,recommendation,evidence,evidence_hash)
      values(${input.fingerprint},${input.kind},${input.priority},${input.resourceId??null},${input.title},${input.recommendation},${db.json(evidence)},${digest})
      on conflict(fingerprint) do nothing`;
    const [previous]=await tx<Array<{id:string;state:FindingState;evidence_hash:string}>>`select id,state,evidence_hash from quality_findings where fingerprint=${input.fingerprint} for update`;
    const reopen=shouldReopen(previous.state,previous.evidence_hash,digest);
    await tx`update quality_findings set last_seen=now(),title=${input.title},recommendation=${input.recommendation},
      evidence=${db.json(evidence)},evidence_hash=${digest},state=${reopen?"open":previous.state},priority=${input.priority} where id=${previous.id}`;
    if(reopen) await tx`insert into quality_decisions(finding_id,action,actor,note,evidence) values(${previous.id},'reopened','quality-check','The issue persists after resolution, or dismissed evidence has changed.',${db.json(evidence)})`;
  });
}

export async function runQualityChecks(trigger: string, force=false) {
  const db=sql();const started=Date.now();
  const [lease]=await db<Array<{lease_token:string;semantic_cursor:string;structural_cursor:number}>>`update quality_settings set lease_token=gen_random_uuid(),lease_until=now()+interval '10 minutes'
    where id=true and enabled and (lease_until is null or lease_until<now()) and (${force} or next_run_at<=now()) returning lease_token,semantic_cursor,structural_cursor`;
  if(!lease) return {ran:false,reason:"Checks are paused, not due, or already running."};
  await db`update quality_runs set status='failed',completed_at=now(),summary='{"message":"The previous inspection was interrupted. A new run can resume checking without changing resources."}'::jsonb where status='running' and started_at<now()-interval '10 minutes'`;
  const [run]=await db<Array<{id:string}>>`insert into quality_runs(status,trigger) values('running',${trigger}) returning id`;
  let findings=0;let checked=0;
  try {
    // Keep expensive inspection in a read-only transaction with a statement limit; no Ask request waits on it.
    const structural=await db.begin('read only',async tx=>{
      await tx`set local statement_timeout='20s'`;
      return tx.unsafe<Array<{id:string;slug:string;title:string;kind:string;detail:string}>>(STRUCTURAL_CHECKS,[lease.structural_cursor]);
    });
    await db`update quality_settings set structural_cursor=${structural.length===250?lease.structural_cursor+250:0} where id=true and lease_token=${lease.lease_token}`;
    for(const row of structural) { await recordFinding({fingerprint:`${row.kind}:${row.id}`,kind:row.kind,priority:row.kind==='missing_classification'?2:1,resourceId:row.id,title:`Review ${row.title}`,recommendation:row.detail,evidence:{slug:row.slug,check:row.kind,detail:row.detail}});findings++; }
    const exact=await db.unsafe<Array<{digest:string;kind:string;resources:Array<{id:string;slug:string;title:string}>}>>(EXACT_DUPLICATES);
    for(const row of exact) {await recordFinding({fingerprint:`exact:${row.digest}:${row.kind}`,kind:'duplicate',priority:2,resourceId:row.resources[0].id,title:'Identical resource text needs review',recommendation:'Compare purpose, attribution, audiences and incoming links. Choose a canonical resource only after reviewing dependencies; preserve useful variants and existing URLs.',evidence:{method:'normalized body equality',resources:row.resources}});findings++;}
    const semantic=await db.begin('read only',async tx=>{await tx`set local statement_timeout='15s'`;return tx.unsafe<Array<{cursor:string;a_id:string;a_slug:string;a_title:string;b_id:string;b_slug:string;b_title:string;similarity:number}>>(SEMANTIC_DUPLICATES,[Number(lease.semantic_cursor)]);});
    for(const row of semantic) {const pair=[row.a_id,row.b_id].sort();await recordFinding({fingerprint:`semantic:${pair.join(':')}`,kind:'similarity',priority:3,resourceId:row.a_id,title:'Related resources may overlap',recommendation:'Inspect both complete readings. Similar opening passages can be intentional; similarity is not evidence that either resource should be removed.',evidence:{method:'first-passage cosine similarity',similarity:row.similarity,resources:[{id:row.a_id,slug:row.a_slug,title:row.a_title},{id:row.b_id,slug:row.b_slug,title:row.b_title}]}});findings++;}
    // Advance even when the sample contains no similar pairs.
    const [cursor]=await db<Array<{id:string|null}>>`select max(id)::text as id from (select p.id from passages p join resources r on r.id=p.resource_id where p.id>${lease.semantic_cursor} and p.ordinal=0 and p.embedding is not null and r.status='published' and r.parent_id is null order by p.id limit 30) sample`;
    await db`update quality_settings set semantic_cursor=${cursor.id??'0'} where id=true and lease_token=${lease.lease_token}`;
    // Seed maintained sources plus catalog source fields. A URL being registered does not certify it as current.
    const catalog=await db<Array<{id:string;source_url:string}>>`select id,source_url from resources where status='published' and source_url like 'http%' order by id limit 12000`;
    const targets=new Map<string,string|null>(policy.redirects.map(x=>[x.to,null]));
    for(const raw of sourceRegister){const href=repairedSourceUrl(raw);if(href)targets.set(href,null);}
    for(const row of catalog) {const href=repairedSourceUrl(row.source_url);if(href)targets.set(href,row.id);}
    const normalized=new Map<string,string|null>();
    for(const [raw,id] of targets) {try {const url=sourceUrl(raw).href;normalized.set(url,id??normalized.get(url)??null);}catch{/* Unsupported source fields are not fetched. */}}
    const seeds=Array.from(normalized,([url,resource_id])=>({url,resource_id}));
    for(let offset=0;offset<seeds.length;offset+=500) await db`insert into quality_sources ${db(seeds.slice(offset,offset+500),'url','resource_id')} on conflict(url) do update set active=true`;
    await db`update quality_sources set active=false where active and not(url=any(${seeds.map(x=>x.url)}::text[]))`;
    const due=await db<Array<{url:string;resource_id:string|null;fingerprint:string|null;consecutive_missing:number}>>`select url,resource_id,fingerprint,consecutive_missing from (select *,row_number() over(partition by split_part(url,'/',3) order by next_check_at,url) as host_rank from quality_sources where active and next_check_at<=now()) candidates where host_rank<=4 order by next_check_at,url limit 48`;
    const inspect=async(source:typeof due[number])=>{
      const result=await checkPublicSource(source.url);checked++;
      const missing=result.classification==='missing'?source.consecutive_missing+1:0;
      await db`update quality_sources set checked_at=now(),next_check_at=now()+${result.classification==='available'?'7 days':'1 day'}::interval,
        classification=${result.classification},status_code=${result.status},final_url=${result.finalUrl},fingerprint=${result.fingerprint??source.fingerprint},consecutive_missing=${missing},details=${db.json(result)} where url=${source.url}`;
      if(missing>=2 || result.fingerprint && source.fingerprint && result.fingerprint!==source.fingerprint) {
        const kind=missing>=2?'broken_source':'source_changed';
        await recordFinding({fingerprint:`${kind}:${hash(source.url)}`,kind,priority:missing>=2?1:2,resourceId:source.resource_id,title:missing>=2?'Publisher source is repeatedly unavailable':'Publisher content may have changed',recommendation:missing>=2?'Verify the original and a specific replacement before retiring a click target. Keep attribution and useful content.':'Compare the source with the current application reading. A changed sample or version header is a review signal, not proof that guidance is incorrect.',evidence:{url:source.url,...result,consecutiveMissing:missing},evidenceIdentity:{url:source.url,classification:result.classification,status:result.status,finalUrl:result.finalUrl,fingerprint:result.fingerprint}});findings++;
      }
    };
    for(let offset=0;offset<due.length;offset+=4)await Promise.all(due.slice(offset,offset+4).map(inspect));
    const feedback=await db<Array<{unit:string;context:string;target:string;category:string;submissions:number}>>`select unit,context,target,category,sum(submissions)::int as submissions from quality_feedback where day>=current_date-30 and category<>'helpful' group by 1,2,3,4 having sum(submissions)>=3 order by sum(submissions) desc limit 30`;
    for(const row of feedback) {await recordFinding({fingerprint:`feedback:${row.unit}:${row.context}:${row.target}:${row.category}`,kind:'staff_feedback',priority:2,title:'Staff feedback suggests a review',recommendation:'Inspect the resource or test the reported Ask behavior. Counts are submissions, not unique people, and do not establish a factual error or staff performance.',evidence:{...row,windowDays:30}});findings++;}
    await db`delete from quality_feedback where day<current_date-365`;
    // Anonymous page counts are kept for 25 months, long enough to compare with the baseline at 12 and 24 months.
    await db`delete from page_visits where month<(date_trunc('month',current_date)-interval '25 months')::date`;
    await db`delete from page_pulse where month<(date_trunc('month',current_date)-interval '25 months')::date`;
    const summary={findingsObserved:findings,sourcesChecked:checked,durationMs:Date.now()-started,structuralLimit:250,semanticSample:30,sourceLimit:48,sourceConcurrency:4,paidModelCalls:0};
    await db`update quality_runs set status='completed',completed_at=now(),summary=${db.json(summary)} where id=${run.id}`;
    return {ran:true,id:run.id,...summary};
  } catch(error) {
    await db`update quality_runs set status='failed',completed_at=now(),summary=${db.json({message:'A quality check did not complete. Application resources were not changed.',durationMs:Date.now()-started})} where id=${run.id}`;
    throw error;
  } finally {await db`update quality_settings set lease_until=null,lease_token=null,next_run_at=now()+interval '1 hour' where id=true and lease_token=${lease.lease_token}`;}
}
