'use strict';
const C=window.COURSE,L=C.lessons,B=window.BRIEFS,$=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>Array.from(r.querySelectorAll(s));
let activeLesson=0,activeClip=0,audio=null,filter='',listScroll=0;
const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const fmt=t=>Number.isFinite(t)?Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'):'0:00';
const lessonURL=n=>'#lesson-'+n,analysisURL=n=>'#analysis-'+n;
const clipKey=(l,c)=>l.id+':'+c.id;
const checked=()=>L.filter(l=>state.completed[l.id]).length;
const resume=()=>`<a class="primary" href="#lesson-${state.lesson}">${state.started||Object.keys(state.clip).length?'Resume course':'Start course'}</a>`;
const hero=()=>'<img class="hero" src="/equity-analysis/learn-1776.avif" alt="" width="1776" height="1184">';
const routes={'#guide-0':'#guide-0','/learn/equity-toolkit':'#overview','/equity-review/toolkit':'#analysis-1','/minnesota-communities':'#briefs','/practice/requirements':'#guide-0','/minnesota-communities/prepare':'#guide-3','/minnesota-communities/assumptions':'#guide-2','/program/implementation':'#guide-5','/program/model':'#guide-1'};
const external=(label,href)=>routes[href]?('<a href="'+routes[href]+'">'+esc(label)+'</a>'):(/^https:\/\//.test(href)?'<a target="_blank" rel="noopener noreferrer" href="'+esc(href)+'">'+esc(label)+'</a>':esc(label));
function setView(title,content){document.title=(title==='Home'?'Equity Analysis Toolkit':title+' | Equity Analysis Toolkit')+(pacApp?' · '+pacApp:'');$('#view').innerHTML=content}
function progress(){
 const count=checked(),pct=Math.round(count*100/L.length);
 return `<div class="progressline"><span>${count} of ${L.length} lessons complete</span><strong>${pct}%</strong></div><progress aria-label="Course progress" value="${count}" max="${L.length}"></progress>`;
}
function lessonList(){
 return C.sections.map((s,j)=>`<section class="group"><h3>${esc(s)}</h3>${L.map((l,i)=>l.section!==s?'':`<a class="lessonlink ${state.completed[l.id]?'done':''}" href="#lesson-${i+1}" ${i+1===activeLesson?'aria-current="page"':''}><span class="lesson-number" aria-label="Lesson ${i+1}">${i+1}.</span><span>${esc(l.title)}${state.completed[l.id]?'<b class="lesson-complete">Completed</b>':''}</span><small>${l.minutes} min</small></a>`).join('')}</section>`).join('')
}
function overview(){
 setView('Course',pacBanner('learn','Companion course','Equity Analysis Toolkit',esc(C.summary),
   resume()+'<button class="flat" id="show-lessons">View lessons</button>')+`<div class="wrap coursehome">
 <div class="homecols"><section id="outline" tabindex="-1"><h2>Course outline</h2>${progress()}${lessonList()}</section>
 <aside><h2>About the course</h2><p><a href="#policy">What DHS requires of every employee</a> · <a href="#areas">Explore all 17 work areas</a></p>${C.description.map(s=>`<p>${esc(s)}</p>`).join('')}
 <details><summary>Learning objectives</summary><ul>${C.outcomes.map(s=>`<li>${esc(s)}</li>`).join('')}</ul></details>
 <details><summary>Source references</summary>${C.sources.map(s=>`<p>${external(s.title,s.href)}<br>${esc(s.note)}</p>`).join('')}</details>
 <div class="resources"><h3>Course resources</h3><a href="#briefs">Explore cultural briefs</a><a href="#analysis-1">Open the six-step analysis tool</a></div>
 <p class="muted">${saveOK?'Progress and practice notes stay in this browser.':'Progress is available for this session only.'}</p><a href="#help">Manage progress and backups</a></aside></div></div>`);
 $('#show-lessons').onclick=()=>{$('#outline').focus();$('#outline').scrollIntoView()};

}
function player(l){
 return `<section class="player" aria-label="Audio and transcript"><div class="listen">
 <h2 class="eyebrow">Lesson narration</h2><audio hidden preload="metadata" id="recording" aria-label="Recording"></audio>
 <label class="sound-line">Position<input id="position" type="range" min="0" step="1" value="0" max="0" disabled></label>
 <div class="playcontrols"><button id="back15" aria-label="Back 15 seconds">Back 15s</button><button id="resume-audio" class="primary">Play</button><button id="forward15" aria-label="Forward 15 seconds">Ahead 15s</button>
 </div>
 <div class="sound-options"><label class="sound-line">Volume<input id="volume" type="range" min="0" max="1" step="0.05" value="1"></label>
 <label class="sound-line">Speed<select id="speed" aria-label="Playback speed">${[.75,1,1.25,1.5,2].map(x=>`<option value="${x}">${x}×</option>`).join('')}</select></label></div><small id="saved-position"></small><button hidden id="retry-audio">Retry recording</button></div>
 <div class="transcript"><h2>Transcript</h2><div id="transcript-text" tabindex="0" role="region" aria-label="Recording transcript"></div></div></section>`
}
function storeAudio(){if(audio&&activeLesson&&!audio.error&&audio.readyState&&Number.isFinite(audio.currentTime)){const l=L[activeLesson-1];const k=clipKey(l,l.clips[activeClip]);const pos=audio.ended?0:audio.currentTime;if(Math.abs((state.positions[k]||0)-pos)>.95||audio.paused||audio.ended){state.positions[k]=pos;persist()}}}
function stopAudio(){if(!audio)return;storeAudio();const old=audio;audio=null;old.pause();old.removeAttribute('src');old.load()}
function clip(index,autoplay=false){
 stopAudio();let l=L[activeLesson-1],c=l.clips[index];activeClip=index;state.clip[l.id]=index;persist();
 const a=$('#recording').cloneNode(false);$('#recording').replaceWith(a);audio=a;
 const saved=state.positions[clipKey(l,c)]||0;
 $('#transcript-text').textContent=c.transcript;$('#transcript-text').scrollTop=0;
 $('#speed').value=state.speed;
 const btn=$('#resume-audio'),status=$('#saved-position');
 const seek=$('#position'),volume=$('#volume');
 seek.oninput=()=>{if(Number.isFinite(a.duration))a.currentTime=Math.min(a.duration,Number(seek.value))};
 volume.oninput=()=>{a.volume=Number(volume.value)};
 a.volume=Number(volume.value);
 function update(){
  if(a!==audio||a.error)return;
  btn.textContent=a.ended?'Replay':a.paused?'Play':'Pause';
  if(Number.isFinite(a.duration)){
   seek.disabled=false;
   seek.max=String(Math.ceil(a.duration));
   seek.value=String(Math.round(a.currentTime));
   const time=fmt(a.currentTime)+' of '+fmt(a.duration);
   seek.setAttribute('aria-valuetext',time);
   status.textContent=a.ended?'Recording finished':time;
  }
 }
 a.onloadedmetadata=()=>{if(a!==audio)return;if(saved>0&&saved<a.duration-.2)a.currentTime=saved;a.playbackRate=state.speed;update()};
 a.onplay=update;a.onpause=a.ontimeupdate=a.onended=()=>{if(a===audio){storeAudio();update()}};
 const failAudio=()=>{if(a===audio){status.textContent='Audio unavailable. The transcript is still available.';$('#retry-audio').hidden=false;btn.disabled=true}};
 $('#retry-audio').hidden=true;btn.disabled=false;$('#retry-audio').onclick=()=>clip(index,true);
 a.onerror=failAudio;
 a.onwaiting=()=>{if(a===audio)status.textContent='Waiting for audio…'};
 a.onstalled=()=>{if(a===audio){status.textContent='Audio loading slowly. Retry or read the transcript.';$('#retry-audio').hidden=false}};
 a.onplaying=()=>{if(a===audio){$('#retry-audio').hidden=true;update()}};
 a.src='/equity-analysis/'+c.src;a.playbackRate=state.speed;a.setAttribute('aria-label',c.title);
 const start=()=>{if(a.ended)a.currentTime=0;a.play().catch(()=>{if(a===audio){if(a.error)failAudio();else status.textContent='Playback did not start. Try the audio controls.'}})};
 btn.textContent=saved?'Resume':'Play';status.textContent=saved?'Saved at '+fmt(saved):'';
 btn.onclick=()=>a.paused?start():a.pause();
 $('#back15').onclick=()=>a.currentTime=Math.max(0,a.currentTime-15);
 $('#forward15').onclick=()=>{if(Number.isFinite(a.duration))a.currentTime=Math.min(a.duration,a.currentTime+15)};
 $('#speed').onchange=e=>{state.speed=Number(e.target.value);a.playbackRate=state.speed;persist()};

 if(autoplay)start()
}
const para=t=>`<p>${esc(t)}</p>`;
function optionPanel(question,options,feedback,correct){
 return `<section class="quiz"><h3>${esc(question)}</h3>${options.map(o=>`<button class="option" data-feedback="${esc(feedback(o))}" data-good="${correct(o)?1:0}" aria-pressed="false">${esc(o.text)}</button>`).join('')}<div class="feedback" role="status" hidden></div></section>`
}
function renderBlock(b,i,n){
 const h=esc(b.heading||b.title||''),l=L[n-1],title=h?`<h2>${h}</h2>`:'',intro=b.intro?para(b.intro):'';
 switch(b.kind){
 case 'text':return title+b.paragraphs.map(para).join('');
 case 'image':return `<figure><img loading="lazy" src="/equity-analysis/images/${esc(b.image.src.split('/').pop())}" alt="${esc(b.image.alt)}"></figure>`;
 case 'statement':return `<blockquote>${esc(b.text)}</blockquote>`;
 case 'note':return `<div class="note"><strong>${esc(b.lead)}</strong>${para(b.text)}</div>`;
 case 'numbered':return title+'<ol>'+b.items.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ol>';
 case 'accordion':return title+intro+b.items.map(x=>`<details><summary>${esc(x.title)}</summary>${para(x.body)}</details>`).join('');
 case 'tabs':case 'process':{const list=b.items||b.steps;return title+intro+`<div class="switch"><div class="tabs">${list.map((x,j)=>`<button data-tab="${j}" aria-pressed="${!j}">${esc(x.label||'Step '+(j+1))}</button>`).join('')}</div>${list.map((x,j)=>`<section data-panel="${j}" ${j?'hidden':''}>${x.title?'<h3>'+esc(x.title)+'</h3>':''}${para(x.body)}</section>`).join('')}</div>`}
 case 'flashcards':return title+intro+`<div class="flash">${b.cards.map(x=>`<button aria-pressed="false" class="flashcard"><span>${esc(x.front)}</span><span hidden>${esc(x.back)}</span><small>Turn card</small></button>`).join('')}</div>`;
 case 'twoColumn':return `<div class="duo">${b.columns.map(x=>`<div><h3>${esc(x.heading)}</h3>${para(x.text)}</div>`).join('')}</div>`;
 case 'scenario':return `<div class="eyebrow">Practice decision · Fictional example</div>${title}${para(b.setup)}${optionPanel(b.question,b.options,o=>o.feedback,o=>o.best)}`;
 case 'check':return `<div class="eyebrow">Check your understanding</div>`+optionPanel(b.question,b.options,o=>o.correct?b.right:b.wrong,o=>o.correct);
 case 'sorting':return title+intro+b.items.map(x=>`<label class="sort-row"><span>${esc(x.text)}</span><select class="sort" data-answer="${x.category}"><option value="">Choose a category</option>${b.categories.map((c,j)=>`<option value="${j}">${esc(c)}</option>`).join('')}</select><small aria-live="polite"></small></label>`).join('')+`<div class="sort-done" role="status" hidden>${esc(b.done)}</div>`;
 case 'quote':return `<blockquote>${esc(b.text)}<footer>${esc(b.who)}</footer></blockquote>`;
 case 'continue':return '<button class="primary keepgoing">Continue</button>';
 case 'useAtWork':{
 let step=[1,1,1,1,2,3,4,4,5,5,5,6,6,6][n-1];
 return `<div class="tool-banner"><div class="eyebrow">Apply it at work</div><h2>${esc(b.step)}</h2>${para(b.text)}<div class="row"><a class="primary" href="#analysis-${step}">Apply to a review</a>${(b.also||[]).map(x=>x.href==='/minnesota-communities'?'<a href="#briefs">Cultural briefs</a>':x.href==='/learn/equity-toolkit'?'<a href="#overview">Course overview</a>':external(x.label,x.href)).join('')}</div></div>`}
 default:throw Error("Unknown lesson block")
 }}

function score(){
 const quiz=$$('.reading .quiz');let good=0,answered=0;
 quiz.forEach((q,i)=>{
 const selected=$$('.option',q)[state.quiz[i]];
 if(!selected)return;
 answered++;if(selected.dataset.good==='1')good++;
 const f=$('.feedback',q);selected.setAttribute('aria-pressed','true');f.hidden=false;f.classList.toggle('good',selected.dataset.good==='1');
 f.innerHTML='<strong>'+(selected.dataset.good==='1'?'Why this works':'Consider another choice')+'</strong>'+para(selected.dataset.feedback)
 });
 $('#score').textContent=answered+' of 6 answered · '+good+' correct. Try any question again.';
 return answered===6;
}
function lesson(n){
 activeLesson=n;state.started=true;state.lesson=n;persist();
 const l=L[n-1],index=Math.min(l.clips.length-1,Math.max(0,Number(state.clip[l.id])||0)),isDone=()=>Boolean(state.completed[l.id]);
 const blocks=l.blocks.map((b,i)=>`<section class="learning-block ${b.kind}" tabindex="-1">${renderBlock(b,i,n)}</section>`).join('');
 setView(l.title,`<div class="shell">
 <aside class="sidebar" id="sidebar"><a class="sidehead" href="#overview">${hero()}<div class="sidelabel">Equity Analysis Toolkit<div id="prog">${progress()}</div></div></a><nav id="lesson-nav" aria-label="Lesson navigator">${lessonList()}</nav></aside>
 <div class="lesson-main"><div class="toolbar row"><button id="menu" aria-controls="sidebar" aria-expanded="true">Lessons</button><a href="#overview">Course overview</a>${returnLink()}</div>
 <div class="lesson-head"><span class="eyebrow">Lesson ${n} of 14 &nbsp; · &nbsp; ${l.minutes} min</span><h1>${esc(l.title)}</h1><button id="mark-done" class="flat"></button></div>
 ${n===1?'<p>DHS expects every employee to use the agency toolkit. A decision in any role can affect racial equity and access to services across Minnesota. <a href="#policy">Learn why</a> or <a href="#areas">choose a practice decision</a>.</p>':''}
 ${player(l)}
 <div class="reading">${n===14?'<div id="score" class="hint" role="status"></div>':''}${blocks}${lessonConnection(n)}<div class="row foot"><a href="${n>1?lessonURL(n-1):'#overview'}">${n>1?'Previous lesson':'Course overview'}</a><button class="primary" id="complete-next"></button></div></div></div></div>`);
 function labels(){
 $('#mark-done').textContent=isDone()?'Completed · Undo':'Mark lesson complete';
 $('#complete-next').textContent=(isDone()?'':'Complete and ')+(n===L.length?(isDone()?'Course overview':'return to outline'):(isDone()?'Next lesson':'continue'));
 }
 labels();clip(index);
 if(n===14)score();
 function allow(){if(n!==14||score())return true;feedback('Answer all six questions before marking the knowledge check complete.',true);return false}
 const shell=$('.shell'),side=$('.sidebar'),menu=$('#menu');
 function open(open){shell.classList.toggle('closed',!open);menu.setAttribute('aria-expanded',open);if(open){const a=$('[aria-current]',side),scroller=matchMedia('(max-width: 960px)').matches?side:$('#lesson-nav');if(a)scroller.scrollTop=Math.max(0,scroller.scrollTop+a.getBoundingClientRect().top-scroller.getBoundingClientRect().top-scroller.clientHeight/2)}}
 open(!matchMedia('(max-width: 960px)').matches);
 menu.onclick=()=>open(shell.classList.contains('closed'));
 $('#mark-done').onclick=()=>{if(!isDone()&&!allow())return;state.completed[l.id]=!isDone();persist();$('#prog').innerHTML=progress();$('#lesson-nav').innerHTML=lessonList();labels()};
 $('#complete-next').onclick=()=>{if(!allow())return;state.completed[l.id]=true;persist();location.hash=n<L.length?lessonURL(n+1):'#overview'};
}
const briefURL=b=>'#brief/'+b.slug;
const pic=(b,size='')=>'/equity-analysis/people/'+b.slug+size+'.webp';
function directory(){
 setView('Cultural briefs',pacBanner('community','Minnesota communities','Cultural briefs',
   'Start with one person’s story. Try three decisions, then explore community history and apply what you learned to your work.',
   '<button class="primary" data-focus="filter">Find a community</button>')+`<div class="wrap library">
 <div class="row">${backCase()}${returnLink()}</div>
 <div class="mast"><h2>Browse cultural briefs</h2>
 <label class="search"><input type="search" id="filter" placeholder="Find a community or name" aria-label="Find a community or name" value="${esc(filter)}" maxlength="90"></label></div>
 <p>A brief cannot establish a person’s preferences or replace community consultation. <a href="#policy">Why this matters at DHS</a></p>
 <div class="libtools"><span aria-live="polite" id="results"></span><label>Sort by <select id="sort"><option value="az">Name (A–Z)</option><option value="za">Name (Z–A)</option><option value="recent">Recently opened</option></select></label></div>
 <section aria-label="Community briefs" id="tiles" class="tiles"></section>
 <p class="muted">For Tribal relations and consultation, we defer to the Office of Indian Affairs and the responsible Department of Human Services offices.</p>
 <div class="row foot"><a href="#analysis-3">Step 3 · Engaging communities</a><a href="#lesson-6">Open lesson 6</a></div></div>`);
 const field=$('#filter'),sort=$('#sort');sort.value=state.sort||'az';
 const norm=t=>t.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 function draw(){
 filter=field.value;const query=norm(filter);
 const list=B.filter(b=>norm([b.title,b.slug,storyFor(b).name,storyFor(b).title].join(' ')).includes(query)||norm(b.title).replaceAll(' ','').includes(query.replaceAll(' ','')));
 if(sort.value==='za')list.reverse();
 if(sort.value==='recent')list.sort((a,b)=>(state.brief[b.slug]?.time||0)-(state.brief[a.slug]?.time||0));
 $('#results').textContent=(query?list.length+' of ':'')+'42 entries';
 $('#tiles').innerHTML=list.length?list.map((b,i)=>`<a class="tile" href="${briefURL(b)}"><div class="thumb">${b.slug==='african-american'?'<div class="jo-thumb"><img src="/equity-analysis/denise-jo.webp" alt=""></div>':`<img src="${pic(b,'-sm')}" srcset="${pic(b,'-sm')} 768w, ${pic(b,'-md')} 1440w" sizes="(max-width:570px) 90vw, (max-width:960px) 44vw, (max-width:1500px) 29vw, 460px" alt="" width="768" height="432" loading="${i<6?'eager':'lazy'}">`}</div><div class="tiletext"><p class="meet-name">Meet ${esc(storyFor(b).name)}</p><h2>${esc(b.title)}${b.gated?'<small style="display:block">Consultation guidance</small>':''}</h2>${state.brief[b.slug]?.done?`<span class="lesson-complete">Completed</span>`:''}</div></a>`).join(''):'<div class="empty"><h2>No matching briefs</h2><button id="clear">Show all briefs</button></div>';
 if($('#clear'))$('#clear').onclick=()=>{field.value='';draw();field.focus()};
 }
 field.oninput=draw;sort.onchange=()=>{state.sort=sort.value;persist();draw()};draw();
 $('#tiles').onclick=()=>{listScroll=window.scrollY};
}
function readingText(body){
 return body.split(/\n\n+/).map(part=>{
 const str=esc(part).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g,'<a rel="noopener noreferrer" target="_blank" href="$2">$1</a>').replace(/\n/g,'<br>');
 return /^#{1,5}\s/.test(str)?'<h4>'+str.replace(/^#{1,5}\s/,'')+'</h4>':'<p>'+str+'</p>'
 }).join('')
}
function brief(b){
 const i=B.indexOf(b),x=storyFor(b),data=b.gated?{stage:0,notes:{}}:(state.brief[b.slug]??={stage:0,notes:{}}),steps=['Learn','Practice','Act','Reflect'];
 data.time=Date.now();persist();
 const sections=window.READINGS[b.slug];
 const denise=isDeniseGuide(b);
 const guide=denise?{
  words:x.words,
  action:'Ask Denise to confirm the pickup she wants. Keep her request open until someone confirms the ride.',
  alternative:'Close the request because the file says “Declined transportation.”',
  reason:'Denise declined the 6:30 pickup. She needs a ride after playback. Aunt Jo is helping with introductions.',
  questions:['What does Denise need to finish before she leaves?','Where and when would she like to board?','How would she like to hear back?']
 }:b;
 const noteContext='The file says “Declined transportation.” Denise declined the 6:30 pickup so her neighbors could review their recordings until 7. She requested an accessible ride at 7:15 p.m. from the level side entrance. The provider hasn’t confirmed it. Contact Denise directly.';
 const exampleNote='Denise needs a ride after playback. She declined the 6:30 pickup and requested an accessible ride at 7:15 p.m. from the level side entrance. The coordinator will request the ride today and agree with Denise on a time to call back, even if confirmation is still pending.';
 setView(b.title,storyIntro(b)+`<div class="wrap brief">
 <div class="briefcols"><div class="guide">
 <div class="eyebrow">Conversation guide · Fictional example</div><h2 id="conversation-title" tabindex="-1">What would you ask ${esc(x.name)}?</h2>
 <p class="words">“${esc(guide.words)}”</p>
 ${kellyControls(guide.words,'Listen to '+x.name+'’s request')}
 <div class="tabs guide-steps" role="group" aria-label="Learning activities">${steps.map((s,j)=>`<button data-stage="${j}">${s}</button>`).join('')}</div>
 <div id="activity"></div>${briefConnection()}</div>
 <aside id="chapters"><h2 id="read-title" tabindex="-1">${i===0?'Minnesota stories':b.gated?'Tribal relations and consultation':'Community context'}</h2>
 ${i===0?pilot():''}
 ${b.gated?para(sections[0].body)+kellyControls(sections[0].body,'Listen to consultation guidance'):`<div class="chapters">${sections.map(s=>`<details><summary>${esc(s.heading)}</summary><div>${kellyControls(asWords(s.heading+'. '+s.body),'Read this section with Kelly')}${readingText(s.body)}</div></details>`).join('')}</div>`}
 
 <a href="#lesson-6">Lesson 6 · Engaging communities</a></aside>
 </div><nav class="foot row" aria-label="More briefs">${i?`<a href="${briefURL(B[i-1])}">Previous brief</a>`:'<a href="#briefs">All cultural briefs</a>'}${i<B.length-1?`<a href="${briefURL(B[i+1])}">Next brief</a>`:'<a href="#briefs">All cultural briefs</a>'}</nav></div>`);
 bindStory(b);
 const plan=denise?[
  'How would you replace “Declined transportation” in Denise’s support plan?',
  'Who will request the ride, and what still needs confirmation?',
  'When will you contact Denise, and how will you check that the ride worked?'
 ]:['What will you do?','Who will take the lead?','When will you check back, and what will tell you it helped?'];
 const field=(label,k)=>`<label class="question">${esc(label)}<textarea maxlength="5000" data-note="${k}" rows="2">${esc(data.notes[k]||'')}</textarea></label>`;
 const prompts=guide.questions;
 function activity(j,focus){
 data.stage=j;persist();
 for(const btn of $$('[data-stage]'))btn.setAttribute('aria-pressed',+btn.dataset.stage===j);
 const choices=[guide.action,guide.alternative];if((i+Math.floor(i/3))%2===0)choices.reverse();
 const content=[
 `<h3>Explore the conversation</h3>${b.gated?para(sections[0].body)+kellyControls(sections[0].body,'Listen to consultation guidance'):`<p>Use the brief to prepare questions. Give the person room to describe their own experience.</p>`}<ul>${prompts.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`,
 optionPanel('What would you do first?',choices.map(text=>({text})),()=>guide.reason,o=>o.text===guide.action),
 denise?`<h3 id="denise-act">Write Denise’s support plan note</h3>${para(noteContext)}
 <p class="muted">Practice with fictional details only. Anyone using this browser profile may see your saved draft.</p>
 ${plan.map(field).join('')}
 <details id="compare-note"><summary>Compare with an example</summary>${para(exampleNote)}
 <p>Would another worker know which time Denise declined, what she still needs and who will call her? Revise your note above.</p></details>
 <div class="row"><button type="button" id="save-note" disabled>Download practice note</button>
 <a href="/#tasks">Find another tool</a></div>`:`<h3>Plan your next step</h3>${para(guide.action)}${plan.map(field).join('')}`,
 `<h3>Think it through</h3>${para(x.check)}${field(x.lens,3)}<button id="export">Save field guide</button>`
 ];
 const lines=[prompts.join(' '),['What would you do first?',...choices].join(' '),[denise?noteContext:guide.action,...plan].join(' '),x.check+' '+x.lens];
 $('#activity').innerHTML=kellyControls(lines[j],'Listen to this activity')+content[j]+(j>1&&!(denise&&j===2)?'<p class="muted">Use fictional details only. '+(b.gated?'These notes clear when you leave this brief.':'Anyone using this browser profile can see saved notes.')+'</p>':'')+`<button class="primary" id="advance">${j===3?(data.done?'Return to briefs':'Finish brief'):'Continue to '+steps[j+1].toLowerCase()}</button>`;
 if(denise&&j===2){
  const save=$('#save-note'), fields=$$('#activity [data-note]');
  const update=()=>{save.disabled=!fields.some(field=>field.value.trim())};
  fields.forEach(field=>field.addEventListener('input',update));
  update();
  save.onclick=()=>{
   const parts=['Fictional practice · Denise’s support plan',...fields.map((field,i)=>plan[i]+'\n'+(field.value.trim()||'[To complete]'))];
   download(new Blob([parts.join('\n\n')],{type:'text/plain;charset=utf-8'}),'One-DSD-practice-note.txt');
  };
 }
 if(focus){let h=$('#activity h3');h.tabIndex=-1;h.focus({preventScroll:true});$('.guide-steps').scrollIntoView({block:'nearest'})}
 $('#advance').onclick=()=>{if(j===3){data.done=true;persist();location.hash='#briefs'}else activity(j+1,true)};
 if($('#export'))$('#export').onclick=()=>{
 const file=new Blob([[b.title,'Fictional example',storyText(x),guide.words,...prompts,guide.action,guide.reason,x.check,x.lens,...plan.map((x,k)=>x+'\n'+(data.notes[k]||'')),'Reflection\n'+(data.notes[3]||'')].join('\n\n')],{type:'text/plain;charset=utf-8'});
 download(file,b.slug+'-field-guide.txt')};

 }
 $('.guide').oninput=e=>{if(e.target.matches('[data-note]')){data.notes[e.target.dataset.note]=e.target.value;persist()}};
 $('.guide-steps').onclick=e=>{const btn=e.target.closest('[data-stage]');if(btn)activity(+btn.dataset.stage,true)};
 activity(data.stage||0,false);
}

