import {test,vi,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {publishedCopy} from '@/lib/downloads/published-copy';
import {publicationText} from '@/lib/downloads/publication-text';
import {evidence} from '@/lib/program/evidence';
vi.mock('server-only',()=>({}));
test('every dashboard record, disability case, lesson and analysis step has an export',()=>{
 const courses=JSON.parse(readFileSync('public/disability-courses/data.js','utf8').split('courses=')[1].trim().replace(/;$/,''));
 expect(courses.length).toBe(32);
 const cases=[...courses.map((c:{id:string})=>'/disability-courses/index.html?course='+c.id),...evidence.map(x=>'/work/equity-data?source='+x.id),...Array.from({length:20},(_,i)=>'/learn/equity-toolkit#'+(i<14?'lesson-'+(1+i):'analysis-'+(i-13)))];
 for(const path of cases){
 const doc=publishedCopy(path,'http://localhost','Test');
 expect(doc?.title,path).toBeTruthy();
 expect(publicationText(doc!).sections.length,path).toBeGreaterThan(0);
 }
},30000)
test('publishing turns Markdown into document headings and readable links',()=>{
 const d=publishedCopy('/learn/equity-toolkit#lesson-1','http://localhost','Test')!;
 d.sections[0].blocks=[{kind:'paragraph',runs:[{text:'## Heading\n**Read** [the guide](https://example.org/guide)'}]}];
 const copy=publicationText(d);
 expect(copy.sections[0].blocks[0]).toMatchObject({kind:'heading',text:'Heading'});
 expect(JSON.stringify(copy.sections[0])).toContain('Read the guide (https://example.org/guide)');
})
