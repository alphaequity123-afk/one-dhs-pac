
'use strict';
const key='dhs-review-workspace:v1';
const fresh=(): Workspace=>({schema:1,lesson:1,started:false,quiz:{},clip:{},positions:{},completed:{},brief:{},speed:1,sort:'az',reviews:[],current:'',idea:''});
let state=fresh(),saveOK=true,last: string | null=null,conflict=false,dirty=false;
const modes: Mode[]=['scan','full'];
const titles=['Preparation','Results & outcomes','Data','Engaging communities','Benefits & burdens','Implementation','Accountability','Decision brief'];
const contexts: Record<string, [string, string]>={
 'Service delivery':['Who can reach this service?','Trace the path from invitation through follow-up. Check for waits, travel, disability access, language support and who can change a missed appointment.'],
 'Policy or notice':['What must stay fixed?','Separate the rule from local wording. Verify the source and authorizing role. Test whether readers can find the next action, deadline and way to ask for help.'],
 'Workforce':['Whose work is visible?','Compare who hears about opportunities, who can take part across shifts, and who absorbs extra work. Include temporary and remote staff.'],
 'Budget or contract':['Where does the cost move?','Track who pays for implementation and ongoing access. Check whether a saving shifts work, travel or expense onto a household or supplier.'],
 'Data or technology':['Who is missing from the count?','Map the people who cannot enter the system, check denominators and missing values, and retain a supported alternative. Protect small groups from identification.']
};
const guide=[
 ['Check the scope','Write the decision in one sentence. Name who can change it and what is already fixed. Confirm the current source of each requirement. A local custom may be open to change.','Record who must review the decision, what needs confirmation, and whose voice is absent.'],
 ['Describe a change people can feel','Pair an operational result with an outcome people would notice. A faster letter can still leave someone unsure what to do. Ask how the change could affect racial equity and intersecting identities.','What would people be able to do that they cannot do now?'],
 ['Test the evidence','Separate observations from assumptions. For every rate, check who counts in the numerator and denominator, the time period, and who was never recorded. Compare across groups only where disclosure is safe.','Write down one claim the evidence supports and one it cannot settle.'],
 ['Give people influence','Ask before the choice is settled. Agree on accessible ways to participate, language support, compensation, and how to report back. Keep input already received separate from planned outreach.','Name a decision that participants can still change. A brief cannot establish a person’s preferences or replace consultation.'],
 ['Compare real alternatives','Include the current approach. At each handoff ask who gains time, who takes on cost or risk, and who could revise the rule. Trace cumulative burdens for someone navigating several barriers.','Name one change that reduces a burden and one risk that remains.'],
 ['Plan for delivery','Work backward from the first day of use. Identify who can authorize the change, who will put it into practice, how access will be funded and what happens if support is unavailable.','What must be in place before rollout, and what would make you pause?'],
 ['Agree on a return date','Choose an outcome and a comparison point. Describe how affected people will hear the result and be able to challenge it. Agree on a signal that will reopen the decision.','Which result would prompt a change even if the average improves?']
];
const examples: [string, string, number, string, string, string, string][]=[
 ['Service delivery','Changing appointment hours',7,'Should we move afternoon appointments to mornings?','Compare an all-morning schedule with keeping some afternoon visits.','A shorter queue could help some people and leave shift workers unable to attend. Ask who would lose a workable time.','Check completed visits by time slot alongside requests that could not be booked.'],
 ['Policy or notice','Revising a service notice',4,'How should we explain the next step in a service notice?','Compare the current notice, shorter paper wording and accessible formats with a staffed help option.','Simpler text may remove an explanation a reader needs. Ask readers to describe the next step in their own words.','Track unresolved questions and incorrect next steps, including among people using alternate formats.'],
 ['Workforce','Opening up staff training',5,'Should a supervisor nomination be required for training?','Compare nominations alone with an open application and protected time across shifts.','A nomination may advantage staff who see a supervisor daily. Check how overnight staff hear about training.','Compare eligible staff, applicants and attendees by shift, and ask who could not get release time.']
];
const extra: Record<number, Prompt[]>={0:[['scope','Decision authority and limits']],4:[['options','Current approach and alternatives'],['trade','Likely benefits, burdens and safeguards']],5:[['owner','Responsible role'],['action','Next action']],6:[['measure','Outcome and trigger for reconsidering'],['date','Review date','date'],['back','How will you report back?']],7:[['rec','What do you recommend, and why?'],['gap','What still needs confirmation?']]};
function questions(r: Pick<Review, 'mode'>,n: number): Prompt[]{
 const g=C[r.mode];const qs=n===0?g.preparation:n===7?[]:g.stages[n-1].questions;
 return [...qs.map((q): Prompt=>[q.id,q.prompt,'text',q.help]),...(extra[n]||[])];
}
function gaps(r: Review,n: number){return questions(r,n).filter(([id])=>!r.answers[id]?.trim())}
function missing(r: Review){return titles.flatMap((_,n)=>gaps(r,n).map(x=>[n,...x]))}
function day(){let d=new Date();return [d.getFullYear(),('0'+(d.getMonth()+1)).slice(-2),('0'+d.getDate()).slice(-2)].join('-')}
function dateValid(d: string){return /^\d{4}-\d{2}-\d{2}$/.test(d)&&d>='0001-01-01'&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d}
function due(r: Review){return r.answers.date&&r.answers.date<=day()&&!r.checked}
function status(r: Review){return r.checked?'Follow-up recorded':due(r)?'Review due':missing(r).length?'In progress':'Prompts answered'}
const map=<V,>(x: Record<string, V> | null | undefined,p: (k: string,v: V)=>unknown)=>x&&Object.getPrototypeOf(x)===Object.prototype&&Object.entries(x).every(([k,v])=>p(k,v));
const str=(v: unknown,n=5000)=>typeof v==='string'&&v.length<=n;
const int=(v: unknown,max: number)=>Number.isInteger(v)&&(v as number)>=0&&(v as number)<=max;
const keys=(o: object,list: string[])=>map(o as Record<string, unknown>,k=>list.includes(k));
const qkeys=new Set([...modes.flatMap(mode=>titles.flatMap((_,i)=>questions({mode},i).map(q=>q[0]))),'follow','reportback']);
function valid(r: Review){
 return keys(r,['id','title','path','mode','step','answers','context','sample','updated','checked','outcome','second','trace'])&&/^[a-f0-9-]{36}$/.test(r.id)&&str(r.id,36)&&str(r.title,240)&&r.title.trim()&&!/[\r\n]/.test(r.title)&&modes.includes(r.mode)&&int(r.step,7)&&Object.hasOwn(contexts,r.context)&&typeof r.context==='string'&&int(r.updated,8640000000000000)&&int(r.sample,4)&&(r.path===undefined||r.path===''||paths.some(p=>p.id===r.path))&&(r.sample!==4||paths.some(p=>p.id===r.path))&&(r.second===undefined||r.second===''||(r.second!==r.path&&impacts.some(p=>p.id===r.second)))&&(r.trace===undefined||typeof r.trace==='boolean')&&typeof r.checked==='boolean'&&['','Keep','Revise','Pause'].includes(r.outcome)&&map(r.answers,(k,v)=>qkeys.has(k)&&str(v)&&(k!=='date'||!v||dateValid(v)))&&(!r.checked||(!missing(r).length&&r.answers.follow?.trim()&&r.outcome));
}
function parse(s: string){
 const x: Workspace=JSON.parse(s);
 // Keep the previous pilot's saved written work on import, discarding only retired audio positions.
 if(x && x.schema===1 && x.clip && x.positions){
  for(const l of L){
   if(Number.isInteger(x.clip[l.id]) && x.clip[l.id]>0 && x.clip[l.id]<=3)x.clip[l.id]=0;
   for(const k of Object.keys(x.positions))if(k.startsWith(l.id+':line-')&&/^line-\d+-\d+$/.test(k.slice(l.id.length+1)))delete x.positions[k];
  }
 }
 if(!(keys(x,Object.keys(fresh()))&&x.schema===1&&typeof x.started==='boolean'&&int(x.lesson,14)&&x.lesson&&[.75,1,1.25,1.5,2].includes(x.speed)&&['az','za','recent'].includes(x.sort)&&str(x.idea,240)&&map(x.quiz,(k,v)=>/^[0-5]$/.test(k)&&int(v,(L[13].blocks[Number(k)+1] as Extract<Block, { kind: 'check' }>).options.length-1))&&map(x.completed,(k,v)=>L.some(l=>l.id===k)&&typeof v==='boolean')&&map(x.positions,(k,v)=>L.some(l=>l.clips.some(c=>clipKey(l,c)===k))&&Number.isFinite(v)&&v>=0&&v<86400)&&map(x.clip,(k,v)=>L.some(l=>l.id===k&&int(v,l.clips.length-1)))&&map(x.brief,(k,v)=>B.some(b=>b.slug===k&&!b.gated)&&keys(v,['stage','time','notes','done'])&&int(v.stage,3)&&int(v.time,8640000000000000)&&(v.done===undefined||typeof v.done==='boolean')&&map(v.notes,(i,t)=>/^[0-3]$/.test(i)&&str(t)))&&Array.isArray(x.reviews)&&x.reviews.every(valid)&&new Set(x.reviews.map(r=>r.id)).size===x.reviews.length&&(x.current===''||x.reviews.some(r=>r.id===x.current))))throw Error('Invalid toolkit backup');
 return x;
}
function indicator(){
 $('#storage').textContent=saveOK?'Saved in this browser · Backups':'Unsaved changes · Recovery';
 if($('#privacy')&&$('#privacy').dataset.saved!==String(saveOK)){$('#privacy').dataset.saved=String(saveOK);$('#privacy').textContent=(saveOK?'Use fictional details only. Anyone using this browser profile can see saved work.':'Use practice details only. Changes are unsaved.')}for(let el of $$('[data-save]'))el.textContent=saveOK?'Saved in this browser':'Session only · Download a backup';
}
function blocked(msg: string){saveOK=false;conflict=true;warn(msg);indicator()}
function checkLatest(){
 if(conflict)return false;
 if(localStorage.getItem(key)!==last){blocked('The saved copy changed in another tab. Saving paused to protect both copies. Back up this tab before reloading.');return false}
 return true;
}
function persist(){
 dirty=true;
 try{
  if(!checkLatest())return false;
  const raw=JSON.stringify(state);
  if(raw!==last){localStorage.setItem(key,raw);last=raw;if(localStorage.getItem(key)!==raw){blocked('The saved copy could not be verified. Back up open work.');return false}}
  if(!saveOK)$('#alert').hidden=true;
  saveOK=true;dirty=false;indicator();return true;
 }catch{saveOK=false;indicator();warn('Saving failed. Changes are only in this tab. Download a backup before leaving, or retry saving.');return false}
}
function boot(){
 try{last=localStorage.getItem(key);if(last!==null)state=parse(last);else persist()}
 catch{blocked('Stored work is unreadable or storage is unavailable. The saved copy has not been replaced. Work here stays in this tab.')}
}
window.addEventListener('storage',e=>{if(e.key===key||e.key===null)try{checkLatest()}catch{blocked('Storage is unavailable. Download a backup before leaving.')}});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true}});

