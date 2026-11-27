import { beforeEach,describe,expect,it,vi } from 'vitest';
const fixture=vi.hoisted(()=>({rows:new Map<string,unknown[]>(),queried:[] as string[]}));
vi.mock('server-only',()=>({}));
vi.mock('@/lib/db',()=>({sql:()=>async(parts:TemplateStringsArray,...values:unknown[])=>{
  if(parts.join('').includes('where r.slug')){const slug=String(values[1]);fixture.queried.push(slug);return fixture.rows.get(slug)??[];}return [];
}}));
vi.mock('@/lib/ask/openai',()=>({embed:vi.fn(),aiConfigured:()=>false}));
vi.mock('../lib/kb/reindex',()=>({reindexResource:vi.fn(),refreshPassageText:vi.fn()}));
import { getPublishedResource } from '../lib/kb/resources';
import policy from '../data/editorial/noise-consolidations.json';
const group=policy.groups.find(g=>g.mode==='transcript')!;const alias=group.members[1].slug;
const canonical={slug:group.canonicalSlug,title:group.title,body:'Complete useful reading.',summary:'',source_url:null};
beforeEach(()=>{fixture.rows.clear();fixture.queried.length=0;});
describe('archived fragment access',()=>{
  it('routes every retired Water identity to the published reflection without exposing archived source text',async()=>{
    const water=policy.groups.find(g=>g.mode==='module')!;
    const reflection={...canonical,slug:'workplace-water-reflection',body:'New practical reflection.'};
    fixture.rows.set(reflection.slug,[reflection]);
    expect((await getPublishedResource(water.canonicalSlug))?.body).toBe(reflection.body);
    expect((await getPublishedResource(water.members[1].slug))?.slug).toBe(reflection.slug);
  });
  it('resolves an archived fragment to its published complete reading for pages and downloads',async()=>{
    fixture.rows.set(group.canonicalSlug,[canonical]);expect((await getPublishedResource(alias))?.slug).toBe(group.canonicalSlug);expect(fixture.queried).toEqual([alias,group.canonicalSlug]);
  });
  it('lets an explicitly restored published resource take precedence',async()=>{
    fixture.rows.set(alias,[{...canonical,slug:alias,body:'Owner-restored text.'}]);expect((await getPublishedResource(alias))?.body).toBe('Owner-restored text.');expect(fixture.queried).toEqual([alias]);
  });
  it('does not expose an unpublished canonical reading or invent unrelated redirects',async()=>{
    expect(await getPublishedResource(alias)).toBeUndefined();fixture.queried.length=0;expect(await getPublishedResource('unrelated')).toBeUndefined();expect(fixture.queried).toEqual(['unrelated']);
  });
});
