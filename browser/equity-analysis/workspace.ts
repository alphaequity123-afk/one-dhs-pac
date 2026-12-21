
'use strict';
const current=()=>state.reviews.find(r=>r.id===state.current);
const reviewURL=(r: Review,n=r.step)=>`#review/${r.id}/${n}`;
const returnLink=()=>current()?`<a class="backlink" href="${reviewURL(current()!)}">Return to review</a>`:'';
const join=(xs: string[])=>xs.join('');
const link=(href: string,text: string)=>`<a class="primary" href="${esc(href)}">${esc(text)}</a>`;
const format=(d: number | Date)=>new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric'}).format(d);
const fmtDay=(d: string)=>format(new Date(d+'T12:00:00'));
function feedback(s: string,bad=false){
 const box=$('#notice');box.textContent=s;box.classList.toggle('error',bad);box.hidden=false;box.focus({preventScroll:true});box.scrollIntoView({block:'nearest'});
}
function confirmAction(title: string,text: string,button: string,fn: ()=>void){
 const d=$<HTMLDialogElement>('#modal');$('#modalHeading').textContent=title;$('#detail').textContent=text;$('#confirm').textContent=button;d.returnValue='';
 d.onclose=()=>{if(d.returnValue==='ok')fn()};d.showModal()
}
function download(blob: Blob,name: string){
 try{
  const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  feedback('Download requested. Check your downloads for '+name+' before closing this tab. If the browser blocked it, allow downloads and retry.');
 }catch{feedback('Download failed. Keep this tab open. Use Print for a decision brief or copy the backup text in Help.',true)}
}
function backup(){download(new Blob([JSON.stringify(state)],{type:'application/json'}),'equity-workspace-'+day()+'.json')}
function add(title: string,sample=0,step=0,path?: string,second="",trace=false){
 const lane=byPath(path)||(!sample?suggest(title):null);
 const r: Review={id:crypto.randomUUID(),title:title.trim(),mode:sample&&sample<4?'scan':'full',sample:trace?4:sample,second,trace,path:lane?.id||'',context:lane?.area||(sample?examples[sample-1][0]:'Service delivery'),step,updated:Date.now(),answers:{},checked:false,outcome:''};
 if(!sample)state.idea='';
 state.reviews.unshift(r);state.current=r.id;persist();location.hash=reviewURL(r)
}
function reviewRows(rs: Review[]){
 return join(rs.map(r=>`<a class="reviewline" href="${reviewURL(r)}"><span class="grow"><strong>${esc(r.title)}</strong><small>${r.sample?'Practice · ':''}${r.mode==='full'?'Full analysis':'Adapted scan'} · ${titles[r.step]} · ${format(r.updated)}</small></span><span class="badge ${due(r)?'late':''}">${status(r)}</span></a>`))
}
const ordered=()=>[...state.reviews].sort((a,b)=>Number(!!due(b))-Number(!!due(a))||b.updated-a.updated);
function home(){
 const recent=ordered();
 setView('Home',`${introHTML()}
 ${recent.length?`<div class="sectionhead"><h2>Continue your work</h2><a href="#reviews">All reviews (${recent.length})</a></div>${reviewRows(recent.slice(0,2))}`:''}
 <div class="sectionhead"><h2>Short practice scans</h2><a href="#guide-0">How the six steps work</a></div>
 <div class="examples">${join(examples.map(([category,name,i],j)=>`<a class="example" href="#example-${j+1}"><img src="/equity-analysis/images/l${i}.webp" alt=""><div><small>${category}</small><h3>${name}</h3></div></a>`))}</div>
 <div class="learn-context"><h2>Who gets a say?</h2><p>A team saves money by moving a service online. Families spend more time getting help. Whose time counts when we decide whether the change worked?</p><div class="row"><a href="#equity">Culture, bias and power</a><a href="#policy">DHS policy</a><a href="#evidence">Research and sources</a></div></div><div class="study"><div><div class="eyebrow">Companion course</div><h2>Learn as you go</h2><p>Listen to a proposal change as new evidence comes in. Each step in your review links to the lesson that explains it.</p>${progress()}<div class="row">${resume()}<a href="#overview">All 14 lessons</a></div></div>
 <div><div class="eyebrow">Minnesota communities</div><h2>Prepare for a conversation</h2><p>Use a cultural brief to shape questions. Let each person tell you what matters to them.</p><a href="#briefs">Browse cultural briefs</a></div></div>
 ${pacRelated()}</div>`);
 startFinder();
}
function example(n: number){
 const [cat,name,pic,q,options,risk,signal]=examples[n-1];
 setView(name,`<div class="wrap narrow"><a href="#home">Home</a><div class="eyebrow">Fictional practice · ${cat}</div><h1>${name}</h1><img class="banner" alt="" src="/equity-analysis/images/l${pic}.webp"><h2>${q}</h2>
 ${optionPanel('Which next step would give your team better evidence?',(n===2?['Test alternatives with people affected while the choice is open.','Decide now and ask for feedback after launch.']:['Decide now and ask for feedback after launch.','Test alternatives with people affected while the choice is open.']).map(text=>({text})),o=>o.text.startsWith('Test')?options:'Once the choice is fixed, people have less influence. '+risk,o=>o.text.startsWith('Test'))}
 <h3>Possible burden</h3>${para(risk)}<h3>Follow-up</h3>${para(signal)}
 <button class="primary" id="practice">Start practice scan</button> ${join(state.reviews.filter(r=>r.sample===n).map(r=>`<p><a href="${reviewURL(r)}">Resume practice from ${format(r.updated)}</a></p>`))}</div>`);
 $('#practice').onclick=()=>add(q,n)
}
function reviews(){
 setView('My reviews',pacBanner('meeting','Equity Analysis Toolkit','My reviews',
 'Return to a decision you started in this browser or begin another review. Use fictional details only.',
 link('#home','New review'))+`<div class="wrap narrow wide">
 <h2>Saved in this browser</h2>
 <p>Review dates are checked when you open the workspace. No reminders are sent.</p>
 ${state.reviews.length?reviewRows(ordered()):'<div class="hint">No reviews saved here yet. Start a decision on Home or restore a backup.</div>'}
 <div class="row foot"><button data-backup>Download backup</button><a href="#help">Restore a backup</a></div></div>`)
}
function guidePage(n: number){
 setView('How the six steps work',`<div class="wrap narrow"><a href="#home">Home</a><h1>How the six steps work</h1><p>Start while a decision can still change. Every DHS employee must apply the toolkit. For decisions with lasting effects going to leadership for approval, a formal analysis is required. Check the current DHS guide on InfoLink for the correct process. The adapted scan on this site is for practice only. <a href="#policy">Read the policy context</a>.</p>
 ${join(guide.map(([h,p,t],i)=>`<details ${n===i?'open':''}><summary>${i?'Step '+i+' · ':''}${titles[i]}</summary><h3>${h}</h3>${para(p)}${para(t)}<div class="row"><a href="#lesson-${i?C.mapping[i-1]:3}">Related lesson</a><a href="#analysis-${i}">Work on this step</a></div></details>`))}
 <h2>Prepare a decision brief</h2><p>Use the brief to check gaps, present a recommendation and agree on a review date. Record what happened after the decision and whether to revise it.</p>${returnLink()}</div>`)
}
function choose(n: number){
 const r=current();
 if(r){location.replace(reviewURL(r,n));return}
 setView('Choose a review',`<div class="wrap narrow"><h1>${titles[n]}</h1><p>Choose an existing review or start one with a decision. You can return directly to this step.</p>${join(state.reviews.map(r=>`<p><a href="${reviewURL(r,n)}">${esc(r.title)}</a></p>`))}
 <form id="new"><label for="title">What decision are you working on?</label><input id="title" maxlength="240" required placeholder="Practice details only"><button class="primary">Start at ${n?'step '+n:'preparation'}</button></form></div>`);
 $('#new').onsubmit=e=>{e.preventDefault();const f=$<HTMLInputElement>('#title');if(f.value.trim())add(f.value,0,n);else feedback('Enter a decision first.',true)}
}
const field=(r: Review,[id,label,type,help]: Prompt)=>`<label class="question">${esc(label)}${help?`<small>${esc(help)}</small>`:''}${type==='date'?`<input type="date" data-field="${id}" min="0001-01-01" max="9999-12-31" value="${esc(r.answers[id])}">`:`<textarea rows="${id==='owner'?1:3}" data-field="${id}" maxlength="5000">${esc(r.answers[id])}</textarea>`}</label>`;
function nav(r: Review,n: number){
 return join(titles.map((s,i)=>`<a ${i===n?'aria-current="step"':''} href="${reviewURL(r,i)}">${i>0&&i<7?i+'. ':''}${s}${gaps(r,i).length?'':'<small>Answered</small>'}</a>`))
}
function summary(r: Review){
 const a=r.answers;
 return `<article class="report"><h2>${esc(r.title)}</h2><p>${r.sample?'Fictional practice · ':''}${esc(byPath(r.path)?.name||r.context)}${r.second?" · "+esc(byPath(r.second)!.name):""} · ${esc(C[r.mode].title)} · ${status(r)}</p><p>${missing(r).length} unanswered prompts. Responses require human review. This brief does not authorize a change.</p>
 ${join([7,0,1,2,3,4,5,6].map(i=>`<h3>${i===7?'Recommendation':titles[i]}</h3>${join(questions(r,i).map(([k,t])=>`<div><strong>${esc(t)}</strong><p>${esc(a[k]?.trim()||'Unanswered')}</p></div>`))}`))}
 <h3>Follow-up · ${r.checked?'Recorded':'Open'}</h3>${para(r.outcome)}${para(a.follow||'No observations recorded.')}${a.reportback?.trim()?`<h3>Message to people affected</h3>${para(a.reportback)}`:""}<small>${esc(C[r.mode].authorityNote)}</small></article>`
}
function checkPanel(r: Review){
 const m=missing(r);
 return `<h3>${m.length?m.length+' unanswered prompts':'All prompts have entries'}</h3><p>${m.length?'Return to any section below. You can still export an incomplete draft.':'Check the evidence, authority and community input with your team. This check only counts filled fields.'}</p>
 <div class="row">${join(titles.map((t,i)=>gaps(r,i).length?`<a href="${reviewURL(r,i)}" data-gap="${i}">${t} (${gaps(r,i).length})</a>`:''))}</div>`
}
function reportTools(r: Review){
 return `<div id="checks" class="hint">${checkPanel(r)}</div><h3>Follow-up</h3>
 <p id="when">${r.answers.date?'Review '+fmtDay(r.answers.date)+(due(r)?' · Due now':''):'Add a review date in Accountability.'}</p>
 <label>After reviewing results<select id="outcome"><option value="">Choose an action</option>${join(['Keep','Revise','Pause'].map(s=>`<option ${r.outcome===s?'selected':''}>${s}</option>`))}</select></label>
 <div class="hint"><strong>Check who benefited</strong><p>Compare the same outcome before and after. Show how many people were included out of all who could be affected. Look for a gap hidden by the total. Protect small groups. Name what remains uncertain.</p><a href="#trace">See a worked comparison</a></div>
 ${field(r,['follow','What happened, what changed and who heard back?','text','Include what you expected, what you observed, who may be missing, and what warrants a change or another check.'])}
 ${field(r,['reportback','Message to people affected (optional)','text','Try a short response in plain language. What did you hear? What did you decide and why? What changed? How can people correct your account, and when will they hear back? This message stays in your brief.'])}
 <button id="record">${r.checked?'Reopen follow-up':'Record follow-up'}</button>
 <div class="row foot"><button class="primary" id="print">Print or save PDF</button><button id="text">Download text</button></div><p class="muted">The brief includes only the active worksheet and follow-up. A workspace backup includes both worksheets and all other reviews.</p>
 <div id="summary">${summary(r)}</div>`
}
function focusText(r: Review){
 if(r.trace)return '<p>Use the renewal example to connect staffing, spending and service access. Compare the two routes before recommending a change.</p>';
 const chosen=byPath(r.path);
 if(chosen?.num)return `<h3>${esc(chosen.name)}</h3>${para(chosen.norm)}<a href="#equity">Explore culture, bias and power</a>`;
 const [h,p]=contexts[r.context];
 const example=r.sample&&r.sample<4?examples[r.sample-1]:null;
 return `<h3>${h}</h3><p>${p}</p>${example?`<p><strong>Practice clue</strong> · ${example[r.step===4?4:r.step===6?6:5]}</p>`:''}`
}
function review(r: Review,n: number){
 state.current=r.id;r.step=n;persist();
 const inst=C[r.mode],desc=n===0?inst.preparationIntro:n===7?'Record your recommendation and check what still needs work.':inst.stages[n-1].description;
 const lesson=[3,...C.mapping,13][n],g=guide[n];
 setView(titles[n],`<div class="wrap work">
 <div class="row trail"><a href="#reviews">My reviews</a><span>${r.sample?'Practice · ':''}${inst===C.full?'Full analysis':'Adapted scan'}</span><small data-save></small></div>
 <h1>${esc(r.title)}</h1>
 <div class="workgrid"><aside><div class="progressline"><strong>Review progress</strong><span id="count"></span></div><progress id="meter" aria-label="Prompts answered"></progress>
 <nav class="steps" aria-label="Review steps">${nav(r,n)}</nav>
 <button class="flat" data-backup>Download backup</button></aside>
 <section class="sheet"><div class="row spread"><div class="eyebrow">${n===0?'Before you start':n===7?'Review and follow up':'Step '+n+' of 6'}</div><a href="#lesson-${lesson}">Lesson ${lesson}</a></div>
 <h2>${n&&n<7?esc(inst.stages[n-1].title):titles[n]}</h2>${para(desc)}${frame(byPath(r.path),n,r)}
 ${!n?`<div class="config"><form id="rename"><label for="edit">Decision</label><div class="row"><input id="edit" value="${esc(r.title)}" maxlength="240" required><button>Rename</button></div></form>
 <label>Primary work area<select id="path">${pickList(r.path)}</select></label>
 <label>Second work area (optional)<select id="second"><option value="">One area only</option>${choicesFor(r.second,r.path)}</select></label>
 <label ${r.path?'hidden':''}>General guidance<select id="context">${join(Object.keys(contexts).map(t=>`<option ${t===r.context?'selected':''}>${t}</option>`))}</select></label>
 <label>Worksheet<select id="mode"><option value="full">Full analysis</option><option value="scan">Adapted scan</option></select></label>
 <small>${esc(inst.authorityNote)} Switching keeps both sets of answers. Preparation and planning fields are shared.</small></div>`:''}
 ${g?`<details class="prompt" ${n===0||r.sample?'open':''}><summary>${g[0]}</summary>${para(g[1])}${para(g[2])}<div id="focus">${focusText(r)}</div></details>`:''}
 ${n===3?'<div class="hint"><strong>Whose approach are we using?</strong><p>Check how you prefer to communicate. Offer more than one way to respond. Record what the person chose and what you changed. A brief provides background. It cannot tell you what an individual wants.</p><a href="#briefs">Prepare with a cultural brief</a></div>':''}
 <p class="muted">Use practice data only. Leave out names and case details.</p>
 ${join(questions(r,n).map(q=>field(r,q)))}${n===7?reportTools(r):''}
 <div class="row foot">${n?`<a href="${reviewURL(r,n-1)}">Previous</a>`:'<a href="#reviews">My reviews</a>'}${n<7?link(reviewURL(r,n+1),n===6?'Review brief':'Continue'):link('#reviews','My reviews')}</div>
 <div class="row spread"><small data-save></small><button class="flat danger" id="delete">Delete review</button></div></section></div></div>`);
 function refresh(){
  let total=titles.reduce((s,_,i)=>s+questions(r,i).length,0),done=total-missing(r).length;
  $('#count').textContent=done+' / '+total;$<HTMLProgressElement>('#meter').max=total;$<HTMLProgressElement>('#meter').value=done;$('.steps').innerHTML=nav(r,n);
  if(n===7){$('#checks').innerHTML=checkPanel(r);$('#summary').innerHTML=summary(r);$('#record').textContent=r.checked?'Reopen follow-up':'Record follow-up';$('#when').textContent=r.answers.date?'Review '+fmtDay(r.answers.date)+(due(r)?' · Due now':''):'Add a review date in Accountability.'}
  indicator()
 }
 function change(){r.updated=Date.now();const reopen=r.checked;r.checked=false;persist();refresh();if(reopen)feedback('The review changed. Follow-up is open again.')}
 refresh();
 if(!n){
  $<HTMLSelectElement>('#mode').value=r.mode;
  $('#mode').onchange=e=>{r.mode=(e.target as HTMLSelectElement).value as Mode;change();review(r,0);$('#mode').focus()};
  $('#path').onchange=e=>{const p=byPath((e.target as HTMLSelectElement).value);r.trace=false;r.path=p?.id||'';if(r.second===r.path)r.second='';if(p)r.context=p.area;if(r.sample===4&&p?.decision!==r.title)r.sample=0;change();review(r,0);$('#path').focus()};
  $('#second').onchange=e=>{r.second=(e.target as HTMLSelectElement).value;if(r.trace&&r.second!=='budgets'){r.trace=false;r.sample=0}change();review(r,0);$('#second').focus()};
  $<HTMLSelectElement>('#context').value=r.context;$('#context').onchange=e=>{r.context=(e.target as HTMLSelectElement).value;if(byPath(r.path)?.area!==r.context){r.path='';$<HTMLSelectElement>('#path').value='';if(r.sample===4)r.sample=0;$('.purpose-tip').outerHTML=frame(null,0,r)}$('#focus').innerHTML=focusText(r);change()};
  $<HTMLInputElement>('#edit').oninput=()=>{const text=$<HTMLInputElement>('#edit').value.trim();if(text&&text!==r.title){r.title=text;$('h1').textContent=text;change()}$<HTMLInputElement>('#edit').setCustomValidity(text?'':'A decision is required. The previous title is still saved.')};
  $<HTMLInputElement>('#edit').onblur=()=>{if(!$<HTMLInputElement>('#edit').value.trim()){$<HTMLInputElement>('#edit').value=r.title;$<HTMLInputElement>('#edit').setCustomValidity('');feedback('A decision is required. The previous title was kept.',true)}};
  $('#rename').onsubmit=e=>{e.preventDefault();const t=$<HTMLInputElement>('#edit').value.trim();if(!t){feedback('Decision cannot be empty.',true);return}if(t!==r.title){r.title=t;$('h1').textContent=t;change()}feedback('Review title updated in this workspace.')}
 }
 $('.sheet').oninput=e=>{
  const t=e.target as HTMLInputElement,k=t.dataset.field;if(!k)return;
  if(k==='date'&&t.value&&!dateValid(t.value)){t.value='';feedback('Enter a valid date with a four-digit year.',true)}
  r.answers[k]=t.value;change()
 };
 $('#delete').onclick=()=>confirmAction('Delete this review?',r.title+' · This removes both worksheets and the follow-up.','Delete',()=>{
  const before=state.reviews;state.reviews=before.filter(x=>x!==r);state.current='';
  if(!persist()){state.reviews=before;state.current=r.id;feedback('Deletion could not be saved. Review kept open.',true);return}
  location.hash='#reviews'
 });
 if(n===7){
  $('#outcome').onchange=e=>{r.outcome=(e.target as HTMLSelectElement).value;change()};
  $('#record').onclick=()=>{
   if(!r.checked&&(missing(r).length||!r.outcome||!r.answers.follow?.trim())){feedback('Answer the remaining prompts, select an action and enter your observations first.',true);return}
   r.checked=!r.checked;r.updated=Date.now();persist();refresh();feedback((r.checked?'Follow-up recorded':'Follow-up reopened')+(saveOK?' in this browser.':' for this tab only.'))
  };
  $('#text').onclick=()=>download(new Blob([$('.report').innerText],{type:'text/plain;charset=utf-8'}),'decision-brief.txt');
  $('#print').onclick=()=>{try{window.print();feedback('Check the print preview or saved file. Canceling leaves your work open.')}catch{feedback('Printing failed. Download the text version instead.',true)}}
 }
}


