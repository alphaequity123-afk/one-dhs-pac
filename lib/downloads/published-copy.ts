import { SLIDE_COURSES, type SlideCourse } from "../courses/slides";
import type { ResourceDocument, DocumentBlock } from './model';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {evidence} from '../program/evidence';

type Row=[string,string];
type Course={id:string;title:string;scene:string;who:string;line:string;file:string;short:string;harm:string;act:string;better:string;more:string;weak:string;test:string;why:string;product:string;owner:string;example:string;check:string;source:string;url:string;audio:{cues:{t:string}[]}[]};
function jsonFile(file:string,prefix:string){
 const data=readFileSync(join(process.cwd(),'public',file),'utf8');
 const start=data.indexOf(prefix);
 if(start<0)throw Error("Missing course data");
 return JSON.parse(data.slice(start+prefix.length).trim().replace(/;$/,''));
}
function prose(node:unknown):string[]{
 if(typeof node==='string')return node.trim()?[node]:[];
 if(Array.isArray(node))return node.flatMap(prose);
 if(!node||typeof node!=='object')return [];
 return Object.entries(node).filter(([k])=>!['id','src','image','photo','kind','href','character','cast','focus','base','icon','type','correct','audio','key','role'].includes(k)).flatMap(([,v])=>prose(v));
}

type SlideAudio = { cues?: { t: string }[] };
type Slide = Record<string, unknown> & {
  heading?: string; title?: string; part?: number; said?: string; audio?: SlideAudio;
  links?: { text: string; href: string }[];
};
type SlideLesson = { title: string; slides: Slide[]; audio?: SlideAudio };
type SlideData = {
  lessons?: SlideLesson[];
  parts?: string[];
  slides?: Slide[];
  versions?: Record<string, { sim: {
    title: string; intro: string; learner_role: string; background: string;
    decisions: { setup: string; prompt: string; choices: {text: string; consequence: string; feedback: { text: string }[]}[] }[];
    this_week: string[];
  } }>;
};

// The course builder writes a single JSON assignment, then browser-only setup.
// Parse only that line, and only from folders registered in SLIDE_COURSES.
function slideDocument(course: SlideCourse, url: URL, unit: string): ResourceDocument | null {
  const source = readFileSync(join(process.cwd(), "public", "slide-courses", course.folder, "course.js"), "utf8");
  const line = /^\s*window\.COURSE\s*=\s*(\{[^\r\n]*\})\s*;/u.exec(source);
  if (!line) throw new Error("The slide course has no published lesson data.");
  const data: SlideData = JSON.parse(line[1]);
  const lessons = data.lessons ?? data.parts?.map((title, i): SlideLesson => ({
    title, slides: data.slides?.filter(slide => slide.part === i) ?? [],
  }));
  if (!lessons?.length) return null;
  const match = /^#lesson-(\d+)$/.exec(url.hash);
  const selected = match ? lessons[Number(match[1]) - 1] : undefined;
  if (match && !selected) return null;

  const sources = new Map<string, string>();
  const sections = (selected ? [selected] : lessons).map(lesson => {
    const blocks: DocumentBlock[] = [];
    const paragraph = (text?: string, label?: string) => {
      if (!text?.trim()) return;
      const runs = label ? [{text: label + "  ", bold: true}, {text}] : [{text}];
      blocks.push({kind: "paragraph", runs});
    };
    const transcript = (audio?: SlideAudio) => audio?.cues?.map(cue => cue.t).join(" ").trim();
    paragraph(transcript(lesson.audio), "Narration");
    for (const slide of lesson.slides) {
      const heading = slide.heading ?? slide.title;
      if (heading && heading !== lesson.title) blocks.push({kind: "heading", level: 2, text: heading});
      for (const field of ["line", "lines", "points", "rows", "more", "setup", "scene", "question", "prompt",
        "options", "bins", "items", "pairs", "questions", "fields", "hint", "callout", "after", "tryit", "end", "source"]) {
        const value = slide[field];
        for (const item of Array.isArray(value) ? value : [value]) {
          paragraph(prose(item).join("  "));
        }
      }
      // Older decks store the complete script alongside their timed captions.
      paragraph(slide.said || transcript(slide.audio), "Narration");
      for (const link of slide.links ?? []) sources.set(new URL(link.href, url).href, link.text);
      const practice = slide.type === "sim" && data.versions?.["all-staff"]?.sim;
      if (practice) {
        blocks.push({kind:"heading", level:2, text:practice.title});
        paragraph(practice.intro); paragraph(practice.learner_role); paragraph(practice.background);
        for (const decision of practice.decisions) {
          paragraph(decision.setup); paragraph(decision.prompt);
          for (const choice of decision.choices) {
            paragraph(choice.text); paragraph(choice.consequence); paragraph(choice.feedback[0]?.text, "Feedback");
          }
        }
        for (const action of practice.this_week) paragraph(action);
      }
    }
    return {heading: lesson.title, blocks};
  });
  return {
    title: selected?.title ?? course.title, subtitle: selected ? course.title : course.description,
    kicker: unit, footer: unit, attribution: unit, subject: course.title,
    meta: [{label:"Open online", value:url.href}], sections,
    sources: Array.from(sources, ([href,title]) => ({title,href})),
  };
}

