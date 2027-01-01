import { agency,offices,browseAgency,byId,officeUrl,practice,workUrl,draft,posts,handoffs } from "@/lib/program/agency";
import {isServiceProgram,route as serviceRoute} from "@/lib/program/mnchoices";
import {ltssPages,ltssLabels,ltssHref,peopleId,outcomesId,reviewsId,staffingId} from "@/lib/program/ltss";
import {topics as surveyTopics,topicUrl} from "@/lib/program/aging-survey";
import {evidence as equityData,sourcePath} from "@/lib/program/evidence";
import { JOB_FAMILIES } from "@/lib/workforce/matrix";
import { roleActions } from "@/lib/program/action";
import goals from "@/data/equity-toolkit/equity-goals.json";
import { DecisionNote } from "@/components/decision-note";
import s from "@/app/olmstead/plan.module.css";

const roles=(x:typeof agency[number])=>x.roles.map(n=><li key={n}><a href={"/dsd-operations?post="+n+"#office"}>{posts[n].title}</a> · {posts[n].scope}</li>);
export function AgencyDirectory({term}:{term:string}){
 const list=browseAgency(term),groups=[...new Set(list.map(r=>offices[r.unit].admin))];
 return <section id="directory">
  <h2>Programs, grants and responsibilities</h2>
  <p>{list.length} {term?"matching ":""}entries. A program may include several services or grants. The office listed is a place to check who can act.</p>
  {groups.map(g=><details key={g} open={term&&list.length<=12?true:undefined}><summary>{g} · {list.filter(r=>offices[r.unit].admin===g).length}</summary>
  {[...new Set(list.filter(x=>offices[x.unit].admin===g).map(x=>x.unit))].map(u=><div key={u}><h3>{offices[u].unit}</h3><ul>{list.filter(x=>x.unit===u).map(x=><li key={x.id}><a href={officeUrl(x.id)}>{x.name}</a></li>)}</ul></div>)}</details>)}
  <details><summary>Staff positions and grant responsibilities</summary><ul>{posts.map((p,i)=><li key={i}><a href={"/dsd-operations?post="+i+"#office"}>{p.title} · {p.scope}</a></li>)}</ul></details>
  <details><summary>Transferred and discontinued work</summary><ul>{handoffs.map((t,i)=><li key={i}><a href={"/dsd-operations?moved="+i+"#office"}>{t.name}</a> · {t.movedTo}</li>)}</ul></details>
 </section>
}
export function OfficeCard({item,moved,post}:{item?:string;moved?:string;post?:string}){
 const t=typeof moved==="string"&&/^\d+$/.test(moved)?handoffs[Number(moved)]:undefined;
 const p=typeof post==="string"&&/^\d+$/.test(post)?posts[Number(post)]:undefined;
 const r=byId.get(item||"");
 if(t||p)return <article className={s.detail} id="office" tabIndex={-1}>
  {t?<><h2>{t.name}</h2><p>{t.movedTo}</p><p>{t.note}</p><a href={t.sourceUrl}>Check the change</a></>:p?<><h2>{p.title}</h2><p>{p.scope}</p><p>{p.tasks}</p><p>{p.evidence}. Confirm current assignments and delegated authority with the unit.</p>
  <a href={p.url}>Read the position source</a><ul>{agency.filter(a=>a.roles.includes(Number(post))).map(a=><li key={a.id}><a href={officeUrl(a.id)}>{a.name}</a></li>)}</ul></>:null}
  <p><a href="#directory">All programs and responsibilities</a></p></article>
 if(!r)return null;
 const u=offices[r.unit],h=r.history,qs=practice.filter(q=>q.p.id===r.route);
 return <article className={s.detail} id="office" tabIndex={-1}>
  <p className={s.kicker}>{u.admin} · {r.category}</p><h2>{r.name}</h2><p>{r.purpose}</p>
  {r.state!=="Documented scope"&&<p><strong>{r.state}</strong></p>}
  <h3>Who can help?</h3><p><strong>{u.unit}</strong> · {u.lead}</p><p>{u.scope}. {u.guard}</p>
  <p>Confirm the current assignment and authority with the office. Public directories may describe an earlier structure.</p>
  {!!r.roles.length&&<><p>Related grant and financial responsibilities</p><ul>{roles(r)}</ul></>}
  <details><summary>History and evidence</summary>
  {h?<p><a href={h.url}>{h.kind} · {h.year}</a>. {h.note}</p>:<p>The original start date is unconfirmed.</p>}
  <ul>{r.refs.map((v,i)=><li key={v}><a href={v}>{i?"Supporting material":"Program evidence"}</a></li>)}
  <li><a href={u.roleUrl}>Leadership and office context</a></li></ul></details>
  <h3>Connected work</h3><ul>{r.related.map(key=><li key={key}><a href={officeUrl(key)}>{byId.get(key)?.name}</a></li>)}</ul>
  <h3>{r.route===r.id?"Try a decision":"Related practice in "+byId.get(r.route)?.name}</h3>
  <ul>{qs.map(q=><li key={q.i}><a href={workUrl(q.p.id,q.i)}>{q.question}</a></li>)}</ul>
  <nav className={s.nav}><a href={"/ask?draft="+encodeURIComponent("Which office works on "+r.name+" and what should I confirm before acting?")}>Explore responsibilities in Ask</a><a href="#directory">Browse all work</a></nav>
 </article>
}
export function WorkQuestion({id,focus,role}:{id:string;focus?:string;role?:string}){
 const aging=surveyTopics.filter(t=>t.programs.includes(id));
 const sources=equityData.filter(e=>e.programs.includes(id));
 const ltss=sources.filter(e=>ltssPages.includes(e.id));
 const options=practice.filter(t=>t.p.id===id);
 const q=options.find(t=>String(t.i+1)===focus)||options[0];
 if(!q)return null;
 const {method:m,example:x,evidence,question}=q;
 const job=JOB_FAMILIES.find(f=>f.id===role);
 const advice=job?roleActions[job.id]:"Check who has the authority to change the process.";
 const goal=goals.goals[m.goal-1].title;
 const lesson=m.lesson==="tribal"?"/learn/tribal-referral":m.lesson==="hiring"?"/learn/hiring-and-belonging":"/learn/clas/curriculum/"+m.lesson;
 const source=evidence.refs[0];
 return <section id="program-work" tabIndex={-1}>
   <a href="/work/programs">Back to program areas and work situations</a><h3>Choose a decision</h3>
   <ul>{options.map(t=><li key={t.i}><a aria-current={t===q?"true":undefined} href={workUrl(id,t.i,job?.id)}>{t.question}</a></li>)}</ul>
   <form className={s.filters} action="/dsd-operations#program-work">
     <input type="hidden" name="program" value={id}/><input type="hidden" name="focus" value={q.i+1}/>
     <label>View from your role<select name="role" defaultValue={job?.id||""}><option value="">Across roles</option>{JOB_FAMILIES.map(f=><option key={f.id} value={f.id}>{f.title}</option>)}</select></label>
     <button type="submit">Apply role</button>
   </form>
   <h3>{m.name}</h3><p><strong>{question}</strong></p>
   <p><strong>Practice example. </strong>{x.story}</p><p>{x.action}</p>
   <p>{m.prompt}</p><p>{advice} {m.escalate}</p>
   <p><strong>What to bring back. </strong>{m.product}.</p>
   <p><strong>Follow up. </strong>{x.measure} Agree on a date to report the result to the people affected.</p>
   <p>Equity goal · {goal}</p>
   <nav className={s.nav}><a href={officeUrl(id)}>Find the office and related services</a><a href={"/dsd-operations?work="+evidence.id+"#work"}>{evidence.title}</a><a href={source.url}>{source.label}</a></nav>
   <nav className={s.nav}><a href={lesson}>{m.lesson==="tribal"?"Tribal referral guidance":m.lesson==="hiring"?"Hiring and belonging":"Related CLAS lesson "+Number(m.lesson)}</a>
   {(q.p.hcbs||["dsd","adsa"].includes(q.p.areaId))&&m.hcbs!=="-"&&<a href={"/one-dsd/workplace/project-practice/policy-tools?tool="+m.hcbs}>Use the related HCBS tool</a>}
   <a href={"/ask?draft="+encodeURIComponent(draft(q,job?.title))}>Take this question to Ask</a></nav>
   {isServiceProgram(id)&&<p><a href={serviceRoute}>MnCHOICES · From request to service</a> · Check who is waiting at each step and who can follow up.</p>}
   {ltss.length>0&&<details><summary>Check access to long-term services and supports</summary>
    <p>{ltss.some(e=>e.id===staffingId)?"Did the service start on the agreed date, and did planned hours get covered?":ltss.some(e=>e.id===reviewsId)?"Did the support plan reach the person in time to choose a provider?":ltss.some(e=>e.id===peopleId)?"Who received support, and who might be missing from the counts?":"Which settings and services were available to people in this program?"}</p>
    <ul>{ltss.map(r=><li key={r.id}><a href={ltssHref(r.id)}>{ltssLabels[ltssPages.indexOf(r.id)]}</a> · {r.use}</li>)}</ul>
    <p>Compare the same group and reporting period. <a href={ltssHref(outcomesId)+"#work"}>Check where a delay began and who can follow up.</a></p>
   </details>}
   {aging.length>0&&<details><summary>What older Minnesotans reported</summary>{aging.map(t=><div key={t.id}><h4><a href={topicUrl(t.id)}>{t.title}</a></h4><p>{t.finding}</p><p>{t.limit}</p><p><strong>Try this in your work. </strong>{t.action} {t.follow}</p></div>)}</details>}
   {sources.length>0&&<details><summary>Equity data for this program ({sources.length})</summary><ul>{sources.map(r=><li key={r.id}><a href={sourcePath(r.id)}>{r.title}</a> · {r.publisher}<p>{r.use}</p></li>)}</ul><a href={"/work/equity-data?program="+id}>Compare these sources and their limits</a></details>}
   <DecisionNote key={[id,q.i,role].join("-")} title={q.p.name+" — "+m.name} issue={question+" • "+m.prompt} goal={goal} next={m.product} check={x.measure} role={advice+" "+m.escalate} source={source.label+" "+source.url} scope="Learning example. Confirm current program rules and authority."/>
 </section>;
}
