import lessons from "../../data/program/disability-courses.json" with { type: "json" };
import "server-only";
import type postgres from "postgres";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { revisedEvidence } from "@/lib/dsd-practice/resource-revisions";
import { repairSourceLinks, repairedSourceUrl } from "@/lib/kb/external-link-repairs";
import { pathwayEvidence } from "./pathways";
import type { RetrievedPassage } from "./retrieve";

type Item=[string,string,string,string,string,string];
type Catalog=[string,string,string];
const normal=(s:string)=>s.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const omit=new Set("an and all are as ask at be brief by can could do does for from give has have help how i in is it its list me minnesota my of on or our program show should staff tell that the their this to us want we what when where which who with would you your dhs dsd about find more learn open use page please reading resource current".split(" "));
const terms=(s:string)=>[...new Set(normal(s).split(" ").filter(t=>t.length>1&&!omit.has(t)).map(t=>t.length>4?t.replace(/ies$/,"y").replace(/([^s])s$/,"$1"):t))];
const labels=(s:string)=>normal(s).replace(/^(?:please )?(?:find|open|summarize|explain|show me|tell me about|what is|where is|read|locate) (?:the )?(?:reading |resource )?/,"");
function build(){
 const {catalog,docs}=JSON.parse(gunzipSync(readFileSync(join(process.cwd(),"data/search/staff-index.json.gz"))).toString("utf8")) as {catalog:Catalog[],docs:Item[]};
 const media=JSON.parse(gunzipSync(readFileSync(join(process.cwd(),"data/search/asset-index.json.gz"))).toString("utf8")) as {docs:Item[],aliases:Record<string,string[]>};
 const aliases=new Map<string,number[]>();
 function alias(key:string,i:number){const tag=key.toLowerCase().replace(/^\//,"");if(!tag)return;const v=aliases.get(tag)??[];if(v.length<5)v.push(i);aliases.set(tag,v)}
 for(const c of lessons){const i=docs.length;docs.push(["agency-dsd-course-"+c.id,"Disability in practice",c.title,c.summary,"Disability course",[c.track,c.owner,c.keywords,c.text].join(" ")]);for(const file of c.refs)alias("disability-courses/media/"+file,i)}
 for(const doc of media.docs)docs.push(doc);
 docs.forEach(([slug],i)=>{if(i&&docs[i-1][0]===slug)return;for(const key of media.aliases[slug]??[])alias(key,i)});
 const names=new Map<string,string[]>(), exact=new Map<string,string>(), post=new Map<string,number[]>(),headings:string[]=[];
 function put(k:string,slug:string){if(!k)return;const l=names.get(k)||[];if(!l.includes(slug))l.push(slug);names.set(k,l)}
 for(const [slug,title,parent] of catalog){exact.set(slug,slug);put(normal(title),slug);if(parent){put(normal(parent+" "+title),slug);put(normal(title+" in "+parent),slug)}}
 docs.forEach(([,subject,heading,text,kind,keywords],i)=>{
  const title=subject+" "+heading;
  headings.push(normal(title));
  const add=(s:string,n:number)=>{for(const w of terms(s)){let list=post.get(w);if(!list){list=[];post.set(w,list)}list.push(i*16+n)}};
  add(title,6);add(kind+" "+keywords,3);add(text,1);
 });
 return {names,exact,docs,headings,post,aliases};
}
let cache:ReturnType<typeof build>|undefined;
function index(){return cache??=build()}
export function staffNames(question:string):string[]{
 const {names,exact}=index(),requested=question.trim();
 const key=requested.match(/(?:^|\/r\/)([a-z0-9-]{3,119})(?:[?#].*)?$/)?.[1];
 if(key&&exact.has(key)&&(/\/r\//.test(requested)||key.includes("-")))return [key];
 const full=normal(requested),prefix=labels(requested);
 if(full.length<5||/^(how|what|where|which|who|when) (do|can|did|should|will) /.test(full))return [];
 const matches=names.get(full)??names.get(prefix)??[];
 return matches.length===1?matches:[];
}
// The generated list contains names only. Read text from currently published rows, with parent and visibility checks.
export async function readStaffNames(db:postgres.Sql,slugs:string[]):Promise<RetrievedPassage[]> {
 if(!slugs.length)return [];
 const rows=await db.unsafe<Array<{slug:string;id:string;title:string;pt:string|null;tier:string|null;kind:string;col:string;src:string|null;pid:number;heading:string;content:string}>>(
 "select r.slug,r.id,r.title,parent.title pt,r.tier,r.kind,r.collection_id col,r.source_url src,p.id pid,p.heading,p.content from resources r left join resources parent on parent.id=r.parent_id join passages p on p.resource_id=r.id and p.ordinal=0 where r.slug = any(string_to_array($1,',')) and r.status='published' and (r.parent_id is null or parent.status='published') and r.title !~* 'podcast transcript|equity director toolkit' and (coalesce(parent.title,r.title) !~* 'Water We Swim In' or r.slug='workplace-water-reflection')",[slugs.join(",")]);
 return rows.map(r=>revisedEvidence({slug:r.slug,title:r.title,kind:r.kind,resourceId:r.id,passageId:Number(r.pid),collection:r.col,tier:r.tier,parentTitle:r.pt,sourceUrl:repairedSourceUrl(r.src),content:repairSourceLinks(r.content),heading:r.heading,keywordRank:1,semanticRank:null,score:1,pinned:true}));
}
const hints:Record<string,string>={
 "interpreter":"language assistance", "interpreting":"language access", "translation":"language access", "lep":"language access",
 "vendor":"procurement", "bids":"procurement", "bid":"procurement", "staffing":"workforce", "recruiting":"hiring",
 "retaining":"retention","disability":"disabilities", "captions":"captioning","wheelchair":"mobility", "homes":"housing", "evicted":"housing eviction",
 "interviews":"interview", "reimbursement":"payment", "legislation":"legislative", "accommodation":"accessibility", "renewal":"eligibility"
};
export function fieldEvidence(question:string):RetrievedPassage[] {
 const {docs,post,headings,aliases}=index(), query=terms(question).slice(0,32);
 const namedFile=aliases.get(question.trim().toLowerCase().replace(/^\//,""))??[];
 if(!query.length&&!namedFile.length)return [];
 const scores=new Float32Array(docs.length),hits=new Uint8Array(docs.length),seen=new Uint8Array(docs.length);
 let seq=0;
 function weigh(word:string,weight:number){
  const list=post.get(word);if(!list)return;
  seq++;
  const idf=weight*Math.max(.45,Math.log((docs.length+1)/(1+list.length)));
  for(const tag of list){
   const i=tag>>4;
   scores[i]+=idf*(tag%16);
   if(weight===1&&seen[i]!==seq){hits[i]++;seen[i]=seq}
  }
 }
 for(const w of query){weigh(w,1);if(hints[w])for(const t of terms(hints[w]))weigh(t,.28)}
 const plain=normal(question),requested=labels(question);
 const context=/\b(?:disability|disabilities|disabl\w+)\b/.test(plain);
 const specificLesson=/\b(?:course|chapter|narration|narrated|lesson|character)\b/.test(plain);
 const language=!/clas curriculum|clas standards/.test(plain)&&/\b(?:interpreter|interpretation|interpreting|lep|language assistance|translation)\b/.test(plain);
 const team=/\bone dsd team\b/.test(plain);
 const best:{i:number;score:number;direct:boolean}[]=[];
 for(let i=0;i<scores.length;i++){
  if(namedFile.includes(i)){best.push({i,score:5000,direct:true});continue}
  if(!scores[i])continue;
  if(docs[i][0].startsWith("staff-guide-media-")&&!/\b(?:images?|photos?|videos?|audio|recordings?|files?|slides?|captions?|transcripts?|documents?|download|pdf|mp[34]|docx|pptx|vtt)\b/.test(plain))continue;
  const [,subject,title,,kind,keywords]=docs[i],n=hits[i];
  const matchCommunity=(kind==="Disability conversation"||kind==="Community course"||kind==="Community connections"||kind==="Brief introduction")&&terms(subject).some(s=>s.length>=3&&!["minnesotan","american","culture","speaking","greater"].includes(s)&&query.includes(s));
  const priority=(language&&title==="Language assistance")||(team&&subject==="One DSD Team")||
    (matchCommunity&&((context&&kind==="Disability conversation")||(specificLesson&&kind==="Community course")||
    (kind==="Community connections"&&/community connections|public life|contributions/.test(plain))||
    (kind==="Brief introduction"&&/introduction|welcome/.test(plain))))||
    (kind==="Equity practice"&&/equity analysis|equity toolkit|practice/.test(plain)&&(/grant|procurement|contract/.test(plain)?/procurement/.test(keywords)&&(!/grant/.test(plain)||/grant/i.test(docs[i][3])):terms(subject).some(t=>t.length>=5&&query.includes(t))));
  const nameMatch=requested.length>=7 && (normal(title)===requested||normal(subject)===requested||headings[i]===requested);
  if(!priority&&!nameMatch&&(n<2||n<Math.ceil(query.length*.35)))continue;
  const specific=priority||nameMatch||query.length>=2&&n>=Math.ceil(query.length*.7)&&scores[i]>=24;
  let score=scores[i]*(1+n/query.length);
  if(nameMatch)score+=400;
  if(kind==="Disability course"&&(specificLesson||nameMatch))score+=110;
  if(priority)score+=600;
  if(plain.includes("disability")&&kind==="Disability conversation")score+=32;
  if(/chapter|narrat|course|lesson/.test(plain)&&kind==="Community course")score+=18;
  if(kind!=="Application page")score+=4;
  if(score>=12)best.push({i,score,direct:specific});
 }
 best.sort((a,b)=>b.score-a.score);
 const taken=new Set<string>(),answer:RetrievedPassage[]=[];
 for(const {i,score,direct} of best){
  const [slug,subject,title,text,kind]=docs[i];
  if(taken.has(slug)||score<best[0].score*.55)continue;
  taken.add(slug);
  answer.push({slug,title:subject===title?subject:subject+" · "+title,heading:kind+" · "+title,parentTitle:null,sourceUrl:null,content:text,resourceId:"00000000-d5d5-4000-8000-"+String(i+1).padStart(12,"0"),passageId:-140000-i,collection:kind,kind:"application_reading",tier:null,score:1,semanticRank:null,keywordRank:1,pinned:direct&&answer.length===0});
  if(answer.length===3)break;
 }
 return answer;
}
export function localKnowledge(question:string){
 return [...pathwayEvidence(question),...fieldEvidence(question)];
}

export function selectedActivity(q:string){
 const raw=normal(q);
 const match=lessons.find(x=>raw===normal(x.title)||raw.includes(normal(x.title))&&/course|lesson|apply|practice|activity|training|learn/.test(raw));
 if(match)return fieldEvidence(match.title).filter(p=>p.slug==="agency-dsd-course-"+match.id);
 if(index().aliases.has(q.toLowerCase().trim().replace(/^\//,"")))return fieldEvidence(q);
 return [];
}
