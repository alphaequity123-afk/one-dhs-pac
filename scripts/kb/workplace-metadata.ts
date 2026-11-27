import type postgres from "postgres";
import project from "../../lib/workplace/project-practice.json" with { type: "json" };
import pilot from "../../lib/workplace/practice-pilot.json" with { type: "json" };
import workplace from "../../data/workplace/topic-resources.json" with { type: "json" };
import topics from "../../data/discovery/topics.json" with { type: "json" };
export type AuthoredMetadata = { slug:string; origin:string|null; home:string|null; topics:string[]; audience:string[]; areas:string[] };
const familyLeaders = ["executive","managers","supervisors"];
export const WORKPLACE_METADATA:AuthoredMetadata[] = [
 ...project.tools.map(t=>({slug:`workplace-project-${t.id}`,origin:"dsd",home:"workplace",topics:t.topic_ids,audience:["all-staff"],areas:["dsd"]})),
 ...pilot.pilots.map(t=>({slug:`workplace-explore-${t.id}`,origin:"dsd",home:"workplace",topics:t.topic_ids,audience:["all-staff"],areas:["dsd"]})),
 {slug:"workplace-water-reflection",origin:"dsd",home:"workplace",topics:["what-an-inclusive-team-culture-is"],audience:["all-staff",...familyLeaders,"technology-partners"],areas:["dsd"]},
 ...workplace.filter(t=>t.audience==="Leaders").map(t=>({slug:t.slug,origin:null,home:null,topics:[],audience:familyLeaders,areas:[]})),
];
export function validateWorkplaceMetadata(rows=WORKPLACE_METADATA) {
 const known=new Set(topics.map(t=>t.id)),seen=new Set<string>();
 const audiences=new Set(["all-staff","executive","managers","supervisors","policy-program","licensing-integrity","eligibility-public","data-research","finance-contracts","enterprise-services","admin-support","technology-partners"]);
 for(const row of rows){
  if(seen.has(row.slug))throw Error(`Duplicate authored metadata: ${row.slug}`);seen.add(row.slug);
  for(const audience of row.audience)if(!audiences.has(audience))throw Error(`Unknown intended audience: ${audience}`);
  for(const topic of row.topics)if(!known.has(topic))throw Error(`Unknown controlled topic: ${topic}`);
 }
 return rows;
}
/** Refuse to replace later authored metadata. This does not edit resource text or publication state. */
export async function writeAuthoredMetadata(db:Pick<postgres.Sql,"unsafe">, id:string, row:AuthoredMetadata) {
 await db.unsafe("select id from resources where id=$1::uuid for update",[id]);
 const existing=await db.unsafe("select origin_unit,primary_home,topic_ids,intended_audience from resource_authored_metadata where resource_id=$1::uuid",[id]);
 if(existing.length){
  const old=existing[0];
  const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
  if(old.origin_unit!==row.origin||old.primary_home!==row.home||!same(old.topic_ids,row.topics)||!same(old.intended_audience,row.audience))throw Error(`Review authored metadata before replacing ${row.slug}`);
 }else{
  await db.unsafe(`insert into resource_authored_metadata(resource_id,origin_unit,primary_home,topic_ids,intended_audience)
   values($1::uuid,$2,$3,array(select jsonb_array_elements_text(($4::text)::jsonb)),array(select jsonb_array_elements_text(($5::text)::jsonb)))`,[id,row.origin,row.home,JSON.stringify(row.topics),JSON.stringify(row.audience)]);
 }
 if(row.origin)await db.unsafe("update resources set origin_unit=$2 where id=$1::uuid",[id,row.origin]);
 for(const area of row.areas)await db.unsafe("insert into resource_areas(resource_id,area_id,mapping_source) values($1::uuid,$2,'authored') on conflict(resource_id,area_id) do update set mapping_source='authored'",[id,area]);
}