function help(){
 setView('Help and data',`<div class="wrap narrow"><a href="#home">Home</a><h1>Help and data</h1><p>DHS requires equity analysis. This practice site does not record official compliance. <a href="#policy">Check the policy and documentation requirements</a>.</p>
 <p>Use fictional examples only. Anyone with the link can open this practice toolkit. Reviews, learning progress and notes stay in this browser profile unless you export them. People using the same browser profile may be able to read them. Clearing site data removes them. There is no server sync, email, submission or approval.</p>
 <div class="hint"><strong data-save></strong><p>Each site keeps a separate copy. To move work between sites, download a backup here and restore it on the other site. Keep one editing tab open. If saving stops, back up this tab before reloading. If another tab made changes, save its backup separately. Restoring replaces the workspace.</p>
 <div class="row"><button class="primary" data-backup>Download backup</button><button id="retry">Retry saving</button></div></div>
 <details id="manual"><summary>Copy backup text instead</summary><p>Copy everything in the box to a plain text file ending in .json and keep it in a safe location.</p><textarea aria-label="Backup text" id="raw" readonly rows="4"></textarea></details>
 <h2>Restore a workspace</h2><p>Select a JSON backup from this version (up to 16 MB). You’ll see the number of reviews before confirming. Save your current copy first.</p>
 <input type="file" accept=".json,application/json" id="import" aria-label="Choose a toolkit backup">
 <h2>Storage recovery</h2><p>If saved data cannot open, download the stored copy first. To start fresh, clear this workspace. This also clears learning progress and notes. A file that failed validation will need repair before it can be restored.</p>
 <div class="row"><button id="stored">Download stored copy</button><button class="danger" id="clearall">Clear workspace</button></div>
 <div class="row foot"><a href="#guide-0">How the six steps work</a><a href="#policy">DHS policy and purpose</a>${returnLink()}</div></div>`);
 $('#manual').ontoggle=()=>{if($<HTMLDetailsElement>('#manual')?.open)$<HTMLTextAreaElement>('#raw').value=JSON.stringify(state)};
 $('#retry').onclick=()=>{if(persist())feedback('Saved and verified in this browser.');else feedback('Save unavailable. Back up the open workspace before reloading.',true)};
 $('#stored').onclick=()=>{try{const s=localStorage.getItem(key);if(s===null)return feedback('No stored copy found.',true);download(new Blob([s]),'stored-workspace.json')}catch{feedback('Browser storage is blocked. Download the open workspace instead.',true)}};
 $('#clearall').onclick=()=>confirmAction('Clear the entire workspace?','This removes all local reviews, answers, course progress and notes in this workspace. Back up first.','Clear all',()=>{
  try{if(localStorage.getItem(key)!==last)return feedback('The stored copy changed. Reload before clearing.',true);localStorage.removeItem(key);if(localStorage.getItem(key)!==null)throw Error();
   state=fresh();last=null;conflict=false;dirty=false;saveOK=true;$('#alert').hidden=true;filter='';listScroll=0;route();feedback('Local workspace cleared.')
  }catch{feedback('Could not clear local storage. Open work has been kept.',true)}
 });
 $('#import').onchange=async e=>{
  const f=(e.target as HTMLInputElement).files![0];if(!f)return;const origin=e.target as HTMLInputElement;
  try{
   if(f.size>16000000){feedback('This file exceeds the 16 MB backup limit. Nothing was replaced.',true);return}
   const incoming=parse(await f.text());
   if(!origin.isConnected)return;
   confirmAction('Replace this workspace?',`Restore ${incoming.reviews.length} reviews, course progress and notes? This replaces everything currently open.`,'Restore',()=>{
    const old=state;state=incoming;
    if(!persist()){state=old;feedback('Restore was blocked. Current work kept. Check storage and save both copies.',true);return}
    filter='';listScroll=0;route();feedback('Workspace restored and verified. Open My reviews to continue.')
   })
  }catch{if(origin.isConnected)feedback('Unable to read this backup. Choose a valid toolkit JSON file from this version. Nothing was replaced.',true)}
  finally{origin.value=''}
 }
}
function route(){
 if(pacLegacySection(location.hash))return;
 stopListening();stopAudio();activeLesson=0;
 for(const d of $$<HTMLDialogElement>('dialog[open]'))d.close();
 const h=location.hash||'#home',m=h.match(/^#(lesson|example|analysis|guide)-(\d+)$/),r=h.match(/^#review\/([0-9a-f-]{36})\/([0-7])$/),b=B.find(x=>briefURL(x)===h);
 let area='home';
 const rec=r&&state.reviews.find(x=>x.id===r[1]),i=Number(m?.[2]);
 if(h==='#home')home();
 else if(h==='#reviews'){reviews();area='reviews'}
 else if(h==='#help'){help();area='help'}
 else if(h==='#policy'||h==='#design')policyPage();
 else if(h==='#areas'){area='areas';areasPage()}
 else if(['#trace','#trace-2','#trace-3'].includes(h)){area='areas';tracePage(h==='#trace'?0:h==='#trace-2'?1:2)}
 else if(h==='#equity'){area='areas';equityPage()}
 else if(h==='#evidence'){area='areas';researchPage()}
 else if(h.startsWith('#practice-')&&byPath(h.slice(10))){area='areas';const p=byPath(h.slice(10))!;p.num?impactPage(p):practicePage(p as PracticeCase)}
 else if(h==='#overview'){area='course';overview()}
 else if(h==='#briefs'||b){area='briefs';b?brief(b):directory()}
 else if(rec){area='reviews';review(rec,Number(r[2]))}
 else if(m?.[1]==='lesson'&&i>0&&i<=14){area='course';lesson(i)}
 else if(m?.[1]==='guide'&&i<=6)guidePage(i);
 else if(m?.[1]==='analysis'&&i<=6){area='reviews';choose(i)}
 else if(m?.[1]==='example'&&i>0&&i<=3)example(i);
 else setView('Unavailable',`<div class="wrap narrow"><h1>Page or review unavailable</h1><p>Check the link. Reviews are stored in the browser where they were created.</p><div class="row"><a href="#reviews">My reviews</a><a href="#help">Restore a backup</a><a href="#home">Home</a></div></div>`);
 for(const el of $$('.top [id$="-tab"]')){if(el.id===area+'-tab')el.setAttribute('aria-current','page');else el.removeAttribute('aria-current')}
 for(const t of $$<HTMLTextAreaElement>('[data-note]'))t.maxLength=5000;
 if($('#privacy')&&!saveOK)$('#privacy').textContent='Use practice details only. Saving unavailable.';
 addReadAloud(h);$('#notice').hidden=true;indicator();$('#main').focus({preventScroll:true});window.scrollTo(0,h==='#briefs'?listScroll:0);
}
$('#view').insertAdjacentHTML('beforebegin','<div hidden role="status" tabindex="-1" id="notice"></div>');
document.addEventListener('click',e=>{
 const el=(e.target as Element).closest<HTMLElement>('[data-backup],[data-gap],a[href^="#"]');if(!el)return;
 if(el.hasAttribute('data-backup'))backup();
 if(el.dataset.gap==='7'){$$<HTMLInputElement>('[data-field]').find(t=>!t.value.trim())?.focus()}
});
addEventListener('hashchange',route);
addEventListener('pagehide',storeAudio);
document.addEventListener('visibilitychange',()=>{if(document.hidden)storeAudio()});
if('scrollRestoration' in history)history.scrollRestoration='manual';
boot();route();

