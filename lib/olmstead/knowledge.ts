import type { RetrievedPassage } from "@/lib/ask/retrieve";
import inventory from "@/data/olmstead/operations.json";
const {records,registry}=inventory;
import decisions from "@/data/olmstead/decisions.json";
import plan from "@/data/olmstead/source.json";
import {planPdf} from "@/lib/olmstead/connections";

const aliases:Record<string,string>={
 directions:"DHS administrations|department of human services structure|who does what at DHS|all administrations|DHS organizational chart|DHS programs|department structure|DHS operations|what does DHS do|every administration|administrations in DHS|how is DHS organized|how DHS services fit together",
 archive:"reorganization|agency changes|historical structure|former administrations|reorganized|2021 to 2026",
 dsd:"disability services division|DSD programs|DSD initiatives|DSD operations|DSD projects|DSD responsibilities|what does DSD do|what is DSD|DSD",
 adsa:"aging and disability services|ADSA|aging and disability services administration|aging and disability administration",
 hca:"HCA|health care administration|MinnesotaCare|medical assistance|medicaid director",
 bha:"BHA|behavioral health administration|behavioral health",
 housing:"HHSSA|homelessness housing and support services|housing administration|housing and homelessness|crossroads to justice",
 rpo:"RPO|resettlement|refugee health|refugee cash assistance|refugee medical assistance",
 eligibility:"SMRT|state medical review team|HCEA|HCEO|disability determination",
 managed:"MCCR|managed care contracts|managed care contracting",benefits:"HIBD|dental access|health improvement benefit",claims:"MPPS|Medicaid payments|provider call center|claims processing",
 granthca:"child and teen checkups|navigators",pharmacy:"pharmacy|pharmacy dispensing",quality:"health care research|HRQ",
 federal:"reentry|HR 1|HR1|federal Medicaid changes",federalchange:"humanitarian protections|noncitizen|coverage changes",
 adultmh:"AMHI|adult mental health|whatever it takes",childmh:"children s mental health|school linked mental health|first episode psychosis",
 sud:"SUD|substance use|behavioral health fund",gambling:"problem gambling",crisis:"mobile crisis|crisis response",
 income:"general assistance|Minnesota supplemental aid|MSA|social security advocacy",hs:"Housing Support",hss:"housing stabilization|housing stabilisation|HSS",
 shelter:"emergency shelter|safe harbor|shelter linked",resettlegrants:"refugee services|resettlement grants",leadership:"OSS|office of strategy and solutions|executive direction",
 oig:"OIG|office of inspector general|statewide inspector general|inspector general",integrity:"program integrity|fraud prevention|payment oversight",
 studies:"background studies|background study",analytics:"inspector general analytics",compliance:"internal controls|organizational integrity",
 systems:"MMIS|METS|Medicaid management information system",it:"MNIT|central IT|IT governance",partners:"lead agencies|delivery partners",
 dcyf:"DCYF|department of children youth and families|MFIP|Northstar care|child support enforcement|children and families",
 pool:"HCBS innovation pool|innovation pool",has:"housing access services|HB101 places|hb101",crisisrent:"CHAP program|crisis housing assistance|HSASMI",
 infrastructure:"community living infrastructure|LTHSSF",movingtribal:"MFP tribal initiative|rebalancing fund",qualitycards:"assisted living report card|nursing home report card",
 agingreform:"nursing facility wage",elders:"eldercare development partnership",ihp:"integrated health partnerships",transportation:"NEMT|nonemergency medical transportation",
 newamericans:"new americans mental health",preventionpartners:"congratulate and educate",youth:"homeless youth act",consultations:"resettlement capacity",
 continuity:"administrative actions|continuity of care",reform:"uniform service standards",
 volume:"waiver spending|waiver and home care spending",techdata:"how many IT projects|technology portfolio",bhdata:"treatment counts",mhmdata:"how many community transitions",
 dct:"DCT|direct care and treatment|forensic services|Minnesota sex offender program",
 external:"external relations|county relations|community relations",legislative:"legislative relations|fiscal note|bill analysis",
 contracts:"central grants office|contracts and legal compliance",employee:"employee culture|workplace accommodation|employee accommodation",
 access:"language access|LEP|digital accessibility",management:"management services|workplace safety|emergency management",
 finance:"budget analysis|reports and forecasts|CFO|fiduciary activities",appeals:"appeals division|general counsel",
 elderly:"elderly waiver|alternative care|essential community supports",mba:"Minnesota aging pathways|Senior Linkage Line|Board on Aging",
 protect:"adult protection|MAARC|Minnesota adult abuse reporting center",gear:"GEAR division|grants equity access and research|HEARD II",
 ombuds:"ombudsman for long term care|long term care ombudsman",farm:"fiscal analysis and results management",facility:"nursing facility rates",
 hiv:"HIV|Ryan White",deaf:"deafblind|deaf hard of hearing|deaf and hard of hearing",moving:"MHM|moving home Minnesota|money follows the person",
 livewell:"live well at home|caregiver supports",agefriendly:"age friendly Minnesota|blueprint for aging",aging:"aging and adult services",
 hub:"disability hub|DSD response center",reimagine:"waiver reimagine|waiver reimagined|waiver redesign|disability waiver program|two waiver",
 phase2:"phase II|phase 2 safeguards|twelve months notice|phased implementation",cfss:"CFSS|community first services|PCA transition|CSG transition|personal care assistance",
 mnchoices:"MnCHOICES|mn choices|assessor team",redesign:"mnchoices redesign|mnchoices working group",case:"waiver case management|rule 185",
 cmgroup:"case management advisory|case management working group",cmrates:"case management payment|case management evaluation|case management reimbursement",
 market:"market rate study|market rates study",grantchanges:"disability grant cuts|reduce disability grants|LTSS loan|loan program",
 accessrule:"access rule|HCBS access",labor:"shared CFSS|worker pay|collective bargaining",lead:"lead agency reviews|lead agency review",
 bi:"brain injury waiver|BI waiver",cadi:"CADI",cac:"CAC waiver|community alternative care|CAC",dd:"DD waiver|developmental disabilities waiver",waivers:"four disability waivers|disability waiver pathways|disability waivers",
 evv:"EVV|electronic visit verification",dwrs:"DWRS|disability waiver rate",cdcs:"CDCS|consumer directed community supports",ihs:"individualized home supports|IHS with training",
 ics:"ICS|integrated community supports",icsstudy:"ICS reform|integrated community supports reform",adapt:"home modifications|vehicle modification|environmental adaptation",
 accessibility:"assistive technology|environmental accessibility",homecare:"home care nursing",positive:"restraint|positive supports",
 settings:"245D|HCBS settings|provider enrollment",eidbi:"EIDBI|early intensive developmental|autism services",fsg:"family support grant|SILS|semi independent living",
 guardianship:"public guardianship",employment:"E1MN|employment first",subminimum:"subminimum wages|subminimum wage",special:"epilepsy grants|technology grants",
 grants:"quality councils|innovation grants",workforce:"direct support workforce|work empower|staffing gaps",notices:"notice of action",
 colocation:"colocation|interpretive guidelines",transformation:"human services transformation|transforming the human services system"
};
const plain=(x:string)=>x.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const excluded=new Set("a an to use what are in as at all do can how by who is s this t why or on the that with for and where over into staff which my you your from about did be i there people these will minnesota mn dhs dsd adsa have it we does has changed change now currently latest current work know more tell me program programs office state department services service support plan data does help goals goal projects project applied apply get access working person example process policy updates status changes issues leadership find time".split(" "));
const words=(x:string)=>new Set(plain(x).split(" ").filter(w=>w.length>2&&!excluded.has(w)).map(w=>w.replace(/([^s])s$/,"$1")));
const titles=records.map(r=>({words:words(r.title),aliases:[r.title,...(aliases[r.id]||"").split("|")].map(plain).filter(Boolean)}));
const planWords=decisions.map(r=>({key:words(r.topic+" "+r.official+" "+r.title),more:words(r.measure+" "+r.action+" "+r.example)}));
const refs=registry.map(r=>({title:plain(r.title),full:plain([r.title,r.series,r.extra].join(" ")),terms:words(r.title+" "+r.extra)}));
const areas=new Set(["dsd","adsa","hca","bha","housing","rpo","oig","it","leadership"]);
function relatedTopics(index:number){
  const r=records[index];
  if(!areas.has(r.id)) return "";
  const subjects=records.filter(x=>x.id!==r.id && (r.id==="dsd"?x.group.startsWith("Disability Services Division"):r.group===x.group)).map(x=>x.title);
  if(r.id==="adsa")subjects.unshift("Disability Services Division and disability waivers");
  return " Publicly documented topics in this guide include "+subjects.join(" • ")+". Check the responsible office for current project assignments.";
}
const pageWords=plan.source.map(lines=>words(lines.join(" ")));
const count=(a:Set<string>,b:Set<string>)=>{let n=0;for(const w of a)if(b.has(w))n++;return n};
const overview="Minnesota’s Olmstead Plan";
const official="Subcabinet approval on December 11, 2026 supersedes the September proposal. The plan covers 27 measurable goals and 22 data projects across ten topics. DHS leads or co-leads 21 items and supports three others. These assignments do not imply that the Disability Services Division owns every item. A statewide goal cannot determine individual eligibility.";
function hit(n:number,slug:string,title:string,content:string,sourceUrl:string,heading:string,pinned=true):RetrievedPassage {
  return { passageId:-40000-n,resourceId:"00000000-d5d9-4000-8000-"+String(n).padStart(12,"0"),slug,title,content,sourceUrl,heading,kind:"program_guide",tier:null,collection:"Minnesota programs and practice",parentTitle:null,keywordRank:1,semanticRank:null,score:1,pinned };
}
export function operationsEvidence(question:string):RetrievedPassage[]{
  const norm=" "+plain(question)+" ",q=words(question),has=(v:string)=>norm.includes(" "+v+" ");
  const planQ=has("olmstead")||has("olmsted plan")||has("olmsted goals")||has("integration inclusion and choice");
  const context=planQ||/\b(dhs|dsd|adsa|ltss|hcbs|medicaid|disability services|human services|waiver|legislative|chapter 121|appropriations|enacted|administrations|202[1-9])\b/.test(norm);
  const result:RetrievedPassage[]=[];
  const specificYear=/\b(202[1-6])\b/.exec(norm)?.[1];
  const sort=(a:{score:number},b:{score:number})=>b.score-a.score;
  if (planQ){
    const number=norm.match(/\b(?:goal|project) (\d+)\b/)?.[1];
    const matches=decisions.map((r,i)=>{
      const a=planWords[i];
      const score=6*count(q,a.key)+count(q,a.more)+(has(plain(r.topic))?10:0)+(number===String(r.number)?4:0)+(has("data project")&&r.kind==="Data project"?3:0);
      return {r,i,score};
    }).sort(sort);
    const strong=matches[0].score>=6;
    if(!strong||/approv|lead agenc|responsib|how many|overview/.test(norm))result.push(hit(1,"mn-plan-overview",overview,official,planPdf,"Approved plan · statewide assignments"));
    if(strong) for (const {r,i,score} of matches.slice(0,2)){
      if(score<6||score<matches[0].score*.6)continue;
      const relevant=[...r.progress,...r.strategy].join(" ").split(/(?=• )/).map(t=>({t,score:count(q,words(t))})).sort(sort).slice(0,2).map(x=>x.t).join(" ").slice(0,1250);
      result.push(hit(100+i,"mn-plan-"+r.id,r.topic+" · "+r.kind+" "+r.number+" · "+r.official,
        "Lead agency or agencies — "+r.lead+"."+(r.support?" Supporting agencies — "+r.support+".":"")+" "+r.measure+" Printed pages "+r.page+"–"+r.last+". Source detail — "+relevant+"\nFictional learning example only. "+r.example+" Suggested follow-up. "+r.action,planPdf,overview+" · printed page "+r.page));
    }
    const explicit=norm.match(/\b(?:p|page) (\d{1,3})\b/)?.[1];
    const top=pageWords.map((w,i)=>({i,score:count(q,w)+(explicit===String(i)?100:0)-(i===1||i===2?2:0)})).sort(sort)[0];
    if(top.score>=2 || top.score===1&&!strong){
      const t=plan.source[top.i].join(" ");
      const fragment=t.split(/(?<=[.?!])\s+/).map((v,i)=>({i,v,score:count(q,words(v))})).sort(sort)[0]?.v??"";
      const start=Math.max(0,t.indexOf(fragment)-240);
      result.push(hit(200+top.i,"mn-page-"+top.i,overview+" · "+(top.i?"printed page "+top.i:"cover"),t.slice(start,start+1800),planPdf,"Approved plan text · excerpt, consult full passage",!!explicit||!strong));
    }
  }
  const ranked=titles.map((row,i)=>{
    const n=count(q,row.words),match=Math.max(0,...row.aliases.filter(has).map(v=>v.length));
    const generic=match<=4&&["dsd","adsa","hca","bha"].includes(records[i].id);
    const history=specificYear&&records[i].id==="history"+specificYear.slice(-2)&&context&&/changes?|history|legislat|budget|enacted/.test(norm);
    return {i,score:match?(generic?4:14)+Math.min(40,match)/3+n:history?10:n>=2||n===1&&context?2*n+2*n/Math.max(1,row.words.size):0};
  }).sort(sort);
  for(const {i,score} of ranked.slice(0,3)){
    if(score<3||score<ranked[0].score*.39 || (planQ&&score<14))continue;
    const r=records[i];
    const topics=score===ranked[0].score&&/\b(list|programs|initiatives|projects|portfolio|responsibilities|divisions|functions)\b/.test(norm)?relatedTopics(i):"";
    result.push(hit(500+i,"mn-work-"+r.id,r.title,r.detail+topics+"\nSuggested learning exercise. "+r.exercise+"\nSuggested check. "+r.metric+"\nSources — "+r.refs.map(t=>t.label).join(" · ")+". Check live guidance and local delegations before applying to an individual.",r.refs[0].url,r.group+" · Public operations guide, December 2026",score===ranked[0].score||score>14&&!planQ));
  }
  const article=norm.match(/\b(?:article|art) (\d+)\b/)?.[1],section=norm.match(/\b(?:section|sec) (\d+)\b/)?.[1];
  const located=refs.map((r,i)=>{
    const e=registry[i],shared=count(q,r.terms),year=has(e.series.slice(0,4)),exact=r.title.length>6&&has(r.title);
    const sectionMatch=article&&section&&has("chapter 121")&&e.extra.startsWith("Article "+article+":")&&e.extra.endsWith("§"+section);
    const score=has(r.full)?200+r.full.length:sectionMatch?100:exact||shared>=2&&(context||shared>=3)&&shared>=r.terms.size*.4 ? shared*2+(exact?10:0)+(year?4:0)+(has("chapter 121")&&e.series.includes("121")?5:0):0;
    return {i,score};
  }).sort(sort);
  for(const {i,score} of located.slice(0,2)){
    if(!score||score<located[0].score*.75||located[0].score>=200&&score!==located[0].score) continue;
    const r=registry[i];
    const ref=hit(1000+i,"mn-index-"+r.id,r.title,[r.series,r.status,r.extra].filter(Boolean).join(". ")+". This entry identifies a source. It does not verify current operations, eligibility, amounts, effective dates or the status of an internal project. Check the linked record and later official guidance.",r.link,r.series+" · reference locator",score>=100 || !result.length);
    if(score>=100)result.unshift(ref);else result.push(ref);
  }
  return result.slice(0,6);
}
