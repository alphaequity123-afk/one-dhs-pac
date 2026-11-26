import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { STRUCTURAL_CHECKS, EXACT_DUPLICATES } from '../lib/quality/checks';
let db:PGlite;
beforeAll(async()=>{
  db=new PGlite();
  await db.exec(`create table resources(id uuid primary key,slug text,title text,body text,kind text,parent_id uuid,status text);
    create table passages(id bigint,resource_id uuid,embedding text,ordinal integer);
    create view resource_catalog_classification as select id as resource_id,'workplace'::text as primary_home,array['practice']::text[] as topic_tags,array['all-staff']::text[] as audience_tags from resources where parent_id is null;`);
  await db.exec(readFileSync(new URL('../supabase/migrations/0014_quality_improvement.sql',import.meta.url),'utf8'));
},30000);
afterAll(async()=>{await db?.close();});
describe('quality database behavior',()=>{
  it('keeps feedback aggregate-only and restricts categories',async()=>{
    const columns=await db.query<{column_name:string}>("select column_name from information_schema.columns where table_name='quality_feedback'");
    expect(columns.rows.map(x=>x.column_name).sort()).toEqual(['category','context','day','submissions','target','unit']);
    await expect(db.query("insert into quality_feedback(unit,context,target,category) values('dsd','ask','ask','employee_score')")).rejects.toThrow();
  });
  it('allows only one active shared worker lease',async()=>{
    const claim="update quality_settings set lease_until=now()+interval '10 minutes',lease_token=gen_random_uuid() where id=true and enabled and (lease_until is null or lease_until<now()) returning lease_token";
    expect((await db.query(claim)).rows).toHaveLength(1);expect((await db.query(claim)).rows).toHaveLength(0);
    await db.exec("update quality_settings set enabled=false,lease_until=null");expect((await db.query(claim)).rows).toHaveLength(0);
  });
  it('finds missing index entries and identical bodies while preserving child classifications',async()=>{
    const a='00000000-0000-4000-8000-000000000001',b='00000000-0000-4000-8000-000000000002',child='00000000-0000-4000-8000-000000000003';const body='Practical service guidance. '.repeat(30);
    await db.query("insert into resources values($1,'first','First',$4,'reading',null,'published'),($2,'second','Second',upper($4),'reading',null,'published'),($3,'child','Child','A short child.','reading',$1,'published')",[a,b,child,body]);
    const health=await db.query<{kind:string;slug:string}>(STRUCTURAL_CHECKS,[0]);expect(health.rows.filter(x=>x.kind==='missing_index')).toHaveLength(2);expect(health.rows.some(x=>x.kind==='missing_classification')).toBe(false);
    const duplicates=await db.query<{resources:unknown[]}>(EXACT_DUPLICATES);expect(duplicates.rows).toHaveLength(1);expect(duplicates.rows[0].resources).toHaveLength(2);
    expect((await db.query('select * from resources')).rows).toHaveLength(3);
  });
});