function pilot(){
 const {topics,sources,guide}=window.PILOT;
 return `<section class="pilot"><h2>Explore the brief</h2>${topics.map(t=>`<details><summary>${esc(t.name)}</summary><h3>${esc(t.title)}</h3>${kellyControls([t.title,t.intro,...t.reading.flat(),t.scene,t.situation,t.question,...t.answers.map(row=>row[0]),t.team,t.service,t.reflection,t.followup].join(' '),'Listen to this topic')}${para(t.intro)}${t.reading.map(([h,p])=>`<h4>${esc(h)}</h4>${para(p)}`).join('')}<h4>${esc(t.scene)}</h4>${para(t.situation)}${optionPanel(t.question,t.answers.map(([text,feedback],i)=>({text,feedback,best:t.best===i})),o=>o.feedback,o=>o.best)}<h4>Act</h4>${para(t.team)+para(t.service)}<h4>Reflect</h4>${para(t.reflection)+para(t.followup)}<h4>Sources</h4>${t.references.map(idx=>`<p>${external(sources[idx][0],sources[idx][2])}</p>`).join('')}</details>`).join('')}<details><summary>Conversation guide</summary>${kellyControls(guide.flat().join('. '),'Listen to the guide')}${guide.map(([label,txt])=>`<h4>${esc(label)}</h4>${para(txt)}`).join('')}</details></section>`
}

