import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {PGlite} from '@electric-sql/pglite';
const context=vi.hoisted(()=>({tag:null as any}));
vi.mock('server-only',()=>({}));
vi.mock('@/lib/db',()=>({sql:()=>context.tag,databaseConfigured:()=>true}));
vi.mock('@/lib/ask/openai',()=>({aiConfigured:()=>false,embed:vi.fn()}));
import {getPublishedResource,dependents} from '../lib/kb/resources';
import {namedPracticeEvidence} from '../lib/workplace/named-practice-evidence';
import {practiceCards} from '../lib/workplace/practice-cards';
import {discoverySources} from '../lib/discovery/sources';
import {resolveSourceRecords} from '../lib/discovery/source-state';
import project from '../lib/workplace/project-practice.json';
import {projectPracticeBody} from '../lib/workplace/project-practice-body';
import {projectPracticeSlug} from '../lib/workplace/project-practice-evidence';
let db:PGlite;
function adapter(parts:TemplateStringsArray,...values:any[]):any {
 const fragment={parts,values};
 return {...fragment,then:(resolve:any,reject:any)=>{
  const args:any[]=[];
  const compile=(item:any):string=>item.parts.reduce((text:string,part:string,index:number)=>text+part+(index<item.values.length?(item.values[index]?.parts?compile(item.values[index]):`$${args.push(item.values[index])}`):''),'');
  return db.query(compile(fragment),args).then(result=>result.rows).then(resolve,reject);
 }};
}
beforeEach(async()=>{
 db=new PGlite();context.tag=adapter;
 await db.exec(`create table resources(id text primary key,slug text,title text,summary text default '',body text default '',kind text default 'job_aid',collection_id text,parent_id text,tier text,topic_id text,outcome_area_id text,audience text[] default '{}',source_url text,source_name text,status text,updated_at timestamptz default now(),legacy_id text,legacy_href text,origin_unit text,position int);
 create table collections(id text,title text);create table outcome_areas(id text,title text);
 create table resource_links(from_id text,to_id text,kind text);`);
});
afterEach(async()=>{await db.close();vi.unstubAllEnvs();});
describe('canonical publication and discovery lifecycle against isolated PostgreSQL',()=>{
 it('uses owner edits in reading, named evidence and practice cards, and hides unpublished seeded tools',async()=>{
  const tool=project.tools[0],slug=projectPracticeSlug(tool.id);
  await db.query(`insert into resources(id,slug,title,summary,body,status) values('tool',$1,$2,$3,$4,'published')`,[slug,tool.title,tool.purpose,projectPracticeBody(tool)]);
  expect((await practiceCards([tool],t=>projectPracticeSlug(t.id),projectPracticeBody)).cards[0].unchanged).toBe(true);
  await db.query(`update resources set body=$1 where id='tool'`,['Owner-reviewed revised practice.']);
  expect((await getPublishedResource(slug))?.body).toBe('Owner-reviewed revised practice.');
  expect((await namedPracticeEvidence(context.tag,tool.title))?.[0].content).toBe('Owner-reviewed revised practice.');
  expect((await practiceCards([tool],t=>projectPracticeSlug(t.id),projectPracticeBody)).cards[0].unchanged).toBe(false);
  await db.exec(`update resources set status='archived' where id='tool'`);
  expect(await getPublishedResource(slug)).toBeUndefined();
  expect(await namedPracticeEvidence(context.tag,tool.title)).toEqual([]);
  expect((await practiceCards([tool],t=>projectPracticeSlug(t.id),projectPracticeBody)).cards).toEqual([]);
 });
 it('rejects a published child under an unpublished parent and executes dependent lookups',async()=>{
  await db.exec(`insert into resources(id,slug,title,status) values('parent','parent','Parent','unpublished');
   insert into resources(id,slug,title,status,parent_id) values('child','child','Child','published','parent');
   insert into resource_links values('child','parent','related');`);
  expect(await getPublishedResource('child')).toBeUndefined();
  expect((await dependents('parent')).length).toBe(2);
  await db.exec(`update resources set status='published' where id='parent'`);
  expect((await getPublishedResource('child'))?.title).toBe('Child');
 });
 it('checks source publication and parent status and follows owner source titles',async()=>{
  await db.exec(`insert into resources(id,slug,title,status) values('source','source','Owner-reviewed title','published');`);
  const sources=[{slug:'source',title:'Original title',href:'/r/source'}];
  expect((await discoverySources(sources)).source.title).toBe('Owner-reviewed title');
  await db.exec(`update resources set status='unpublished' where id='source'`);
  expect((await discoverySources(sources)).source.href).toBeUndefined();
  const replacement=resolveSourceRecords(sources,[{slug:'replacement',title:'Full reading',status:'published',parent_id:null,parent_status:null}],()=> 'replacement');
  expect(replacement.source.state).toBe('replaced');expect(replacement.source.href).toBe('/r/replacement');expect(replacement.source.notice).toContain('Original title');
 });
 it('resolves code-owned DSD guidance in DHS with division provenance',async()=>{
  vi.stubEnv('PAC_UNIT','dhs');
  const record=await getPublishedResource('dsd-workplace-listening');
  expect(record?.origin_unit).toBe('dsd');expect(record?.body).toContain('not a replacement for official workplace policies');
 });
});
