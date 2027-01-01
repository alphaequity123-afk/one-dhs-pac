import {describe,it,expect,vi} from "vitest";
vi.mock("server-only",()=>({}));
vi.mock("@/lib/db",()=>({databaseConfigured:()=>true,sql:()=>Object.assign(async()=>[],{unsafe:async()=>[]})}));
vi.mock("@/lib/ask/openai",()=>({aiConfigured:()=>false,embed:vi.fn(),MODELS:{answer:()=>"test",rerank:()=>"test"},respond:vi.fn(),respondStream:vi.fn()}));
import {GET} from "@/app/api/search/route";
import {ask} from "@/lib/ask/ask";
import {askCitationHref} from "@/lib/ask/citation-href";
import {retrieve} from "@/lib/ask/retrieve";
import data from '@/data/program/disability-courses.json';
import {quickWork} from '@/lib/search/connected';
import {fieldEvidence} from '@/lib/ask/staff-index';
describe('One DSD disability courses',()=>{
 it('finds each course from the Library, API and Ask',async()=>{
 expect(data).toHaveLength(32);
 for(const x of data){const href='/disability-courses/index.html?course='+x.id;
 expect(quickWork(x.title)[0]?.href,x.title).toBe(href);
 expect(askCitationHref((await retrieve(x.title,{semantic:false})).passages[0]),x.title).toBe(href);
 const list=(await (await GET(new Request('http://localhost/api/search?q='+encodeURIComponent(x.title)))).json()).results;
 expect(list[0]?.href,x.title).toBe(href);
 const a=await ask('How do I apply '+x.title+' in my work?',[],undefined,{family:'managers'});
 expect(a.citations.map(v=>v.slug),x.title).toContain('agency-dsd-course-'+x.id);
 for(const f of x.refs)expect(fieldEvidence('disability-courses/media/'+f)[0]?.slug).toBe('agency-dsd-course-'+x.id);
 }
 },90000);
});