export function publishedCopy(path:string,origin:string,unit:string):ResourceDocument|null{
 const url=new URL(path,origin);
 const slideCourse = Object.values(SLIDE_COURSES).find(course => course.path === url.pathname);
 if (slideCourse) return slideDocument(slideCourse, url, unit);
 const doc=(title:string,rows:Row[],sources:ResourceDocument['sources']=[]):ResourceDocument=>({
  title,kicker:unit,footer:unit,subject:title,attribution:unit,meta:[{label:'Open online',value:url.href}],
  sections:rows.filter(([,text])=>text.trim()).map(([heading,body])=>({heading,blocks:body.split(/\n+/).filter(Boolean).map((text):DocumentBlock=>({kind:'paragraph',runs:[{text}]}))})),sources});
 if(url.pathname==='/disability-courses/index.html'){
 const courses=jsonFile('disability-courses/data.js','courses=') as Course[];
 const id=url.searchParams.get('course');
 if(!id)return doc("Disability in practice",courses.map(c=>[c.title,c.scene+'\n'+c.product]));
 const c=courses.find(x=>x.id===id);if(!c)return null;
 return doc(c.title,[['The situation',c.scene], [c.who,c.line],['What the record says',c.file],['First decision',[c.short,c.harm,c.act,c.better].join('\n')],['New information',c.more],['Second decision',[c.weak,c.test,c.why].join('\n')],['Take it to work',[c.product,c.owner,c.example,c.check].join('\n')],['Narration',c.audio.map(t=>t.cues.map(r=>r.t).join(' ')).join('\n')]], [{title:c.source,href:c.url}]);
 }
 if(url.pathname==='/work/equity-data'&&url.searchParams.get('source')){
 const r=evidence.find(x=>x.id===url.searchParams.get('source'));if(!r)return null;
 return doc(r.title,[['Published by',r.publisher],['What this measures',r.metric],['How to use it',r.use],['What to keep in mind',r.limit],['Related programs',r.programs.map(p=>p.replaceAll('-',' ')).join(', ')]],[{title:r.title,href:r.url}]);
 }
 if(url.pathname==='/learn/equity-toolkit'||url.pathname==='/equity-toolkit-player/index.html'){
 const kit=jsonFile('equity-toolkit-player/course-data.js','window.COURSE =') as {title:string;lessons:{title:string;blocks:unknown[];narration?:{transcript:string};clips?:{transcript:string}[]}[];full:{stages:{title:string;description:string;questions:unknown[]}[]}};
 const match=/^#(analysis|lesson)-(\d+)$/.exec(url.hash);
 const list:Row[]=kit.lessons.map(l=>[l.title,prose(l.blocks).join('\n')+'\n'+(l.narration?.transcript??l.clips?.map(c=>c.transcript).join('\n')??'')]);
 const stages:Row[]=kit.full.stages.map(s=>[s.title,s.description+'\n'+prose(s.questions).join('\n')]);
 if(match){const row=(match[1]==='lesson'?list:stages)[Number(match[2])-1];return row?doc(row[0],[[kit.title,row[1]]]):null}
 return doc(kit.title,[...list,...stages]);
 }
 return null;
}
