/** Select meaningful fields from the authoritative structured source without rewriting their wording. */
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
const args=process.argv.slice(2), at=args.indexOf('--source');
if(at<0)throw new Error('Supply --source with the structured course inventory.');
const surfaces=JSON.parse(readFileSync(args[at+1],'utf8')).surfaces;
const exported=gunzipSync(readFileSync(new URL('../../data/kb/source/one-dsd-export.jsonl.gz',import.meta.url))).toString('utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l));
const byHref=new Map(exported.filter(d=>d.type==='program_destination').map(d=>[d.href,d]));
const entries=[], unmatched=[];
const hash=text=>createHash('sha256').update(text).digest('hex');
const plain=text=>String(text??'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
for(const surface of surfaces){
  if(!surface.surfaceId.startsWith('course.'))continue;
  const pack=surface.values.pack,c=pack.course,doc=byHref.get(`/courses/${c.id}`);
  if(!doc){unmatched.push(c.id);continue;}
  const paragraphs=[];const seen=new Set();
  const add=value=>{if(typeof value!=='string'||!value.trim())return;const key=plain(value);if(seen.has(key))return;seen.add(key);paragraphs.push(value.trim());};
  const section=(heading,values)=>{const usable=values.filter(v=>typeof v==='string'&&v.trim());if(usable.length){add(heading);usable.forEach(add);}};
  add(c.subtitle);
  section('About this course',[c.scope]);
  section('Recorded introduction',[c.introTranscript]);
  section('Learning objectives',c.learning?.objectives??[]);
  section('Practice and reflection',c.learning?.evidence??[]);
  section('Applying the learning',[c.learning?.appliedNextStep]);
  section('Lesson sequence',(c.lessons??[]).flatMap(l=>[l.title,l.summary]));
  if(pack.jobAid){const j=pack.jobAid;section('Job aid',[j.title,j.subtitle,j.quote,j.use?.purpose,...(j.use?.remember??[]),j.use?.doNext]);
    for(const s of j.sections??[])section(s.heading??s.title??'Using the job aid',s.items??[]);}
  section('Sources',(pack.sources??[]).map(s=>[s.title,s.note,s.href?`(${s.href})`:''].filter(Boolean).join('\n')));
  entries.push({legacyId:doc.id,href:doc.href,sourceSha256:hash(doc.text??''),body:paragraphs.join('\n\n')});
}
const result={schemaVersion:1,method:'Source-field selection only; not an editorial approval or a rewrite.',entries,unmatched};
writeFileSync(new URL('../../data/kb/source/course-parent-reading.json.gz',import.meta.url),gzipSync(Buffer.from(JSON.stringify(result)),{level:9}));
console.log(JSON.stringify({selectedCourseParents:entries.length,unmatched}));
