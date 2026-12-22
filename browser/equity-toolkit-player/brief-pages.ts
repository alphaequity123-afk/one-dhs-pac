'use strict';
// The cultural briefs: their directory, each brief and its practice. Loaded before app.ts, which opens these pages and
// has the helpers they use. Only the application has them; a downloaded copy of a course (docs/COURSE-ENGINE.md) does not.
let filter='';
const briefURL=(b: Brief)=>'#brief/'+b.slug;
const pic=(b: Brief,size='')=>'/equity-toolkit-player/people/'+b.slug+size+'.webp';
function directory(){
 setView('Cultural briefs',`<div class="wrap library">
 <div class="mast"><div><div class="eyebrow">Minnesota communities</div><h1>Cultural briefs</h1></div>
 <label class="search"><span>Find a community</span><input type="search" id="filter" aria-label="Find a community" value="${esc(filter)}" maxlength="90"></label></div>
 <div class="libtools"><span aria-live="polite" id="results"></span><label>Sort by <select id="sort"><option value="az">Name (A–Z)</option><option value="za">Name (Z–A)</option><option value="recent">Recently opened</option></select></label></div>
 <section aria-label="Community briefs" id="tiles" class="tiles"></section>
 <p class="muted">For Tribal relations and consultation, we defer to the Office of Indian Affairs and the responsible Department of Human Services offices.</p>
 <div class="row foot"><a href="#analysis-3">Step 3 · Engaging communities</a><a href="#lesson-6">Open lesson 6</a></div></div>`);
 const field=$<HTMLInputElement>('#filter'),sort=$<HTMLSelectElement>('#sort');sort.value=state.sort||'az';
 const norm=(t: string)=>t.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 function draw(){
 filter=field.value;const query=norm(filter);
 const list=B.filter(b=>norm([b.title,b.name,b.slug].join(' ')).includes(query)||norm(b.title).replaceAll(' ','').includes(query.replaceAll(' ','')));
 if(sort.value==='za')list.reverse();
 if(sort.value==='recent')list.sort((a,b)=>(state.brief[b.slug]?.time||0)-(state.brief[a.slug]?.time||0));
 $('#results').textContent=(query?list.length+' of ':'')+'42 briefs';
 $('#tiles').innerHTML=list.length?list.map((b,i)=>`<a class="tile" href="${briefURL(b)}"><div class="thumb"><img src="${pic(b,'-sm')}" srcset="${pic(b,'-sm')} 768w, ${pic(b,'-md')} 1440w" sizes="(max-width:570px) 90vw, (max-width:960px) 44vw, (max-width:1500px) 29vw, 460px" alt="" width="768" height="432" loading="${i<6?'eager':'lazy'}"></div><div class="tiletext"><h2>${esc(b.title)}</h2>${state.brief[b.slug]?.done?`<span class="finished">Completed</span>`:''}</div></a>`).join(''):'<div class="empty"><h2>No matching briefs</h2><button id="clear">Show all briefs</button></div>';
 if($('#clear'))$('#clear').onclick=()=>{field.value='';draw();field.focus()};
 }
 field.oninput=draw;sort.onchange=()=>{state.sort=sort.value;persist();draw()};draw();
 $('#tiles').onclick=()=>{listScroll=window.scrollY};
}
function readingText(body: string){
 return body.split(/\n\n+/).map(part=>{
 const str=esc(part).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,'<a rel="noopener noreferrer" target="_blank" href="$2">$1</a>').replace(/\n/g,'<br>');
 return /^#{1,5}\s/.test(str)?'<h4>'+str.replace(/^#{1,5}\s/,'')+'</h4>':'<p>'+str+'</p>'
 }).join('')
}
function brief(b: Brief){
 const i=B.indexOf(b),data=state.brief[b.slug]??={stage:0,notes:{}},steps=['Learn','Practice','Act','Reflect'];
 data.time=Date.now();persist();
 const sections=window.READINGS[b.slug],href=site+'/minnesota-communities/'+b.slug;
 setView(b.title,`<div class="wrap brief">
 <nav class="crumbs" aria-label="Brief navigation"><a href="#briefs">All cultural briefs</a><span>${i+1} of 42</span></nav>
 <div class="briefhero"><div class="briefcopy"><div class="eyebrow">Minnesota communities</div>
 <h1>${esc(b.title)}</h1><button id="read" class="primary">Read the brief</button></div>
 <button class="openphoto" aria-label="View full-size image" title="View full-size image"><img src="${pic(b)}" fetchpriority="high" width="3840" height="2160" alt="${esc(b.alt)}"><span>View full-size image</span></button></div>
 ${introduction(b)}<div class="briefcols"><div class="guide">
 <div class="eyebrow">Conversation guide · Example</div><h2>Meet ${esc(b.name)}</h2>${story(b)}
 <p class="words">“${esc(b.words)}”</p>
 <div class="tabs guide-steps" role="group" aria-label="Learning activities">${steps.map((s,j)=>`<button data-stage="${j}">${s}</button>`).join('')}</div>
 <div id="activity"></div></div>
 <aside id="chapters">${i===0?pilot():''}<h2>Community brief</h2>
 ${b.gated?para(sections[0].body):`<div class="chapters">${sections.map(s=>`<details><summary>${esc(s.heading)}</summary><div>${readingText(s.body)}</div></details>`).join('')}</div>`}
 <p>${external('Additional sources on One DSD (optional)',href)}</p>
 <a href="#lesson-6">Lesson 6 · Engaging communities</a></aside>
 </div><nav class="foot row" aria-label="More briefs">${i?`<a href="${briefURL(B[i-1])}">Previous brief</a>`:'<a href="#briefs">All cultural briefs</a>'}${i<B.length-1?`<a href="${briefURL(B[i+1])}">Next brief</a>`:'<a href="#briefs">All cultural briefs</a>'}</nav></div>`);
 $('#read').onclick=()=>{const first=$<HTMLDetailsElement>('#chapters details');if(first)first.open=true;(first||$('#chapters')).scrollIntoView();(first?.querySelector('summary')||$<HTMLElement>('#chapters a')).focus({preventScroll:true})};
 $('.openphoto').onclick=()=>{const d=$<HTMLDialogElement>('#photo');$<HTMLImageElement>('img',d).src=pic(b);$<HTMLImageElement>('img',d).alt=b.alt;d.showModal()};
 const plan=['What will you do?','Who will take the lead?','When will you check back, and what will tell you it helped?'];
 const field=(label: string,k: number)=>`<label class="question">${esc(label)}<textarea data-note="${k}" rows="2">${esc(data.notes[k]||'')}</textarea></label>`;
 const prompts=b.questions;
 function activity(j: number,focus: boolean){
 data.stage=j;persist();
 for(const btn of $$('[data-stage]'))btn.setAttribute('aria-pressed',+btn.dataset.stage! ===j);
 const choices=[b.action,b.alternative];if((i+Math.floor(i/3))%2===0)choices.reverse();
 const content=[
 `<h3>Explore the conversation</h3>${b.gated?para(sections[0].body):`<p>Use the brief to prepare questions. Give ${esc(b.name)} room to describe their own experience.</p>`}<ul>${prompts.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`,
 optionPanel('What would you do first?',choices.map(text=>({text})),()=>b.reason,o=>o.text===b.action),
 `<h3>Plan your next step</h3>${para(b.action)}${plan.map(field).join('')}`,
 `<h3>Think it through</h3>${field('What did you learn from '+b.name+'? What would you check before acting?',3)}<button id="export">Save field guide</button>`
 ];
 $('#activity').innerHTML=content[j]+(j>1?'<p class="muted">Use practice notes only. Leave out identifying information. Notes stay in this browser.</p>':'')+`<button class="primary" id="advance">${j===3?(data.done?'Return to briefs':'Finish brief'):'Continue to '+steps[j+1].toLowerCase()}</button>`;
 if(focus){let h=$('#activity h3');h.tabIndex=-1;h.focus({preventScroll:true});$('.guide-steps').scrollIntoView({block:'nearest'})}
 $('#advance').onclick=()=>{if(j===3){data.done=true;persist();location.hash='#briefs'}else activity(j+1,true)};
 if($('#export'))$('#export').onclick=()=>{
 const file=new Blob([[b.title,b.name+' · Example',b.words,...prompts,b.action,b.reason,...plan.map((x,k)=>x+'\n'+(data.notes[k]||'')),'Reflection\n'+(data.notes[3]||''),href].join('\n\n')],{type:'text/plain;charset=utf-8'});
 const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=b.slug+'-field-guide.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)};
 }
 $('.guide').oninput=e=>{if((e.target as HTMLTextAreaElement).matches('[data-note]')){data.notes[(e.target as HTMLTextAreaElement).dataset.note!]=(e.target as HTMLTextAreaElement).value;persist()}};
 $('.guide-steps').onclick=e=>{const btn=(e.target as Element).closest<HTMLElement>('[data-stage]');if(btn)activity(+btn.dataset.stage!,true)};
 activity(data.stage||0,false);
}

function pilot(){
 const {topics,sources,guide}=window.PILOT;
 return `<section class="pilot"><h2>Explore the brief</h2>${topics.map(t=>`<details><summary>${esc(t.name)}</summary><h3>${esc(t.title)}</h3>${para(t.intro)}${t.reading.map(([h,p])=>`<h4>${esc(h)}</h4>${para(p)}`).join('')}<h4>${esc(t.scene)}</h4>${para(t.situation)}${optionPanel(t.question,t.answers.map(([text,feedback],i)=>({text,feedback,best:t.best===i})),o=>o.feedback,o=>o.best)}<h4>Act</h4>${para(t.team)+para(t.service)}<h4>Reflect</h4>${para(t.reflection)+para(t.followup)}<h4>Sources</h4>${t.references.map(idx=>`<p>${external(sources[idx][0],sources[idx][2])}</p>`).join('')}</details>`).join('')}<details><summary>Denise’s conversation guide</summary>${guide.map(([label,txt])=>`<h4>${esc(label)}</h4>${para(txt)}`).join('')}</details></section>`
}

function introduction(b: Brief){
 const item=(window.INTRODUCTIONS||{})[b.slug];if(!item)return '';
 const minutes=Math.max(1,Math.round(item.seconds/60));
 return `<section class="introduction" aria-labelledby="introduction-title"><h2 id="introduction-title">An introduction to this brief</h2>
 <p id="introduction-help">Listen to a short introduction to this brief, about ${minutes===1?'1 minute':minutes+' minutes'}. The words are below.</p>
 <audio controls preload="none" aria-label="Listen: an introduction to ${esc(b.title)}" aria-describedby="introduction-help" src="/equity-toolkit-additions/audio/${esc(b.slug)}.mp3"></audio>
 <details><summary>Read the introduction</summary>${item.transcript.map(para).join('')}</details></section>`;
}
function story(b: Brief){
 const text=(window.BRIEF_STORIES||{})[b.slug];
 if(!text)return '';
 const voiced=(window.BRIEF_STORY_AUDIO||[]).includes(b.slug);
 return `<div class="story">${voiced?`<audio controls preload="none" aria-label="Listen: ${esc(b.name)}'s story" src="/equity-toolkit-additions/audio/story-${esc(b.slug)}.mp3"></audio>`:''}${text.map(para).join('')}</div>`;
}
