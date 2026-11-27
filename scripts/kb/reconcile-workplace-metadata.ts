/** Read-only preview by default. Apply only after reviewing the listed metadata changes. */
import postgres from "postgres";
import { validateWorkplaceMetadata, writeAuthoredMetadata } from "./workplace-metadata.ts";
const url=process.env.DATABASE_URL;if(!url)throw Error("DATABASE_URL required");
const db=postgres(url,{max:1,prepare:false,onnotice:()=>{},ssl:/localhost|127\.0\.0\.1|host=\/tmp|\.railway\.internal|sslmode=disable/.test(url)?false:'require'});
try{
 const rows=validateWorkplaceMetadata();
 const found=await db<Array<{id:string;slug:string;status:string}>>`select r.id,r.slug,r.status,r.origin_unit,m.primary_home,m.topic_ids,m.intended_audience from resources r left join resource_authored_metadata m on m.resource_id=r.id where r.slug=any(${rows.map(r=>r.slug)})`;
 const bySlug=new Map(found.map(r=>[r.slug,r]));
 const missing=rows.filter(r=>!bySlug.has(r.slug)).map(r=>r.slug);
 console.log(JSON.stringify({mode:process.argv.includes("--apply")?"apply":"preview",metadata:rows,current:found,missing}));
 if(process.argv.includes("--apply")){
  if(missing.length)throw Error("Publish missing canonical pilot resources before applying metadata.");
  await db.begin(async tx=>{for(const row of rows)await writeAuthoredMetadata(tx,bySlug.get(row.slug)!.id,row);});
  console.log(JSON.stringify({applied:rows.length}));
 }
}finally{await db.end();}