document.querySelector('.skip').onclick=e=>{e.preventDefault();$('#main').focus();$('#main').scrollIntoView()};
$('#view').addEventListener('click',e=>{
 const btn=e.target.closest('button');if(!btn)return;
 if(btn.matches('[data-feedback]')){
 const q=btn.closest('.quiz'),f=$('.feedback',q);
 for(const el of $$('.option',q))el.setAttribute('aria-pressed',el===btn);
 f.hidden=false;f.classList.toggle('good',btn.dataset.good==='1');
 f.innerHTML=`<strong>${btn.dataset.good==='1'?'Why this works':'Consider another choice'}</strong>${para(btn.dataset.feedback)}`;
 if(btn.dataset.feedback)f.insertAdjacentHTML('beforeend',kellyControls(btn.dataset.feedback,'Listen to feedback'));
 if(activeLesson===14){state.quiz[$$('.reading .quiz').indexOf(q)]=$$('.option',q).indexOf(btn);persist();score()}
 }else if(btn.matches('[data-tab]')){
 const group=btn.closest('.switch');
 for(const el of $$('[data-tab]',group))el.setAttribute('aria-pressed',btn===el);
 for(const el of $$('[data-panel]',group))el.hidden=el.dataset.panel!==btn.dataset.tab;
 }else if(btn.matches('.flashcard')){
 const value=btn.getAttribute('aria-pressed')==='true';btn.setAttribute('aria-pressed',!value);
 const [front,back]=$$('span',btn);front.hidden=!value;back.hidden=value;$('small',btn).textContent=value?'Turn card':'Show front'
 }else if(btn.matches('.keepgoing')){let next=btn.closest('.learning-block').nextElementSibling;next?.focus();next?.scrollIntoView({block:'start'})}
});
$('#view').addEventListener('change',e=>{
 const t=e.target;if(t.matches('.sort')){
 t.nextElementSibling.textContent=t.value===t.dataset.answer?'Correct':t.value?'Try again':'';
 const parent=t.closest('.learning-block');$('.sort-done',parent).hidden=!$$('.sort',parent).every(x=>x.value===x.dataset.answer)
 }});
