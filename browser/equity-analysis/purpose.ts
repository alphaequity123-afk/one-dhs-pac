'use strict';
// The policy areas and the earlier cross-cutting cases share a review model.
const moreCases=paths.slice() as PracticeCase[];
const groupNames=['Policy, resources and direction','Projects, people and internal operations','Partnerships, services and daily work'];
const connections=[
 ['policy','procedures','engagement'],['policy','budgets','delivery'],['leadership','strategy','modernization'],
 ['data','area-leadership','engagement'],['leadership','division-leadership','budgets'],['management','procedures','training'],
 ['data','strategy','engagement'],['management','employment','procedures'],['administration','delivery','modernization'],
 ['equity','area-leadership','engagement'],['technology','procurement','recovery'],['workforce','training','division-leadership'],
 ['partners','committee','policy-design'],['contracts','budgets','delivery'],['technology','modernization','delivery'],
 ['service','procedures','everyday'],['communication','delivery','training']
];
const relatedTerms=['policy|policies|rule|rules|revise a policy|new policy|policy revision|regulation','bill|legislative|legislation|statute|legislature|fiscal note','budget|budgets|budgeting|budget proposal|spending|cuts|appropriation|allocation|funding cut','strategic plan|strategic planning|goals|long range|strategy','area leadership|administration leadership|across divisions|executive|administration|area decision','division|divisional|division director|division leadership|divisional leadership|manager|supervisor','pilot|special project|special projects|project|projects|launch|rollout','training|workshop|workshops|learning|professional development|orientation|course','procedure|process|administrative policy|procedure manual|internal policy|administrative procedures|division policies|procedures manual|handoff|workflow','committee|equity committee|equity council','IT|information technology|modernization|portal|IT funding|software|digital|system upgrade','recruitment|hiring|hire|recruit|onboarding|retention|interview|promotion','community|engagement|partner|outreach|listening session|partnership','procurement|rfp|rfps|requests for proposals|requests for proposal|request for proposals|contract|contracts|contracting|vendor|purchasing|bid|invitation to bid','business impact|outage|continuity|recovery|disaster|contingency|restoration|downtime','service|services|service delivery|intake|eligibility|appointment|enrollment','routine|daily|other|everyday|additional opportunities|case note|meeting'].map(s=>s.toLowerCase().split('|'));
for(const [i,p] of impacts.entries()){
 const [related,...also]=connections[i];
 const old=moreCases.find(c=>c.id===related)!;
 Object.assign(p,{num:i+1,group:Math.floor(i/6),also,related,area:({strategy:"Service delivery","area-leadership":"Service delivery","division-leadership":"Workforce",projects:"Service delivery",training:"Workforce",recovery:"Service delivery",everyday:"Policy or notice"})[p.id]||old.area,title:p.decision,policy:p.name,keywords:[...new Set([...relatedTerms[i],...p.terms.map(k=>k.toLowerCase())])]});
}
paths.unshift(...impacts);
const policyLink='https://mn.gov/dhs/assets/equity-policy_tcm1053-646921.pdf';
const pub=(name: string,url: string)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(name)}</a>`;
const byPath=(k: string | undefined)=>paths.find(x=>x.id===k);
const pathHref=(x: PathEntry)=>'#practice-'+x.id;
const otherLink=(p: PathEntry)=>`<a href="${pathHref(p)}">${esc(p.name)}</a>`;
const groupOptions=(label: string,items: PathEntry[],id: string)=>`<optgroup label="${esc(label)}">${items.map(p=>`<option value="${p.id}" ${p.id===id?'selected':''}>${esc(p.name)}</option>`).join('')}</optgroup>`;
const choicesFor=(id='',skip='')=>groupNames.map((name,i)=>groupOptions(name,impacts.filter(p=>p.group===i&&p.id!==skip),id)).join('');
const pickList=(id: string)=>'<option value="">Choose an area of work</option>'+choicesFor(id)+groupOptions('More practice situations',moreCases,id);
const cleaned=(s: string)=>' '+s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()+' ';
function rankAreas(phrase: string){
 const q=cleaned(phrase);
 if(q.trim().length<2)return [];
 return impacts.map(p=>{
  const exact=p.keywords.filter(k=>q.includes(cleaned(k))&&cleaned(k).length>3);
  const top=Math.max(0,...exact.map(s=>cleaned(s).trim().split(' ').length*8+Math.min(5,s.length/2)));
  let score=top+Math.min(5,exact.length);
  if(q===cleaned(p.name))score+=60;
  if(p.id==='modernization'&&exact.length===1&&exact[0]==='it'&&!/\bIT\b/.test(phrase)&&q!==' it ')score=0;
  return {p,score}
 }).filter(s=>s.score>0).sort((a,b)=>b.score-a.score).map(s=>s.p)
}
function suggest(value: string){
 const first=rankAreas(value)[0];if(first)return first;
 const ranked=moreCases.map((p): [PracticeCase, number]=>[p,p.terms.split('|').reduce((n,t)=>n+(new RegExp('\\b(?:'+t+')','i').test(value)?(t.length>6?3:2):0),0)]).sort((a,b)=>b[1]-a[1]);
 return ranked[0][1]?ranked[0][0]:null;
}
const introHTML=()=>pacBanner('group','Equity in everyday decisions','Equity Analysis Toolkit',
 'Denise said no to a pickup time. Her file says she declined transportation. Start with her story, then see how a decision in your own work could change someone’s day.',
 '<a class="primary" href="#brief/african-american">Meet Denise and Aunt Jo</a><a href="#areas">Explore 17 work areas</a><button class="flat" id="jump">Start a review</button>')+`
 <div class="wrap landing">
 <div class="purpose-line"><span>Practice here at your own pace. For DHS work, follow the equity policy and use the official toolkit on InfoLink.</span><a href="#policy">What DHS requires</a></div>
 <section class="finder" aria-labelledby="finder-title">
 <div class="findhead"><h2 id="finder-title">What are you working on?</h2><a href="#trace">Can faster service widen a gap?</a></div>
 <p>Choose a work area to try a case, or describe a fictional decision to open a worksheet. You can change any suggestion.</p>
 <form id="start">
 <div><label for="idea">Your practice decision</label><input maxlength="240" id="idea" placeholder="e.g. Set next year’s training budget" value="${esc(state.idea)}" aria-describedby="privacy"></div>
 <div><label for="family">Area of work</label><select id="family">${pickList('')}</select></div>
 <button class="primary">Start review</button></form>
 <small id="privacy">Use fictional details only. Anyone using this browser profile can see saved work.</small>
 <div id="recommend" aria-live="polite"></div></section>`;
function startFinder(){
 const input=$<HTMLInputElement>('#idea'),sel=$<HTMLSelectElement>('#family');let manual=false;
 const draw=()=>{
  const guess=suggest(input.value),filled=!!input.value.trim();
  if(!manual)sel.value=guess?.id||'';
  const p=byPath(sel.value),reco=$('#recommend');
  $('#start button').textContent=p&&!filled?'Try this case':'Start review';
  if(!p&&filled){reco.innerHTML='<div class="recommendation"><div><h3>What could still change?</h3><p>No clear match. Choose an area or start a general review. Identify who can change the decision and who has to live with it.</p></div><a href="#practice-everyday">Try an everyday example</a></div>';return}
  if(!p){reco.innerHTML=`<div class="quick"><strong>Try a decision</strong>${['budgets','employment','modernization','delivery'].map(id=>otherLink(byPath(id)!)).join('')}</div>`;return}
  const other=rankAreas(input.value).filter(x=>x!==p).slice(0,3);
  reco.innerHTML=`<div class="recommendation"><div><span class="eyebrow">${manual?'Selected area':'Suggested area'} · ${esc(p.name)}</span>
  <h3>${esc(p.decision)}</h3><p>${esc(p.ask)}</p>
  ${other.length?`<div class="row"><strong>Also relevant</strong>${other.map(t=>`<button type="button" class="flat" data-switch="${t.id}">${esc(t.name)}</button>`).join('')}</div>`:''}</div>
  <a href="${pathHref(p)}">Open example</a></div>`;
 };
 draw();$('#jump').onclick=()=>{input.focus({preventScroll:true});$('.finder').scrollIntoView({block:'start'})};
 $('#recommend').onclick=e=>{const id=(e.target as Element).closest<HTMLElement>('[data-switch]')?.dataset.switch;if(id){manual=true;sel.value=id;draw();sel.focus()}};
 input.oninput=()=>{input.setCustomValidity('');state.idea=input.value;persist();draw()};
 sel.onchange=()=>{input.setCustomValidity('');manual=!!sel.value;draw()};
 $('#start').onsubmit=e=>{e.preventDefault();const p=byPath(sel.value);if(!input.value.trim()&&p){location.hash=pathHref(p);return}
 if(!input.value.trim()){input.setCustomValidity('Describe a decision or choose a type of work.');input.reportValidity();return}
 add(input.value,0,0,p?.id)};
}
let areaSearch='',areaFilter='all';
function areasPage(){
 setView('Work areas',pacBanner('plan','Equity Analysis Toolkit','Work areas',
 'Find a decision you might face in your role. Try a fictional case, then use the six steps to review a decision of your own.',
 '<button class="primary" data-focus="match">Find a task</button>')+`<div class="wrap narrow wide cases work-menu">
 ${returnLink()}
 <p>Explore the 17 work areas on ${pub('page 2 of the DHS Equity Policy',policyLink+'#page=2')} or choose another practice situation.</p>
 <div class="mini-path"><div><strong>Can faster service widen a gap?</strong><br>Start with one caller’s question. Follow the story as far as you like.</div><a href="#trace">Begin the story</a></div>
 <div class="search-areas"><label>Find a task<input id="match" type="search" placeholder="Try a budget, training or recovery" value="${esc(areaSearch)}"></label>
 <label>Show<select id="group"><option value="all">All work areas</option>${groupNames.map((g,i)=>`<option value="${i}">${g}</option>`).join('')}<option value="more">More practice situations</option></select></label></div>
 <div class="row spread"><small id="matches" role="status"></small><button class="flat" id="reset-list">Show all</button></div>
 <div id="pathlist"></div><div class="row foot"><a href="#policy">What DHS requires</a><a href="#evidence">Research and sources</a><a href="#guide-0">The six steps</a>${returnLink()}</div></div>`);
 const filter=$<HTMLInputElement>('#match'),sel=$<HTMLSelectElement>('#group');sel.value=areaFilter;
 function draw(){
  const q=cleaned(filter.value).trim(),rank=rankAreas(q);
  const shown=paths.filter(p=>{
   if(areaFilter!=='all'&&(areaFilter==='more'?p.num:String(p.group)!==areaFilter))return false;
   if(!q)return true;
   const hay=cleaned([p.name,p.num?p.keywords.join(' '):p.terms,p.policy,p.decision].join(' '));
   return rank.includes(p as Impact)||(q.length<=2?hay.includes(' '+q+' '):q.split(' ').every(w=>hay.includes(w)));
  });
  const rows=(items: PathEntry[])=>items.map(p=>`<a class="taskline" href="${pathHref(p)}"><span class="case-number">${p.num?String(p.num).padStart(2,'0'):''}</span><span><strong>${esc(p.name)}</strong><span>${esc(p.decision)}</span></span></a>`).join('');
  const count=shown.filter(p=>p.num).length,more=shown.filter(p=>!p.num);
  $('#matches').textContent=count+' of 17 work areas · '+more.length+' additional cases';
  $('#pathlist').innerHTML=shown.length?groupNames.map((g,i)=>{const items=shown.filter(p=>p.group===i);return items.length?`<section class="taskgroup"><h2>${g}</h2>${rows(items)}</section>`:''}).join('')+(more.length?`<details class="additional" ${q||!count?'open':''}><summary>More practice situations (${more.length})</summary>${rows(more)}</details>`:''):'<p>No matches. Try a shorter phrase or choose Show all.</p>';
 }
 filter.oninput=()=>{areaSearch=filter.value;draw()};sel.onchange=()=>{areaFilter=sel.value;draw()};$('#reset-list').onclick=()=>{areaSearch=filter.value='';areaFilter=sel.value='all';draw();filter.focus()};draw();
}



const mission=`<h2>Every employee has a part</h2>
<p>The Minnesota Department of Human Services requires all employees to use equity analysis in their work to reduce disparities and improve access. That includes the person setting a meeting time, the person writing a request for proposals and the person approving a budget. Each controls a different part of the decision.</p>
<p>Equity means looking at who holds power, who can use a service and whose outcomes improve. The policy asks us to examine our own biases, work across cultures and change practices that sustain racial disparities. Its commitments to antiracism and to a multicultural and intercultural workplace reach inside the agency as well.</p>`;
const authority=`<h2>What the policy requires</h2>
 <p><strong>In daily work,</strong> use the toolkit in agency work, including planning meetings, group decisions and actions requiring leadership approval. Participate in annual learning and complete the required acknowledgments. Explain how you considered impacts and what happened afterward.</p>
 <p><strong>For a decision with prolonged or long-term effects scheduled for leadership approval,</strong> DHS requires formal equity analysis. Follow the current DHS User Guide to determine the appropriate documentation. The policy calls for the DHS analysis, the equity scan or a customized tool developed in consultation with an equity director. Use the guide to select the appropriate tool.</p>
 <p><strong>For official work,</strong> use DHS Equity, Diversity and Inclusion on InfoLink for the current toolkit and guide. Confirm the correct process with your area’s equity office. This practice space cannot submit an analysis, grant approval or record official training credit.</p>
 <p>${pub('Read the DHS Equity Policy (PDF, pages 1–5 and 7–8)',policyLink)}</p>`;
function policyPage(){
 setView('Why DHS requires equity analysis',`<article class="wrap narrow story"><div class="row spread"><a href="#home">Home</a>${returnLink()}</div>
 <div class="eyebrow">Minnesota Department of Human Services</div>
 <h1>Why DHS requires equity analysis</h1>
 <p class="lead">“Nothing about us without us” asks us to share a decision while it can still change. In Minnesota, community recommendations helped shape the policy itself.</p>
 <p>In 2015 the Cultural and Ethnic Communities Leadership Council brought recommendations to DHS after examining disparities across the agency. Those recommendations helped shape the policy approved in 2017. <a href="#areas">See where the policy applies today.</a></p>
 ${mission}
 <div class="case-note"><h3>Two things to explain</h3><p>Before a decision, explain whose experience you examined, how people could influence the choice and which risks remain. Afterward, explain what changed, how you checked and what you will do if the harm continues.</p><p>Page 2 covers everyday work and 17 areas of agency activity. The examples here are voluntary practice. Use InfoLink for the official materials.</p>
 <div class="row"><a href="#areas">Explore the 17 work areas</a><a href="#trace">See a worked example</a></div></div>
 <p>Page 3 also connects committee work, workforce development, purchasing and ongoing community involvement to the National Standards for Culturally and Linguistically Appropriate Services (CLAS). Ask who needs language assistance, how they will know it is available and who will check that it worked.</p>
 <a href="#equity">How culture, bias and power shape a decision</a>
 <h2>When “the usual way” works for only some people</h2>
 <p>Imagine your family has moved twice this year. A renewal letter goes to your previous address. A record says “no response.” What would you want someone to ask before drawing a conclusion about you?</p>
 <p>In an office where most people can count on regular mail, English-language notices and weekday phone calls, those habits can feel neutral. They become dominant cultural norms when we build them into rules and treat other ways of communicating as exceptions. Power lies with whoever sets the rules and decides what counts as evidence.</p>
 <p>When people of color experience consistently worse outcomes, ask which policies, past exclusions or funding choices may be sustaining the gap. A racial disparity warrants investigation. It cannot tell you an individual’s needs. A Minnesotan with a disability may also face a language barrier or a rural service gap. Ask what works for that person.</p>
 <div class="case-note"><h3>What Minnesotans told DHS</h3>
 <p>Participants in the 2026 Minnesota Medicaid Equity Forum raised two practical needs. People without stable housing need ways to get information without a mailing address. People who use languages other than English need tools they can use independently.</p>
 <p>During earlier renewals, DHS examined enrollment data by race, ethnicity and geography and worked with community organizations, faith leaders and local media. A statewide mailing count alone could not have guided that outreach.</p>
 <a href="#practice-communication">Try the notice simulation</a></div>
 <h2>What you gain from using the toolkit</h2>
 <p>Think about the last time someone misread your silence. Learning to ask what happened before deciding what it meant can help you listen better at work and at home. At DHS, the same skill helps you catch a problem early, explain a difficult recommendation and know when to revisit it.</p>
 <p>Inclusive leadership can start with a question in a meeting. <strong>What would we be willing to change if the people affected told us our plan would leave them out?</strong> Give people a way to answer, reserve time to change the proposal and report back on what you did.</p>
 ${authority}
 <h2>Policy and evidence</h2><p><a href="#evidence">Find the evidence for each of the 17 examples</a></p>
 <ul><li>${pub('Council report on the origins of the policy, page 20','https://mn.gov/dhs/assets/2021-legislative-report_tcm1053-502995.pdf#page=20')}</li>
 <li>${pub('DHS presentation on the toolkit, slides 22–26','https://mn.gov/dhs/assets/2022-05-10-msac-meeting-presentation_tcm1053-537673.pdf#page=22')}</li>
 <li>${pub('Council report on renewal outreach, pages 40–41','https://www.lrl.mn.gov/docs/2024/mandated/240364.pdf#page=40')}</li>
 <li>${pub('2026 Minnesota Medicaid Equity Forum, pages 3–4','https://mn.gov/dhs/assets/2026-MN-Medicaid-Equity-Forum-Report_tcm1053-760751.pdf#page=3')}</li></ul>
 <div class="row foot">${link('#areas','Explore work examples')}<a href="#guide-0">How the six steps work</a>${returnLink()}</div></article>`)
}

function whySteps(p?: PathEntry | null){
 return [
 ['Who sets the rules?',p?'Identify what is fixed and what you can change in '+p.policy.toLowerCase()+'. '+p.people:'Invite people who experience the decision, including those who have been excluded. Name which parts they can change.'],
 ['What should get better?',p?.ask||'Distinguish an agency target from a change someone can experience. Whose definition of success will guide you?'],
 ['What does the evidence hide?',p?.data||'Check whether averages hide differences by race, disability or language. Examine the rules that could produce the difference.'],
 ['Who can change the proposal?',p?'Show people the choice that remains open. Ask them to challenge your first explanation. '+p.ask+' Record their answer in their own terms.':'Ask what the people most affected want changed. Share a draft in accessible formats and agree on how to report back.'],
 ['Who carries the cost?',p?.change||'Identify the norm behind the current approach. Compare it with an alternative that removes a specific barrier.'],
 ['What makes the change possible?',p?'Make this feasible. '+p.change+' Identify the cost, time, access supports and approval needed.':'Budget for accessibility and staff time. Agree on a way to correct barriers before launch.'],
 ['What evidence would change your mind?',p?.measure||'Look for a group left worse off even if overall results improve. Set a review date and tell people how to challenge a finding.'],
 ['Can you explain your choice?',p?'Explain how the evidence shaped your recommendation. '+p.measure:'Describe a change made because someone challenged an assumption. State any disagreement and the limits of your evidence.']
 ]
}

function practicePage(p: PracticeCase){
 const trainer=state.reviews.filter(r=>r.path===p.id&&r.sample===4);
 setView(p.name,`<article class="wrap narrow story"><div class="row spread"><a href="#areas">All work examples</a>${returnLink()}</div>
 <div class="eyebrow">Self-guided simulation · ${p.name}</div><h1>${p.title}</h1>
 <p class="lead">${p.story}</p><p class="muted">Fictional practice. Choices reset when you leave. Start a practice review below to save your own notes in this browser.</p>
 <div id="moments"></div>
 <h2>Which assumption is at work?</h2><p>${p.norm}</p><p><strong>Why it matters for you</strong> · ${p.gain}</p>
 <h2>How to approach this decision</h2><p><strong>DHS policy applies here</strong> · ${p.policy}. ${pub('Check the policy (PDF)',policyLink+'#page=2')}.</p>
 ${whySteps(p).slice(0,7).map(([h,t],i)=>`<details ${!i?'open':''}><summary>${i?'Step '+i+' · '+titles[i]:'Preparation'}</summary><h3>${h}</h3><p>${t}</p>${para(guide[i][2])}<a href="#lesson-${i?C.mapping[i-1]:3}">Review the related lesson</a></details>`).join('')}
 <div class="case-note"><h3>Practice the full review</h3><p>${p.decision}</p>
 <p>Use the suggestions as questions to explore. The worksheet starts blank so you can distinguish evidence from assumptions. Practice only. Never enter personal or case details.</p>
 <div class="row"><button class="primary" id="use-example">${trainer.length?'Start another review':'Start practice review'}</button>${trainer.map((r,i)=>`<a href="${reviewURL(r)}">Resume practice ${i+1}</a>`).join('')}</div></div>
 <div class="row foot"><a href="#policy">Why DHS requires this</a><a href="#briefs">Prepare with cultural briefs</a>${returnLink()}</div></article>`);
 $('#use-example').onclick=()=>add(p.decision,4,0,p.id);
 const where=$('#moments');
 function round(n: number,first?: string){
  const choices=n?[['c',p.c],['d',p.d]]:[['a',p.a],['b',p.b]];
  if((paths.indexOf(p)+n)%2)choices.reverse();
  const section=document.createElement('section');section.className='turn';
  section.innerHTML=`<span class="eyebrow">Decision ${n+1} of 2</span>${n?'<p>'+p.turn+'</p>':''}<h2 tabindex="-1">${n?'What would you do now?':'What would you try first?'}</h2>${choices.map(([k,t])=>`<button class="option" aria-pressed="false" data-pick="${k}">${t}</button>`).join('')}<div class="result" role="status"></div>`;
  where.append(section);if(n)$('h2',section).focus();
  section.onclick=e=>{
   const el=(e.target as Element).closest<HTMLElement>('[data-pick]');if(!el)return;
   while(section.nextElementSibling)section.nextElementSibling.remove();
   for(const b of $$('[data-pick]',section))b.setAttribute('aria-pressed',String(b===el));
   const result=$('.result',section);
   result.innerHTML=`<h3 tabindex="-1">What follows</h3><p>${p['f'+el.dataset.pick as 'fa' | 'fb' | 'fc' | 'fd']}</p>${n?`<p><strong>Your two decisions</strong> · ${first==='a'?(el.dataset.pick==='c'?'Both choices left an access question open. Revisit the first decision with the following question in mind.':'Your second choice addressed a new barrier. Return to the first one before moving ahead.'):(el.dataset.pick==='c'?'You questioned the initial practice. Check whether the later choice preserves the access you intended.':'You tested the original assumption and responded to a second barrier. Now look for evidence that the changes worked.')}</p><p>${p.ask}</p><p><strong>Check the result</strong> · ${p.measure}</p><button class="flat" id="replay">Try again</button>`:'<button class="primary" id="next-turn">See what happens next</button>'}`;
   $('h3',result).focus();
   $('button',result).onclick=n?()=>{where.innerHTML='';round(0);$('h2',where).focus()}:()=>{$('#next-turn').remove();round(1,el.dataset.pick)};
  }
 }round(0)
}

'use strict';
const stepsFor=(p: Impact)=>[
 ['Who can still change the decision?',p.people],
 ['What should people experience?',p.ask],
 ['What can the records tell us?',p.data],
 ['How could you invite a different view?', '“'+p.voice+'”'],
 ['What would shift the burden?',p.change],
 ['Who can put the change into practice?',p.owner],
 ['What would prompt another decision?',p.measure],
 ['How could you report the result?',p.report]
];
const handoffs=[
 'Check which parts of the proposal come from an approved rule and which parts reflect a local habit. Who could revise each one?',
 'Ask who has a reasonable chance to complete the process under each proposed deadline. What would the proposal need to fund?',
 'Price the support people asked for but never received. Who pays for it today in time, money or lost access?',
 'Which experiences would disappear from the plan if your team counted only what the existing system records?',
 'Which leader can resolve conflicting directions across teams? Decide how the person waiting will hear back.',
 'Which assignments get time and recognition in the work plan? Compare the time people have left for other opportunities.',
 'Would the proposed change work at a site with different staffing, infrastructure or language needs? Include that site in the test.',
 'What task should someone be able to perform at work? Test it across shifts and communication formats.',
 'Who can correct a mistaken entry or reopen a request? Walk through what happens after a handoff fails.',
 'Which concerns can reach the committee without exposing an employee? Who has authority to respond to the recommendation?',
 'Which variation in language, names or assistive technology could make a transaction fail? Budget for a test from start to finish.',
 'Which expectations can someone learn after hiring? Check who gets time, coaching and access to that knowledge.',
 'Show partners the choice that is still open. Agree on how to record disagreement and who will communicate the result.',
 'What evidence of usable service should a provider supply? Check the proposed measure and remedies with procurement staff.',
 'Who faces harm first if this process stops? Test a backup route and how people will learn that it works again.',
 'Follow a request to the point where a person gets the service they chose. Where might the record show an earlier finish?',
 'Which words in a note or email might lead the next person to act on an assumption? Check how the person could correct it.'
];
function otherPerspective(p: Impact){return handoffs[p.num-1]}
const backCase=()=>sessionCase?`<a href="${pathHref(sessionCase)}">Return to ${esc(sessionCase.name)}</a>`:'';
const caseLinkFor=(p: Impact,n: number)=>`<a href="#lesson-${n}">Lesson ${n} · ${esc(L[n-1].title)}</a>`;
const evidenceFor=(p: Impact)=>`<p>${esc(p.evidence)}</p><p class="smallcite">${pub(p.source,p.url)}</p>`;
const policyNote=()=>`<p class="muted">The cases and numbers are fictional. The linked research explains the issue. Check current DHS guidance before acting on an actual decision.</p>`;
function frame(p: PathEntry | null | undefined,n: number,r?: Review){
 if(r?.trace)return traceHint(n);
 const [h,t]=p?.num?stepsFor(p)[n]:whySteps(p)[n];
 const extra=byPath(r?.second);
 return `<aside class="purpose-tip"><span class="eyebrow">${p?.num?(n===7?'Fictional report · ':'Example · ')+esc(p.name):'Consider this'}</span><strong>${esc(h)}</strong>${para(t)}
 ${p?.num&&n===7?'<small>Use your own practice observations below. This example is excluded from your brief.</small>':''}
 ${p?.num?`<details><summary>Apply this to your decision</summary>${para(otherPerspective(p))}${n===3?para('Ask which part of your own routine should change. Confirm a person’s preference before using it.'):''}</details>`:''}
 ${extra?.num?`<div class="second"><b>Also consider ${esc(extra.name)}</b>${para(otherPerspective(extra))}<a href="${pathHref(extra)}">Open the second case</a></div>`:''}
 <div class="row">${p?`<a href="${pathHref(p)}">Review the case</a>`:'<a href="#areas">Find an example</a>'}<a href="#policy">Policy and purpose</a></div></aside>`
}
const caseMemory=new Map<string, CaseMemory>();
let sessionCase: Impact | null=null;
const caseLevels=[['Foundational','What might we miss?'],['Intermediate','How could we respond?'],['Advanced','Did the change help?']];
const roleNames={staff:'Staff',ally:'Ally',leader:'Leader'};
function showRole(p: Impact,m: CaseMemory){
 const role=m.role;
 return `<section class="role-practice"><h3>What could you do here?</h3>
 <p>Try the role closest to your work, or see how a colleague could help. Anyone can act as an ally.</p>
 <div role="group" class="row role-pills" aria-label="Choose a role">${Object.entries(roleNames).map(([id,label])=>`<button data-role="${id}" aria-pressed="${id===role}">${label}</button>`).join('')}</div>
 <div class="role-answer" aria-live="polite">${para(levelRole(p,m))}</div></section>`
}
function impactPage(p: Impact){
 const trainer=state.reviews.filter(r=>r.path===p.id&&r.sample===4&&!r.trace);
 sessionCase=p;
 if(!caseMemory.has(p.id))caseMemory.set(p.id,{level:0,role:'staff',answers:['','']});
 const m=caseMemory.get(p.id)!;
 setView(p.name,`<article class="wrap narrow story impact"><div class="row spread"><a href="#areas">Back to work areas</a>${returnLink()}</div>
 <div class="eyebrow">${String(p.num).padStart(2,'0')} / 17 · ${esc(p.name)}</div><h1>${esc(p.decision)}</h1>
 <div class="scenario"><p class="lead">${esc(p.story)}</p></div>
 <div class="row spread"><small>This story is fictional. You can read, listen or reflect without answering.</small>
 </div>
 <p class="gentle-guide">Start with the first question or choose the one that speaks to your work.</p><div class="levelbar" role="group" aria-label="Practice level">${caseLevels.map(([name,h],i)=>`<button data-level="${i}" aria-pressed="${i===m.level}"><span>${i+1} · ${name}</span><strong>${h}</strong></button>`).join('')}</div>
 <div id="level-body"></div>
 <section class="case-note launch"><h2>Want to try the six steps?</h2><p>This optional worksheet uses the same case. Each step offers an example. Use fictional details. Only what you write goes into your answers.</p>
 <div class="row"><button class="primary" id="use-example">${trainer.length?'Start another review':'Start practice review'}</button>${trainer.map((r,i)=>`<a href="${reviewURL(r)}">Resume practice ${i+1}</a>`).join('')}<a href="#home">Use a different decision</a></div></section>
 <details class="steps-preview"><summary>Walk through the six steps</summary>
 ${stepsFor(p).slice(0,7).map(([h,t],i)=>`<h3>${i?'Step '+i+' · '+titles[i]:'Preparation'}</h3><strong>${esc(h)}</strong>${para(t)}${caseLinkFor(p,i?C.mapping[i-1]:3)}`).join('')}</details>
 <details class="case-research"><summary>What supports this example?</summary>${evidenceFor(p)}${policyNote()}${pub('DHS Equity Policy, page 2',policyLink+'#page=2')} · <a href="#evidence">Research and sources</a></details>
 <h2>Where else does this decision matter?</h2>
 ${p.also.map(id=>{const t=byPath(id) as Impact;return `<p>${otherLink(t)}<br>${esc(otherPerspective(t))}</p>`}).join('')}
 <div class="row foot"><a href="${pathHref(byPath(p.related)!)}">More practice · ${esc(byPath(p.related)!.title)}</a><a href="#areas">All work areas</a></div></article>`);
 const levelBody=$('#level-body');
 function branching(n: number){
  const k=m.answers[n];
  let keys: ('a' | 'b' | 'c' | 'd')[]=n?['c','d']:['a','b'];if((p.num+n)%2)keys.reverse();
  return `<div class="turn"><span class="eyebrow">${n?'The situation changes':'Your first decision'}</span>
  ${n?para(p.turn):''}<h2 tabindex="-1">${n?'How would you adjust?':'Which approach would you try?'}</h2>
  ${keys.map(v=>`<button class="option" data-pick="${v}" aria-pressed="${v===k}">${esc(p[v])}</button>`).join('')}
  <div class="result" role="status">${k?`<h3 tabindex="-1">Something to consider</h3>${para(p['f'+k as 'fa' | 'fb' | 'fc' | 'fd'])}`:''}</div></div>`
 }
 function draw(focus?: string){
  stopListening();
  const i=m.level;
  for(const el of $$('[data-level]'))el.setAttribute('aria-pressed',String(Number(el.dataset.level)===i));
  const detail=`<section class="thinking"><h3>What might be under the surface?</h3>${para(p.norm)}<p>Which part of your own routine would you ask someone else to question? What could you change without asking them to explain their identity?</p><a href="#equity">Culture, bias and power in practice</a></section>`;
  const cues=`<section><h3>Try saying it</h3><blockquote>“${esc(p.voice)}”</blockquote><p>Offer only options you can arrange. Invite a correction and explain what the person can still change.</p><a href="#briefs">Prepare with a cultural brief</a></section>`;
  const advanced=`<section class="check-result"><h2 tabindex="-1">Would this be enough to decide?</h2>
  <p>${esc(p.ask)}</p>
  <div class="outcome"><span class="eyebrow">Fictional report to participants</span>${para(p.report)}</div>
  <p>Before accepting the result, ask who was counted, whose experience is missing and what else could explain the change.</p>
  ${testClaim(p,m)}<details><summary>Compare your reasoning</summary><h3>Evidence to seek</h3>${para(p.data)}<h3>When to act again</h3>${para(p.measure)}<h3>Responsibility for the change</h3>${para(p.owner)}</details>
  <h3>Trace a second impact</h3>${para(otherPerspective(byPath(p.also[0]) as Impact))}<p>Record who will resolve that issue, how people will get the results and how they can correct your account.</p>
  <a href="#trace">Explore the story · Can faster service widen a gap?</a></section>`;
  levelBody.innerHTML=(i===0?branching(0)+detail:i===1?(m.answers[0]?`<p><b>Your first choice</b> · ${esc(p[m.answers[0] as 'a' | 'b'])}</p>`:'')+branching(1)+cues:advanced)+showRole(p,m)+
   `<div class="row level-next">${i?`<button class="flat" data-go="${i-1}">Back to ${caseLevels[i-1][0]}</button>`:''}${i<2?`<button class="primary" data-go="${i+1}">${i?'Did the change help?':'How could we respond?'}</button>`:'<button class="flat" data-retry>Try the case again</button>'}</div>`;
  readSection(levelBody, 'Listen to this practice level');
  if(focus){const el=focus==='pick'?$('.result h3',levelBody):$('h2',levelBody);el.focus({preventScroll:true});(focus==='pick'?el:$('.levelbar')).scrollIntoView({block:'start'})}
 }
 $('.levelbar').onclick=e=>{const t=(e.target as Element).closest<HTMLElement>('[data-level]');if(t){m.level=Number(t.dataset.level);draw()}};
 levelBody.onclick=e=>{
  const t=(e.target as Element).closest('button');if(!t)return;
  if(t.dataset.pick){if(!m.level&&m.answers[0]!==t.dataset.pick)m.answers[1]='';m.answers[m.level]=t.dataset.pick;draw('pick')}
  if(t.dataset.go){m.level=Number(t.dataset.go);draw('go')}
  if(t.dataset.role){stopListening();m.role=t.dataset.role;for(const el of $$('[data-role]'))el.setAttribute('aria-pressed',String(el===t));$('.role-answer').innerHTML=para(levelRole(p,m));readSection(levelBody,'Listen to this practice level')}
  if(t.dataset.claim){stopListening();m.claim=t.dataset.claim;for(const el of $$('[data-claim]'))el.setAttribute('aria-pressed',String(el===t));const box=document.createElement('div');box.innerHTML=testClaim(p,m);$('.claim .reason').innerHTML=$('.reason',box).innerHTML}
  if(t.hasAttribute('data-retry')){m.claim='';m.level=0;m.answers=['',''];draw('go')}
 };
 $('#use-example').onclick=()=>add(p.decision,4,0,p.id);
 draw();
 bindKelly(p.id);
}
// One DSD Kelly recordings of the published case introductions. The browser only
// requests fixed, reviewed audio assets. No selections or worksheet notes leave the page.
let spoken: HTMLAudioElement | null=null;
function stopListening(){
 const active=spoken;
 spoken=null;
 if(active){
  active.pause();
  active.removeAttribute('src');
  active.load();
 }
 const btn=$('#listen-case');
 if(btn){btn.textContent='';$('#voice-state').textContent=''}
}
function bindKelly(id: string){
 return; // Owner, 2026-12-21: no narration here.
 const btn=$('#listen-case'),status=$('#voice-state');
 const src='/equity-analysis/media/cases/'+id+'.mp3';
 btn.textContent='Listen to Kelly read the introduction';
 btn.onclick=()=>{
  if(spoken&&!spoken.paused){spoken.pause();return}
  const recording=spoken||new Audio(src);
  spoken=recording;
  const fail=()=>{
   if(spoken!==recording)return;
   stopListening();
   status.textContent='Kelly’s narration is unavailable. You can still read the introduction here.';
  };
  recording.onerror=fail;
  recording.onplaying=()=>{
   if(spoken!==recording)return;
   btn.textContent='Pause narration';
   status.textContent='Playing the introduction';
  };
  recording.onpause=()=>{
   if(spoken!==recording||recording.ended)return;
   btn.textContent='Resume narration';
   status.textContent='Paused';
  };
  recording.onended=()=>{
   if(spoken!==recording)return;
   stopListening();
   status.textContent='Introduction complete';
  };
  status.textContent='Loading Kelly’s narration…';
  recording.play().catch(fail);
 };
}
addEventListener('pagehide',stopListening);

'use strict';
const references=[
 ['Minnesota DHS · Equity Policy, pp. 1–3 and 6–8',policyLink,'The agency describes who is responsible, where to apply the toolkit, when formal review is required and how power shapes equity. Page 2 is the source of the 17 work areas.'],
 ['Minnesota DHS · Medicaid Services Advisory Committee, slides 22–26','https://mn.gov/dhs/assets/2022-05-10-msac-meeting-presentation_tcm1053-537673.pdf#page=22','DHS presents the six steps, from identifying desired outcomes through evaluation and communication. The practice questions here illustrate how to use them.'],
 ['Minnesota Management and Budget · Equity Analysis Toolkit, A Quick Guide','https://mn.gov/mmb-stat/equal-opportunity/office-of-inclusion/equity-analysis-toolkit.pdf','The statewide guide offers related questions about power, participation and outcomes. Follow current DHS guidance for DHS work.'],
 ['Tervalon and Murray-García · Cultural humility (1998)','https://pubmed.ncbi.nlm.nih.gov/10073197/','This article on medical education connects ongoing self-examination to unequal power and partnership. We apply those ideas to agency decisions.'],
 ['Moynihan, Herd and Harvey · Administrative burden (2015)','https://doi.org/10.1093/jopart/muu009','The authors distinguish what people must learn, the effort of meeting requirements and the psychological cost of dealing with government.'],
 ['National CLAS Standards · Language access and accountability','https://thinkculturalhealth.hhs.gov/assets/pdfs/EnhancedNationalCLASStandards_Revised_June2025.pdf','These health care standards address communication, qualified language assistance, community partnership and evaluation. DHS includes them in its equity policy on page 3.'],
 ['Minnesota Medicaid Equity Forum · Community perspectives, pp. 3–4','https://mn.gov/dhs/assets/2026-MN-Medicaid-Equity-Forum-Report_tcm1053-760751.pdf#page=3','Participants described problems with relying on a mailing address and the need for translated tools that people can use independently. These accounts guide questions about access.'],
 ['Minnesota Statutes, section 10.65 · Government-to-government relationships','https://www.revisor.mn.gov/statutes/cite/10.65','Minnesota distinguishes formal Tribal consultation from general public engagement. Consult the appropriate agency staff early when a proposal may have Tribal implications.'],
 ['Peace Corps · Culture Matters, exercise 1.3, p. 10','https://files.peacecorps.gov/multimedia/pdf/library/T0087_Culture_Matters.pdf#page=20','The cultural iceberg helps us separate what happened from what we think it means.'],
 ['IDI · Intercultural Development Continuum','https://idiinventory.com/idc','The five orientations inform the reflection questions here. The questions invite you to reflect on your choices. They do not assess anyone.'],
 ['Institute for Healthcare Improvement · Establishing measures','https://www.ihi.org/library/model-for-improvement/establishing-measures','Ask the people affected what matters, compare outcomes over time and check for unintended effects.'],
 ['Institute for Healthcare Improvement · Testing changes','https://www.ihi.org/library/model-for-improvement/testing-changes','Start small, listen to people who experience the change and try it under different conditions before expanding.'],
 ['J-PAL · Medicaid renewal outreach in Wisconsin','https://www.povertyactionlab.org/evaluation/impact-outreach-and-assistance-navigators-medicaid-renewals-united-states','This randomized study of recorded outreach gives us another possible explanation to investigate. Our example of scheduled conversations is fictional.']
];
const refLink=(i: number)=>pub(references[i][0],references[i][1]);
const goBack=()=>`<div class="row spread"><a href="#areas">Back to work areas</a>${backCase()}${returnLink()}</div>`;
function researchPage(){
 setView('Research and sources',`<article class="wrap narrow story evidence">${goBack()}
 <div class="eyebrow">How to use the evidence</div><h1>Research and sources</h1>
 <p class="lead">DHS policy sets the expectations for agency work. The cases, choices, practice levels and example results are teaching materials. The numbers do not describe DHS performance.</p>
 <p>Studies from other settings can help you spot a risk. Check whether the same conditions exist here before you draw a conclusion. The links below open in a new tab.</p>
 <a href="#trace">Explore the renewal story</a><h2>Policy, practice and culture</h2>
 ${references.map(([name,url,point])=>`<div class="citation">${pub(name,url)}${para(point)}</div>`).join('')}
 <h2>What informs each work area?</h2>
 ${impacts.map(p=>`<details><summary>${p.num}. ${esc(p.name)}</summary>${evidenceFor(p)}<a href="${pathHref(p)}">${esc(p.decision)}</a></details>`).join('')}
 <div class="row foot"><a href="#policy">What DHS requires</a><a href="#equity">Culture, bias and power</a><a href="#areas">Find a decision</a></div></article>`)
}
function equityPage(){
 setView('Culture, bias and power',`<article class="wrap narrow story">${goBack()}
 <div class="eyebrow">Working across differences</div><h1>Who is expected to adapt?</h1>
 <p class="lead">A partner asks for time to discuss a proposal with others. A staff member records “no position.” The deadline passes. Whose way of reaching a decision did the timetable favor?</p>
 <p>The request could reflect a commitment to the people the partner represents, a concern about the proposal or a scheduling conflict. Start by checking. “What needs to happen before you can respond? The cost estimate closes Friday, but the service hours are open until next month.”</p>
 <h2>Use a 360-degree approach</h2><p>Everyone brings cultural expectations to work. Two people with a shared identity may disagree about what respect, independence or accountability looks like. People from different communities may also share an approach. Anyone can reinforce a barrier or act as an ally. Responsibility for changing a rule rests with whoever has authority over it.</p>
 <h3>Look below the surface</h3><p>The iceberg is a way to separate observations from interpretations. Above the water, you can see a request for time and a deadline. Below it are possibilities to investigate, including past exclusion, an expectation of instant agreement or a need to consult. Test your explanation with people who know the process. Avoid assigning a motive or an intercultural score to anyone.</p>
 <div class="case-note"><h3>Try changing your part first</h3><p>Staff can correct the record to “requested time to consult.” An ally can ask which decisions can wait and arrange an accessible way to respond. A leader can keep the choice open, fund participation and explain which recommendation changed the plan. A partner can disagree without having to speak for an entire community.</p>
 <a href="#practice-engagement">Try a decision about collective input</a></div>
 <p class="smallcite">${refLink(3)}</p>
 <h2>A shared vocabulary</h2>
 <h3>Equity</h3><p>Examine who has influence, who carries the cost and who benefits. Change a condition that predictably blocks opportunity, then check whether the difference in outcomes narrowed. A standard deadline can require very different amounts of effort.</p>
 <h3>Access and accessibility</h3><p>Access means someone can reach and use an opportunity. Accessibility means a format, environment or process is designed so people with different abilities can participate. A screen reader may work perfectly with a form that still requires a phone number someone does not have.</p>
 <h3>Dominant cultural norms and bias</h3><p>A norm becomes dominant when the organization builds one familiar way of working into its rules. Bias can shape what we treat as evidence. If only immediate spoken replies count, the person setting the agenda has already limited whose views can shape the decision.</p>
 <h3>Racism and intersecting barriers</h3><p>Racism can operate through practices that systematically disadvantage people by race. Examine how historic exclusion or unequal treatment might affect who gets referred, believed, funded or served. A gap is a reason to investigate. It cannot establish an individual’s intent. Race, disability, language and geography can interact. Ask which conditions change the outcome and protect people from identification.</p>
 <h3>Cultural humility</h3><p>Question what your own role allows you to take for granted. Ask how someone wants to take part and make room for correction. If a partner disagrees with your account, record the disagreement and explain how it affected your choice. A cultural brief is a starting point for inquiry.</p>
 <h3>Administrative burden</h3><p>Consider the time it takes to learn a process, the effort of following it and the stress of being questioned or losing help. If a new rule saves the agency time, find out whether that work moved to a household, colleague or community organization.</p>
 <p class="smallcite">${refLink(4)}</p>
 <h2>Ask what the situation calls for</h2>
 <p>Offer time, accessible formats, qualified language assistance and a way to respond privately. Check the person’s preference. Never ask a coworker to represent an entire group. When a decision involves Tribal Nations, check the applicable government-to-government process with the agency’s Tribal relations staff early. A survey cannot stand in for consultation.</p>
 <p class="smallcite">${refLink(5)}<br>${refLink(7)}</p>
 <div class="row foot">${link('#areas','Choose a work area')}<a href="#briefs">Cultural briefs</a><a href="#evidence">Research and sources</a>${returnLink()}</div></article>`)
}

const renewalRoles = [
  {
    staff: {
      action: 'Someone calls again about the same question. Ask what they want to do on their own and where they would welcome help. Record the unanswered question in the usual case notes.',
      say: 'I’m glad you called back. What would you like to feel sure about before you sign?',
      check: 'Can the next person who answers pick up where you left off without asking the caller to start over?'
    },
    ally: {
      action: 'A colleague notices that people keep missing callbacks. Offer to bring the pattern to the reporting team without naming the colleague. Ask how the team counts calls that go to voicemail.',
      say: 'I’d like us to check how often someone got an answer before the deadline. Can we tell from this report?',
      check: 'Does the report distinguish a call attempt, a conversation and a question someone actually resolved?'
    },
    leader: {
      action: 'Keep the expansion decision open. Ask the team to compare on-time renewals for people who requested help and people who chose self-service. Include everyone due to renew, even those who never opened the form.',
      say: 'I want to understand what changed for people who counted on us to call them back.',
      check: 'Can you account for all 1,000 people in each period and show which group saw its on-time completion rate fall?'
    }
  },
  {
    staff: {
      action: 'A caller tells you the usual callback falls during their shift. Offer times you can arrange, ask about language or communication preferences and agree on a backup if the call falls through.',
      say: 'I can offer two other times. Would either work for you? What should we do if we miss each other?',
      check: 'Did you reach the person in the agreed window with the support they requested, in time to act?'
    },
    ally: {
      action: 'Work with a colleague who schedules interpreters. Walk through a test booking together, from choosing a time to joining the call. If the interpreter receives a different time, help the scheduling team correct it.',
      say: 'Could we try this together? I’d like to see what each person receives when someone reschedules.',
      check: 'After a time change, can the caller, interpreter and staff member all join the same conversation?'
    },
    leader: {
      action: 'Ask people who missed calls which hours would help. Protect paid staff time for a four-week trial during those hours. Assign someone each day to flag unresolved requests approaching a deadline for authorized review.',
      say: 'I’ll arrange coverage. Let’s review missed connections each week and adjust the hours using what people tell us.',
      check: 'Did the team offer the hours people requested, and did fewer people miss deadlines while waiting for help?'
    }
  },
  {
    staff: {
      action: 'Of 200 people who requested help, 40 still missed the deadline. Review the cases you handle for unanswered requests. Flag any that need follow-up and share recurring barriers without identifying anyone.',
      say: 'I see we called, but I’m unsure whether you got what you needed. What was still unresolved?',
      check: 'For each unresolved request you flagged, who took responsibility and how did the person learn what happens next?'
    },
    ally: {
      action: 'Among people who requested help, on-time completion rose from 50% to 80%. Invite community partners to help check who struggled to request a callback in the first place. Offer a way to respond outside the online form.',
      say: 'I’m concerned our numbers miss people who couldn’t book a call. Where would you start looking?',
      check: 'Can you show how feedback from someone outside the booking system changed what the team will test next?'
    },
    leader: {
      action: 'Keep callback hours funded while you investigate the remaining 10-point gap. Compare both groups with their original results. Set a date to share the findings in accessible formats and reconsider expansion with community partners.',
      say: 'I’m encouraged that 160 of 200 finished on time. Before we expand, I want to understand what happened for the other 40.',
      check: 'Do gains hold across renewal cycles without families taking on more unpaid work or self-service completion slipping below 90%?'
    }
  }
];

'use strict';
// Selections here live only on the open page. The existing review and its six steps are separate.
const renewal={role:'staff',trial:'',repair:'',decide:'',seen:false,open:new Set<string>()};
const journey=[
 ['Foundational','Who might the average leave out?','Look at who finished on time.'],
 ['Intermediate','What would make help easier to get?','Listen to what people asked for.'],
 ['Advanced','Did the change help?','Weigh the results before expanding.']
];
const renewalLink=(i: number)=>i?'#trace-'+(i+1):'#trace';
function exploreMore(id: string,title: string,body: string){
 return `<details class="deeper" data-layer="${id}" ${renewal.open.has(id)?'open':''}><summary>${title}</summary><div>${body}</div></details>`
}
function renewalBar(i: number){
 return `<div class="path-control"><details class="itinerary"><summary><span>Part ${i+1} of 3 · ${journey[i][0]}</span><span class="jump-label">See all parts</span></summary>
 <nav aria-label="Three parts of the renewal story">${journey.map(([level,q,help],j)=>`<a href="${renewalLink(j)}" ${i===j?'aria-current="step"':''}><small>${j+1} · ${level}</small><b>${q}</b><span>${help}</span></a>`).join('')}</nav></details>
 </div>`
}
function renewalRoleContent(i: number){
 const r=renewalRoles[i][renewal.role as Role];
 return `<p>${esc(r.action)}</p><blockquote>“${esc(r.say)}”</blockquote><p><strong>One thing to check</strong><br>${esc(r.check)}</p>`
}
function practiceRole(i: number){
 return `<section class="role-practice"><h2>${['Where could you help?','What could you change?','How would you follow through?'][i]}</h2>
 <p>Choose a role to see what you might say and do. Anyone can be an ally.</p>
 <div role="group" class="row role-pills" aria-label="Explore a role">${Object.entries(roleNames).map(([id,label])=>`<button data-role="${id}" aria-pressed="${id===renewal.role}">${label}</button>`).join('')}</div>
 <div class="role-answer" aria-live="polite" aria-atomic="true">${renewalRoleContent(i)}</div></section>`
}
const renewalOptions: Record<RenewalQuestion, Record<string, [string, string]>>={
 trial:{
  yes:['I’d expand and keep an eye on late renewals.','More people finished on time. That’s worth celebrating. Before extending the change, take a look at what happened to the people who counted on a call.'],
  ask:['I’d like to know who was able to finish on time.','That question makes room for someone who tried to get help and never reached us. Let’s include everyone who was due to renew.']
 },
 repair:{
  guide:['I’d make the wording clearer and ask people to try it.','A clearer question may help someone sign with confidence. What would that change for the person who is at work every time we call?'],
  both:['I’d also set aside time for calls when people can answer.','A conversation at a time someone can manage could help. Ask which support they used. If the wording changes too, we’ll want to know what made the difference.']
 },
 decide:{
  expand:['Expand now and keep checking the results.','More people finished, but 40 of the 200 who asked for help still missed the deadline. If we open this to more people, who will protect time for callbacks as demand grows?'],
  continue:['Keep both options, adjust the support and check again.','This is the approach we’d recommend here. Protect call time, ask who still couldn’t get help and set a date to reconsider expansion. What would persuade you it was safe to go ahead?'],
  change:['Change how people ask for help before the next trial.','That could reach people who never managed to book. Invite them to try a second way to ask for help. Keep reliable support in place as you compare the two.'],
  pause:['Pause the new approach while we investigate.','A pause may be warranted if people face immediate harm. Who would lose a way to renew that works for them? Agree on a reliable alternative before any interruption.']
 }
};
function renewalChoice(group: RenewalQuestion,label: string){
 const chosen=renewal[group], options=renewalOptions[group];
 return `<section class="turn" aria-labelledby="question-${group}"><h2 id="question-${group}">${label}</h2><div id="${group}">
 ${Object.entries(options).map(([key,[text]])=>`<button class="option" data-${group}="${key}" aria-pressed="${key===chosen}">${text}</button>`).join('')}</div>
 <div class="result" id="${group}-answer" role="status">${chosen?options[chosen][1]:''}</div>
 ${group==='trial'?'':'<small>You can change your mind or simply read on.</small>'}</section>`
}
const renewalRows=[
 ['Self-service',['71.25%','570 of 800'],['90%','720 of 800'],['90%','720 of 800']],
 ['Asked for help',['75%','150 of 200'],['50%','100 of 200'],['80%','160 of 200']],
 ['Everyone',['72%','720 of 1,000'],['82%','820 of 1,000'],['88%','880 of 1,000']]
];
function renewalTable(full=false){
 return `<table class="result-table${full?' all-periods':''}"><caption>Who finished by the deadline? <small>Fictional figures</small></caption>
 <thead><tr><th scope="col">People due to renew</th><th scope="col">Before</th><th scope="col">After moving online</th>${full?'<th scope="col">After the trial</th>':''}</tr></thead>
 <tbody>${renewalRows.map(([group,...row])=>`<tr><th scope="row">${group}</th>${row.slice(0,full?3:2).map(([rate,count])=>`<td><strong>${rate}</strong><small>${count}</small></td>`).join('')}</tr>`).join('')}</tbody></table>
 <p class="table-note">Each period includes 1,000 people due to renew, even those who never opened the form. We grouped them by the help they requested beforehand. Different people were due each time.</p>`
}
function renewalBasics(){
 return `<h1>Can faster service widen a gap?</h1>
 <p class="lead">A team moves a renewal process online and shifts part of the phone budget to software. Within a month, the share of people finishing on time rises from 72% to 82%. The team wants to expand.</p>
 <blockquote class="invitation">“I can use the site. I needed to check what the question meant before signing.”</blockquote>
 <p class="quiet">This is a fictional story. Take it one question at a time. You can listen, choose a response or simply follow along. Nothing is scored.</p>
 ${renewalChoice('trial','What would you do next?')}
 <button class="flat" id="just-read" aria-controls="split" ${renewal.seen?'hidden':''}>Keep reading without choosing</button>
 <section id="split" ${renewal.seen?'':'hidden'}><h2 tabindex="-1">${journey[0][1]}</h2>
 <p>Think of the person waiting for an answer before signing. Among the 200 people who asked for help, <strong>50 fewer finished on time.</strong> That’s easy to miss because 150 more people finished through self-service.</p>
 ${renewalTable()}
 <p>People who asked for help went from slightly ahead to 40 percentage points behind. A missed deadline tells us where to look. We still need to ask what happened.</p>
 ${exploreMore('effort','Whose time did we save?',`<p>Imagine taking a break at work to call, waiting on hold, then explaining the same question again. The team might see a shorter line at the office. You might have spent your lunch break looking for an answer.</p>
 <p>Researchers call this <strong>administrative burden</strong>. It includes learning what to do, the work of doing it and the worry that comes with getting it wrong. Whose time, effort and peace of mind count when we describe the service as faster?</p><p>${refLink(4)}</p>`)}
 ${practiceRole(0)}
 <div class="takeaway"><strong>What we know so far</strong><p>We’ve found a gap. We can take it seriously while staying open to what people tell us about it.</p></div>
 <div class="journey-next"><a class="primary" href="#trace-2">Hear what people needed</a></div></section>`
}
function acrossTeams(){
 return exploreMore('teams','Where does your work fit in this story?',`<p>You can help shape someone’s experience even if you never answer the phone.</p>
 ${[
 ['engagement','Ask people who missed the deadline what they would change. Offer phone, text or partner-supported feedback. Ask permission before sharing an account.'],
 ['budgets','Count the time families spend seeking help alongside software savings, repeat calls and interpreter time. Protect paid hours for callbacks.'],
 ['modernization','Can you save your place and request a call without starting over? Try that with translated instructions and assistive technology.'],
 ['procurement','Check whether the agreement counts an attempted call or a conversation that answered someone’s question. Who follows up when a call goes unanswered?'],
 ['delivery','Agree on a time and format. Ask whether the person has what they need to finish and who should follow up.'],
 ['recovery','If scheduling fails, offer an accessible backup. Keep the original request time and flag approaching deadlines for someone authorized to review them.']
 ].map(([id,copy])=>`<p>${otherLink(byPath(id)!)}<br>${copy}</p>`).join('')}`)
}
function renewalAdapt(){
 return `<h1>${journey[1][1]}</h1>
 <p>After renewals moved online, only half the people who asked for help finished on time. One person wanted to understand a question before signing. Another tells us something different.</p>
 <blockquote class="invitation">“I work when you call.”</blockquote>
 <p>Staff also tell us that some interpreter callbacks never connected. What could we change on our end?</p>
 ${renewalChoice('repair','What would you try first?')}
 <h2>Whose idea of independence are we using?</h2>
 <p>Our team might count a renewal as independent when nobody calls us. For the person signing, independence might mean getting an answer and making their own decision.</p>
 <p>Try asking, “Which part would you like to handle yourself? Where would it help to have someone alongside you?”</p>
 ${exploreMore('ice','The cultural iceberg · What might we be assuming?',`<p><strong>Above the surface</strong> we see a missed call. Even a note like “didn’t cooperate” adds a judgment the call record cannot support.</p>
 <p><strong>Below the surface</strong> we might find a work schedule, a need for privacy, previous experiences with government or a wish to consult someone trusted. Our own belief that people can answer during office hours belongs here too.</p>
 <p>Start with what you know. “We missed each other on Tuesday. What would make it easier to connect?” Ask before arranging support. People who share a culture can want different things.</p>
 <p>${refLink(8)}<br>${refLink(3)}</p>`)}
 ${exploreMore('idi','A 360-degree reflection · How am I seeing this?',`<p>Everyone brings cultural expectations to this decision. Anyone can reinforce a barrier or act as an ally. People who set hours and budgets have particular power to change them.</p>
 <p>The Intercultural Development Inventory (IDI) uses a model with five ways of approaching cultural differences. Try these questions privately. They invite reflection on your own practice. The three parts of this story never measure or assign an IDI orientation.</p>
 <dl class="reflection">${[
 ['Denial','Whose experience might I have missed by looking only at completed forms?'],
 ['Polarization','Have I divided callers into “responsible” and “difficult” based on when they answer?'],
 ['Minimization','I gave everyone the same deadline. How much time did different people actually have after we answered their questions?'],
 ['Acceptance','What might choosing for yourself mean to someone who wants to consult a trusted person?'],
 ['Adaptation','What can I change in the way I explain, schedule or follow up, based on what this person tells me?']
 ].map(([t,q])=>`<dt>${t}</dt><dd>${q}</dd>`).join('')}</dl><p>${refLink(9)}<br><a href="#equity">Explore culture, bias and power</a></p>`)}
 ${practiceRole(1)}
 ${acrossTeams()}
 <div class="takeaway"><strong>What the team tried</strong><p>The director kept online renewal and set aside paid staff time for four weeks of callbacks, including hours people requested. Each week the team checked who was still waiting as the deadline approached.</p><p>Scheduling a call is a start. Did the person get a useful answer in time?</p></div>
 <div class="journey-next"><a href="#trace">Back to the first question</a><a class="primary" href="#trace-3">See what changed</a></div>`
}
function renewalCheck(){
 return `<h1>${journey[2][1]}</h1>
 <p class="lead">The team kept online renewal and made time for callbacks when people could answer. After four weeks, 160 of 200 people who asked for help finished on time. That’s 60 more than in the month just before the trial.</p>
 <p>What would you want to know about the 40 who still missed the deadline?</p>
 <div class="takeaway"><strong>The gap narrowed from 40 to 10 percentage points.</strong><p>People who asked for help went from 50% to 80% on time. Self-service held at 90%. Across both groups, 88% finished on time.</p></div>
 ${exploreMore('figures','Compare all three periods',`${renewalTable(true)}<p>Before the move online, people asking for help were 3.75 percentage points ahead. After the move, they were 40 points behind. After the trial they were 10 points behind. Subtracting one rate from the other gives the difference in percentage points.</p><p>Both groups now do better than they did originally. Yet the distance between them remains larger than when we started. A smaller gap alone could mislead us if one group simply did worse.</p>`)}
 <p>We have encouraging evidence of improvement for people who requested help. We still don’t know who needed help but couldn’t ask for it, or whether the calls explain all of the change.</p>
 ${renewalChoice('decide','What would you recommend before expanding?')}
 ${practiceRole(2)}
 <h2>What would give you confidence?</h2>
 <p>Ask someone who renewed, “What did it take to finish this time?” A family member may have taken time off work to help. A completed form would never tell us that.</p>
 ${exploreMore('measures','How can we tell whether equity improved?',`<p>Choose a few things to follow with the people who use the service. Here’s one way to begin.</p>
 <dl class="reflection">
 <dt>Did people finish on time?</dt><dd>Count everyone due to renew. Compare each group with its own starting point and check the distance between them. Look for people who could never book assistance.</dd>
 <dt>Did help arrive when promised?</dt><dd>Track requests, completed conversations, interpreter connections, repeat calls and questions still unanswered at the deadline. Ask people whether they had a real choice in how to finish.</dd>
 <dt>Did we move the work somewhere else?</dt><dd>Check time spent by families, partners and staff. Look for longer waits elsewhere, fewer self-service completions or pressure to ask someone else to sign in.</dd>
 <dt>Who might the totals still hide?</dt><dd>Use appropriate, protected data to examine differences by race, disability, language and geography where possible. Ask whether bias or a longstanding practice affects who gets help. Avoid publishing details that could identify small groups. Never assume someone’s identity from a request for help.</dd>
 <dt>What else changed?</dt><dd>Were different people renewing, or did reminders change? In Wisconsin, researchers found that recorded outreach improved renewals. Our scheduled conversations are a different approach. Track other changes and compare similar periods before attributing the gain to one cause.</dd>
 <dt>Did it last?</dt><dd>In this example, check missed deadlines weekly. At 30 days, review unresolved calls. At 60, test changes with people missed the first time. At 90, revisit funding and expansion with partners. These are suggested check-ins for the story.</dd>
 </dl><p>${refLink(10)}<br>${refLink(11)}<br>${refLink(12)}</p>`)}
 ${exploreMore('recommend','How one team might decide and report back',`<p>We would keep the online option, protect callback hours and adjust how people ask for help before expanding. The service director would review the decision with partners after another renewal cycle. If missed connections rise again or families take on more unpaid work, revisit the plan sooner.</p>
 <h3>What we’d share with people who took part</h3>
 <blockquote>“You asked for callbacks outside the usual hours. After the trial, 160 of 200 people who requested help finished on time, up from 100. Self-service stayed at 720 of 800. The gap is now 10 points. We still don’t know who couldn’t request help. Before expanding, we’ll review missed contacts with partners and share what we learn next month by phone and in accessible written formats.”</blockquote>
 <p>Invite corrections by phone or through a trusted partner. Explain which suggestion changed the plan and how people can reach the person responsible.</p>`)}
 <div class="journey-next"><a href="#trace-2">Back to what people needed</a><a href="#areas">Explore another story</a></div>
 <section class="case-note launch"><h2>Would you like to try the six steps?</h2><p>You can stop here. If you’d like to work through the decision, the optional worksheet starts with service delivery and budgets. Use fictional details only. Your choices and the figures above stay in the story.</p>
 <div class="row">${state.reviews.filter(r=>r.trace).map((r,i)=>`<a href="${reviewURL(r)}">Resume renewal review ${i+1}</a>`).join('')}<button class="primary" id="trace-start">Start a practice review</button></div></section>`
}
function tracePage(i=0){
 const part=[renewalBasics,renewalAdapt,renewalCheck][i];
 setView((i?journey[i][1]:'Can faster service widen a gap?'),`<article class="wrap narrow story trace renewal">
 <div class="row spread trail"><a href="#areas">Back to work areas</a>${backCase()}${returnLink()}</div>
 ${renewalBar(i)}
 <div id="renewal-story">${i?'<div class="case-caption">Can faster service widen a gap? · Fictional story</div>':''}${part()}</div>
 <aside class="policy-context"><strong>Practice at your own pace.</strong> This exercise is voluntary. In our daily work, DHS requires all employees to use the agency’s equity toolkit and explain how we reviewed the impact and what changed.
 ${exploreMore('policy','What does that mean for my work?',`<p>For actions with lasting effects that go to leadership for approval, include the required formal equity review. The user guide on InfoLink explains when to use the DHS Equity Analysis or Equity Scan. A customized tool must be developed in consultation with an equity director.</p><p>Keep following your area’s procedures and annual learning requirements. This story is a place to practice. You can ask your area’s equity director for guidance.</p><p>${pub('DHS Equity Policy, pages 2–3',policyLink+'#page=2')} · <a href="#policy">More about the policy</a></p>`)}
 ${exploreMore('research'+i,'Research behind this part',`<p>These sources informed the questions. The people, numbers and trial in this story are fictional.</p><ul>${[[4,6],[3,5,6,8,9],[10,11,12]][i].map(n=>`<li>${refLink(n)}</li>`).join('')}</ul><a href="#evidence">All research and sources</a>`)}</aside>
 <div class="row foot"><a href="#areas">All work areas</a>${i?'<a href="#trace">Back to the beginning</a>':''}${returnLink()}</div></article>`);
 const page=$('.renewal');
 const reveal=()=>{
  renewal.seen=true;$('#split').hidden=false;$('#just-read').hidden=true;
 };
 if(!i)$('#just-read').onclick=()=>{stopListening();reveal();$('#split h2').focus()};
 if(i===2)$('#trace-start').onclick=()=>add('Should we expand online renewal before restoring reliable callbacks?',0,0,'delivery','budgets',true);
 for(const el of $$<HTMLDetailsElement>('details[data-layer]',page))el.ontoggle=()=>{if(el.open)renewal.open.add(el.dataset.layer!);else renewal.open.delete(el.dataset.layer!)};
 for(const el of $$('details summary',page))el.addEventListener('click',stopListening);
 $('.itinerary a[aria-current]').onclick=e=>{e.preventDefault();$<HTMLDetailsElement>('.itinerary').open=false;$('.itinerary summary').focus()};
 page.addEventListener('click',e=>{
  const t=(e.target as Element).closest('button');if(!t)return;
  const role=t.dataset.role;
  if(role){
   stopListening();renewal.role=role;
   for(const el of $$('[data-role]',page))el.setAttribute('aria-pressed',String(el===t));
   $('.role-answer',page).innerHTML=renewalRoleContent(i)
  }
  for(const key of ['trial','repair','decide'] as const)if(t.dataset[key]){
   stopListening();renewal[key]=t.dataset[key];
   for(const el of $$('[data-'+key+']',page))el.setAttribute('aria-pressed',String(el===t));
   const answer=$('#'+key+'-answer');answer.textContent=renewalOptions[key][renewal[key]][1];
   if(key==='trial')reveal();
   if(answer.getBoundingClientRect().bottom>window.innerHeight-15)answer.scrollIntoView({block:'center'})
  }
 });
 bindKelly('renewal-'+(i+1));
}

'use strict';
const traceGuidance=[
 ['Who can change the plan?','The service director can keep a phone option. Finance can protect staff time. People who missed the deadline can show where the process failed.'],
 ['What do we want to improve?','Set a goal for completing renewals on time for each route. Agree on how to detect a loss of access even if totals improve.'],
 ['What changed for each group?','Overall completion rose from 720 to 820 per 1,000. For those requesting help it fell from 150 to 100 per 200. Who could not request help?'],
 ['Whose account is missing?','Ask people who never received a callback what times and formats would work. Invite responses in more than one way before the budget closes.'],
 ['Where did the cost move?','Compare self-service alone with protected callback hours. Count repeated attempts, lost time and the cost of language support.'],
 ['Who can act?','Agree with scheduling, budget and service leads on coverage for four weeks. Set an accessible backup for failed callbacks.'],
 ['When would you reopen the decision?','Compare timely renewals within each route against the earlier period. Check the gap, ask people about unmet requests and set a date to report back.'],
 ['What can the team say?','In this example, completion with help rose to 160 of 200 after the trial. The gap narrowed from 40 to 10 points. People who could not request help may be missing.']
];
function traceHint(i: number){
 const [h,t]=traceGuidance[i];return `<aside class="purpose-tip"><span class="eyebrow">Fictional review · Service delivery and budgets</span><strong>${h}</strong>${para(t)}<a href="#trace">Return to the renewal example</a></aside>`
}
function lessonConnection(n: number){
 const r=current(),p=byPath(r?.path);
 const samples=['everyday','legislation','committee','strategy','projects','engagement','budgets','procurement','procedures','policy-design','modernization','recovery','area-leadership','training'];
 const example=p?.num?p:byPath(samples[n-1]) as Impact,step=[0,0,0,1,2,3,4,4,5,0,5,6,7,7][n-1];
 const [h,t]=r?.trace?traceGuidance[step]:stepsFor(example)[step];
 return `<section class="lesson-connection"><span class="eyebrow">${r?.trace?'Renewals across teams':esc(example.name)} · Fictional practice</span>
 <h2>${esc(h)}</h2>${para(t)}<div class="row"><a href="${r?.trace?'#trace':pathHref(example)}">Apply this lesson</a>
 ${p?.num?`<a href="${reviewURL(r!,step)}">Use in your review</a>`:'<a href="#areas">Choose another work area</a>'}</div></section>`;
}
function briefConnection(){
 const r=current(),p=byPath(r?.path);
 return `<aside class="lesson-connection"><h3>Before you apply this brief</h3><p>What assumption about your own process did the reading bring to light? Ask the person what works for them. Do not copy a general description of a community into a person’s record.</p>
 ${p?.num&&!r!.trace?`<p>For your practice decision, adapt this invitation to the options you can offer.</p><blockquote>“${esc(p.voice)}”</blockquote>`:''}
 <div class="row">${r?`<a href="${reviewURL(r,3)}">Review how to engage people</a>`:'<a href="#areas">Choose an example</a>'}${backCase()}</div></aside>`;
}

'use strict';
// A claim to test, whether these particular data support it, the reasoning, and a concrete task to verify.
const claims=[
 ['Nine in ten respondents said their preference was honored. We still need to hear from people who canceled.',true,'36 of 40 is 90%. The earlier rate was 72.5%. Neither figure includes people who left before the meeting.','whether separate invitations honored each person’s limits on sharing'],
 ['Assigning earlier interviews would have prevented exactly eight interruptions per 100 households.',false,'The observed rates differ by eight percentage points. Schedules also differed, so the comparison cannot isolate the effect of interview timing.','how much time households actually had to reschedule after a missed interview'],
 ['The regional gap narrowed by 19 percentage points.',false,'The distant locations gained 19 points. The current gap is 13 points. Without the earlier rate near interpreter hubs, we cannot calculate how the gap changed.','requests without invoices and the missing starting rate near interpreter hubs'],
 ['The provider score could decline while more respondents reached their own goals.',true,'Eleven more respondents reached their own goal in equally sized samples. An outing count can miss relationships that people chose for themselves.','whether people could pursue their chosen form of connection'],
 ['The faster response means complaints were resolved.',false,'Fewer respondents repeated their stories. That tells us something about the handoff. It does not tell us whether the problem was resolved or whether people could reach the team.','which complaints people still considered open after a transfer'],
 ['Nine applicants still lacked a turn, and there may be other interested staff outside the count.',true,'Nine of the 30 people who asked were still waiting. A count of requests cannot show who had no way to step away from coordination work.','how often lack of coverage kept someone from taking a leadership role'],
 ['The share of repeat requests fell by half at the test site. We need another setting to test whether that holds.',true,'The rate fell from 60% to 30% at one site. That is a 30-point drop and a 50% relative reduction. A different referral system could change the result.','whether repeat requests fall at sites with different referral systems'],
 ['The workshop closed the gap in daily practice.',false,'Thirty-three of 40 practice notes met the standard. The exercise measured a skill under test conditions. We need evidence from routine work before claiming transfer.','whether routine notes preserve the person’s request and the next action'],
 ['There were 17 more confirmed conversations for every 100 attempts. We still need a measure of resolution.',true,'The measure counts connections. A completed call may leave the original question open. Ask separately whether the person received a usable answer.','unanswered questions after an apparently successful connection'],
 ['The change saved the agency 14 hours of work each week.',false,'Unplanned hours fell by 14 on the teams included. Work may have become planned, moved elsewhere or gone unrecorded. Check the receiving teams before claiming a saving.','where the hours went and who took on any work that moved'],
 ['The sample letters all passed. The full process still had at least two unresolved searches.',true,'Displaying the right name and finding the right record are separate tests. Check the two failures and look for wrong matches among searches that appeared to work.','failed searches and incorrect matches after a name passes between systems'],
 ['Better task completion at day 90 shows that retention improved.',false,'Five more people completed a task. Retention is a different outcome. Include people who left before day 90 in the next check.','who received the promised coaching and who left before the follow-up'],
 ['Three quarters of all contributors saw a change because of their input.',false,'18 of 24 follow-up respondents could explain the influence of their input. Only 24 of 120 survey contributors replied. Counting a collective statement as one person would add another distortion.','how individual and collective recommendations affected the final priorities'],
 ['An assignment rate of 99% and a supported appointment rate of 93% can both be accurate.',true,'198 of 200 requests received an assignment. Only 186 of 200 reached a supported appointment. The 14 gaps include both unassigned and interrupted arrangements.','whether a confirmed assignment resulted in a usable appointment'],
 ['Restoring the phone line within an hour proved everyone received a ride.',false,'Four of 20 test rides were still unconfirmed. A drill can reveal a failed handoff. It cannot show who traveled during an actual interruption.','whether people could confirm transport through the backup route'],
 ['Nineteen people confirmed a match, three needed corrections and eight had yet to respond.',true,'The 22 replies account for the 19 matches and three corrections. It would be misleading to report 19 of 22 as the rate for everyone invited.','whether the corrections were made and a different response option reached the others'],
 ['The samples show fewer mistaken refusals on the team we checked.',true,'The counts fell from nine to two for the same number of handoffs. Check the remaining errors and another team before attributing the improvement to the form.','whether earlier labels still affect decisions after the note is corrected']
];
function testClaim(p: Impact,m: CaseMemory){
 const [claim,right,reason]=claims[p.num-1];
 const options=[['yes','The figures support it'],['no','It goes beyond the figures']];
 return `<section class="claim"><h3>Does the evidence support this conclusion?</h3><p>“${esc(claim)}”</p>
 <div class="row">${options.map(([k,t])=>`<button data-claim="${k}" aria-pressed="${m.claim===k}">${t}</button>`).join('')}</div>
 <div class="reason" role="status">${m.claim?`<p><strong>${(m.claim==='yes')===right?'Your reading fits the evidence.':'Look again at what was measured.'}</strong> ${esc(reason)}</p>`:''}</div></section>`;
}
function levelRole(p: Impact,m: CaseMemory){
 const role=m.role,check=claims[p.num-1][3];
 if(m.level===0)return {staff:'Identify what the record actually says. '+p.staff,ally:'Ask whose perspective the first account leaves out. '+p.ally,leader:'Clarify what the team has authority to change. '+p.leader}[role as Role];
 if(m.level===1)return {staff:'Try the invitation above in your own words. Ask what you understood correctly and what needs changing. '+p.staff,ally:p.ally+' Offer to do the follow-up work. Agree on what you can share before you pass along someone else’s concern.',leader:p.leader+' Say which choice remains open and when you will explain your decision.'}[role as Role];
 return {staff:'Use approved records to check '+check+'. Separate what you observed from what you still need to confirm.',ally:'Ask whose experience is missing from the report. Offer to check '+check+' without naming individuals. Help partners correct the summary.',leader:'Assign someone to verify '+check+'. '+p.measure+' Explain the decision to the people who raised the concern.'}[role as Role];
}
