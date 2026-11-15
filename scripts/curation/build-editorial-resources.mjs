/** Build plain-text reading records from independently accepted structured field edits. */
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { readableImportBody } from '../../lib/kb/import-text.ts';
const args=process.argv.slice(2),source=args[args.indexOf('--source')+1];
if(!args.includes('--source'))throw new Error('Supply --source with the structured source inventory.');
const inventory=JSON.parse(readFileSync(source,'utf8'));
const bundle=JSON.parse(readFileSync(new URL('../../data/editorial/course-field-revisions.json',import.meta.url),'utf8'));
const rows=readFileSync(new URL('../../data/kb/resources.jsonl',import.meta.url),'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l));
const byHref=new Map(rows.map(r=>[r.legacy_href,r]));
const hash=text=>createHash('sha256').update(text).digest('hex');
const revisions=[];
const joins=values=>values.flat(Infinity).filter(v=>typeof v==='string'&&v.trim()).join('\n\n');
const sources=pack=>joins(['Sources',pack.sources.map(s=>joins([s.title,s.note,s.href?`(${s.href})`:'']))]);
function parentBody(pack){const c=pack.course,j=pack.jobAid;return joins([c.subtitle,'About this course',c.scope,'Recorded introduction',c.introTranscript,'Learning objectives',c.learning.objectives,'Practice and reflection',c.learning.evidence,'Applying the learning',c.learning.appliedNextStep,'Lesson sequence',c.lessons.map(l=>[l.title,l.summary]),'Job aid',j.title,j.subtitle,j.quote,j.use?.purpose,j.use?.remember,j.use?.doNext,j.sections.map(s=>[s.heading,s.items]),sources(pack)]);}
function blockBody(b){
 switch(b.type){
  case 'image':return ''; // The reading version does not narrate image metadata.
  case 'text':case 'statement':return joins([b.heading,b.body]);
  case 'list':return joins([b.heading,b.items.map((text,i)=>`${b.ordered?`${i+1}.`:'•'} ${text}`)]);
  case 'tabs':return joins([b.heading,b.tabs.map(t=>[t.label,t.body])]);
  case 'knowledgeCheck':return joins(['Check your understanding',b.question,b.options.map((o,i)=>`Option ${i+1}: ${o.text}`),'Review your reasoning',b.options.filter(o=>o.correct).map(o=>`Recommended response: ${o.text}`),b.feedbackCorrect,b.feedbackIncorrect]);
  case 'leaderMove':return joins([b.heading,'Within your responsibility',b.control,'What could go wrong',b.failure,'A next step',b.next]);
  default:throw new Error(`Unmapped instructional block: ${b.type}`);
 }
}
function lessonBody(lesson,pack){return joins([lesson.summary,lesson.blocks.map(blockBody),'Learning objective',lesson.learning?.objective,'Key points',lesson.learning?.takeaways,'Practice and reflection',lesson.learning?.evidence,lesson.learning?.appliedNextStep,'Practice situation',lesson.scenario?.context,lesson.scenario?.prompt,lesson.scenario?.options?.map((o,i)=>[`Option ${i+1}${o.recommended?' — recommended response':''}: ${o.label}`,o.response]),'Applying the learning',lesson.transfer?.prompt,lesson.transfer?.options,sources(pack)]);}
for(const reviewed of bundle.courses){
 if(reviewed.review.status!=='accepted')throw new Error(`Not accepted: ${reviewed.courseId}`);
 const original=inventory.surfaces.find(s=>s.surfaceId===`course.${reviewed.courseId}`)?.values.pack;
 if(!original||hash(JSON.stringify(original))!==reviewed.sourceSha256)throw new Error(`Source pack changed: ${reviewed.courseId}`);
 const pack=structuredClone(original);
 for(const change of reviewed.changes){let target=pack;for(const key of change.path.slice(0,-1))target=target[key];const last=change.path.at(-1);if(target[last]!==change.before)throw new Error(`Field conflict: ${reviewed.courseId} ${change.path.join('.')}`);target[last]=change.after;}
 const baseHref=`/courses/${reviewed.courseId}`;
 const add=(href,title,summary,body)=>{const row=byHref.get(href);if(!row)throw new Error(`Missing imported resource: ${href}`);revisions.push({slug:row.slug,beforeSha256:hash(JSON.stringify([row.title,row.summary,row.body])),title,summary,body:readableImportBody(body),review:{status:'accepted',date:reviewed.review.date,method:reviewed.review.method}});};
 add(baseHref,pack.course.title,pack.course.subtitle,parentBody(pack));
 for(const lesson of pack.course.lessons)add(`${baseHref}/${lesson.id}`,lesson.title,lesson.summary,lessonBody(lesson,pack));
}
writeFileSync(new URL('../../data/editorial/resource-revisions.json',import.meta.url),JSON.stringify({schemaVersion:1,revisions},null,2)+'\n');
console.log(JSON.stringify({reviewedResources:revisions.length}));
