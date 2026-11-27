import { describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import type postgres from "postgres";
import { WORKPLACE_METADATA,validateWorkplaceMetadata,writeAuthoredMetadata } from "../scripts/kb/workplace-metadata";
import { ORIGIN_RECONCILIATION_SQL,GENERATED_AREAS_DELETE_SQL } from "../scripts/workforce/metadata-policy";
import { pilotContent,pilotId,pilotSlug,pilotBody } from "../lib/workplace/pilot-content";
const schema=`create table resources(id uuid primary key,slug text,title text,kind text,parent_id uuid,collection_id text,block_id text,topic_id text,competency_id text,audience text[],origin_unit text);
create table resource_areas(resource_id uuid,area_id text,primary key(resource_id,area_id));
create table resource_competencies(resource_id uuid,competency_id text);
create table resource_job_families(resource_id uuid,job_family_id text,written_for boolean);`;
describe("Authored Workplace classification survives generated reloads",()=>{
 it("keeps provenance, complete topics, canonical home, intended audiences and explicit areas",async()=>{
  const db=new PGlite();
  try{
   await db.exec(schema);
   await db.exec(readFileSync(new URL("../supabase/migrations/0016_authored_resource_metadata.sql",import.meta.url),"utf8"));
   await db.exec(readFileSync(new URL("../supabase/migrations/0016_authored_resource_metadata.sql",import.meta.url),"utf8"));
   const id="00000000-d5d3-4000-8000-000000000001",row=WORKPLACE_METADATA.find(r=>r.slug==='workplace-project-define-access-problem')!;
   await db.query(`insert into resources(id,slug,title,kind,collection_id,topic_id,competency_id,audience,origin_unit) values($1,$2,'Define the access problem before choosing a fix','job_aid','staff-library',$3,'equity-analysis',array['all-staff'],null)`,[id,row.slug,row.topics[0]]);
   const adapter={unsafe:async(query:string,params:unknown[]=[]) => (await db.query(query,params)).rows} as unknown as Pick<postgres.Sql,"unsafe">;
   await writeAuthoredMetadata(adapter,id,row);await writeAuthoredMetadata(adapter,id,row);
   await db.exec(ORIGIN_RECONCILIATION_SQL);
   await db.query("insert into resource_areas(resource_id,area_id,mapping_source) values($1,'adsa','generated')",[id]);
   await db.exec(GENERATED_AREAS_DELETE_SQL);
   const classified=(await db.query<{primary_home:string;topic_tags:string[];audience_tags:string[]}>("select * from resource_catalog_classification")).rows[0];
   expect(classified.primary_home).toBe('workplace');expect(classified.topic_tags).toEqual(expect.arrayContaining(row.topics));
   expect((await db.query("select origin_unit from resources")).rows[0]).toEqual({origin_unit:'dsd'});
   expect((await db.query("select area_id,mapping_source from resource_areas")).rows).toEqual([{area_id:'dsd',mapping_source:'authored'}]);
   await expect(writeAuthoredMetadata(adapter,id,{...row,home:'leadership'})).rejects.toThrow('Review authored metadata');
   await db.query("insert into resources(id,slug,title,kind,audience) values('00000000-0000-4000-8000-000000000002','reference','Community directory','reading',array['Teams'])");
   await db.exec(ORIGIN_RECONCILIATION_SQL);
   expect((await db.query("select origin_unit from resources where slug='reference'")).rows[0]).toEqual({origin_unit:null});
   const audience=(await db.query<{tags:string[]}>("select catalog_audience_tags($1,array['All staff','Leaders','Technology partners']) tags",[id])).rows[0].tags;
   expect(audience).toEqual(expect.arrayContaining(['all-staff','executive','managers','supervisors','technology-partners']));
  }finally{await db.close();}
 });
 it("validates controlled topic identifiers and unique slugs before publishing",()=>{
  expect(validateWorkplaceMetadata()).toHaveLength(33);
  expect(()=>validateWorkplaceMetadata([{...WORKPLACE_METADATA[0],topics:['invented-topic']}])).toThrow('Unknown controlled topic');
  expect(()=>validateWorkplaceMetadata([{...WORKPLACE_METADATA[0],audience:['invented-role']}])).toThrow('Unknown intended audience');
  expect(()=>validateWorkplaceMetadata([WORKPLACE_METADATA[0],WORKPLACE_METADATA[0]])).toThrow('Duplicate authored metadata');
 });
 it("publishes stable pilot identities with complete source limitations and practice content",()=>{
  expect(new Set(pilotContent.pilots.map(pilotSlug)).size).toBe(3);
  for(const [index,item] of pilotContent.pilots.entries()){
   expect(pilotId(index)).toMatch(/^00000000-d5d2-4000-8000-00000000000[123]$/);
   const body=pilotBody(item);expect(body).toContain('Full books were not read');expect(body).toContain('Practice scenario');
   for(const book of item.books)expect(body).toContain(`/r/${book.resource_slug}`);
  }
 });
});
