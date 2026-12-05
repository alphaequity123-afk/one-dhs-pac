import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { parseTallies, pulseAnswer, tallyTarget } from '../lib/quality/tallies';

describe('anonymous page counts',()=>{
  it('accepts only published page addresses, never queries, people or owner pages',()=>{
    for(const target of ['/','/learn','/courses/lgbtq-inclusion-in-disability-services','/r/community-african-american'])expect(tallyTarget(target)).toBe(true);
    for(const target of ['/library?q=Alice','/r/person@example.org','https://other.example/x','//x','/Courses/X','/manage/quality','/api/ask','/a//b','/a/',''])expect(tallyTarget(target)).toBe(false);
  });
  it('takes three answers only',()=>{
    expect(pulseAnswer('very')).toBe(true);expect(pulseAnswer('somewhat')).toBe(true);expect(pulseAnswer('not_yet')).toBe(true);
    expect(pulseAnswer('score')).toBe(false);expect(pulseAnswer(1)).toBe(false);
  });
  it('rejects a whole batch that carries anything besides page addresses and totals',()=>{
    expect(parseTallies({visits:[{target:'/learn',count:3}],pulse:[{target:'/learn',answer:'very',count:1}]})).toEqual({visits:[{target:'/learn',count:3}],pulse:[{target:'/learn',answer:'very',count:1}]});
    expect(parseTallies({visits:[]})).toEqual({visits:[],pulse:[]});
    expect(parseTallies({visits:[{target:'/learn',count:3,ip:'10.0.0.1'}]})).toBeUndefined();
    expect(parseTallies({visits:[{target:'/learn',count:3}],person:'x'})).toBeUndefined();
    expect(parseTallies({visits:[{target:'/learn',count:0}]})).toBeUndefined();
    expect(parseTallies({visits:[{target:'/learn',count:1.5}]})).toBeUndefined();
    expect(parseTallies({pulse:[{target:'/learn',answer:'great',count:1}]})).toBeUndefined();
    expect(parseTallies([])).toBeUndefined();
  });
});

describe('anonymous page count storage',()=>{
  let db:PGlite;
  beforeAll(async()=>{db=new PGlite();await db.exec(readFileSync(new URL('../supabase/migrations/0017_anonymous_page_counts.sql',import.meta.url),'utf8'));},30000);
  afterAll(async()=>{await db?.close();});
  it('keeps only month, application, page and totals',async()=>{
    const columns=async(table:string)=>(await db.query<{column_name:string}>(`select column_name from information_schema.columns where table_name='${table}'`)).rows.map(x=>x.column_name).sort();
    expect(await columns('page_visits')).toEqual(['month','target','unit','visits']);
    expect(await columns('page_pulse')).toEqual(['answer','month','responses','target','unit']);
  });
  it('adds to the month total and refuses days, other answers and other applications',async()=>{
    const add="insert into page_visits(month,unit,target,visits) values(date_trunc('month',current_date)::date,'dsd','/learn',$1) on conflict(month,unit,target) do update set visits=page_visits.visits+excluded.visits";
    await db.query(add,[4]);await db.query(add,[6]);
    expect((await db.query<{visits:number}>("select visits from page_visits")).rows).toEqual([{visits:10}]);
    await expect(db.query("insert into page_visits values(date_trunc('month',current_date)::date+3,'dsd','/x',1)")).rejects.toThrow();
    await expect(db.query("insert into page_visits values(date_trunc('month',current_date)::date,'hr','/x',1)")).rejects.toThrow();
    await expect(db.query("insert into page_pulse values(date_trunc('month',current_date)::date,'dsd','/x','score',1)")).rejects.toThrow();
  });
});

describe('the tables the application adds for itself',()=>{
  it('match the migration exactly',async()=>{
    const {PAGE_COUNT_TABLES}=await import('../lib/quality/page-count-tables');
    expect(PAGE_COUNT_TABLES).toBe(readFileSync(new URL('../supabase/migrations/0017_anonymous_page_counts.sql',import.meta.url),'utf8'));
  });
});

describe('tables added by the database owner',()=>{
  it('are used without trying to create anything',async()=>{
    const {ensurePageCountTables}=await import('../lib/quality/page-count-tables');
    const statements:string[]=[];
    const tx=(strings:TemplateStringsArray)=>{statements.push(strings.join('?'));return Promise.resolve([{ready:true}]);};
    (tx as unknown as {unsafe:(q:string)=>Promise<unknown>}).unsafe=(q:string)=>{statements.push(q);return Promise.resolve([]);};
    const db={begin:async(fn:(t:typeof tx)=>Promise<void>)=>fn(tx)};
    await ensurePageCountTables(db as never);
    expect(statements).toHaveLength(1);
    expect(statements[0]).toContain('to_regclass');
  });
});
