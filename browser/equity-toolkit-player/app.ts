'use strict';
const C=window.COURSE,L=C.lessons,B=window.BRIEFS,$=<E extends Element = HTMLElement>(s: string,r: ParentNode=document)=>r.querySelector(s) as E,$$=<E extends Element = HTMLElement>(s: string,r: ParentNode=document)=>Array.from(r.querySelectorAll<E>(s));
const site="",key="dhs-toolkit-player-v1";
const fresh=(): PlayerState=>({lesson:1,clip:{},positions:{},completed:{},answers:{},mode:'full',brief:{},speed:1});
let state=fresh(),saveOK=true,activeLesson=0,audio: HTMLAudioElement | null=null,filter='',listScroll=0;
try{Object.assign(state,JSON.parse(localStorage.getItem(key)||'{}') as Partial<PlayerState>)}catch{saveOK=false}
function persist(){try{localStorage.setItem(key,JSON.stringify(state))}catch{saveOK=false}}
const esc=(v: unknown)=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x as '&'|'<'|'>'|'"'|"'"]));
const fmt=(t: number)=>Number.isFinite(t)?Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'):'0:00';
const lessonURL=(n: number)=>'#lesson-'+n,analysisURL=(n: number)=>'#analysis-'+n;
/** The lessons a person sees: on One DSD the Rise copy of the course (rise.ts), elsewhere this player's own. */
const lessonsShown=(): {id: string,title: string}[]=>window.RISE_COURSE?.lessons??L;
const lengthOf=(t: number)=>{const m=Math.floor(t/60),s=t%60;return [m?m+(m===1?' minute':' minutes'):'',s?s+(s===1?' second':' seconds'):''].filter(Boolean).join(' ')};
const checked=()=>L.filter(l=>state.completed[l.id]).length;
const resume=()=>`<a class="primary" href="#lesson-${state.lesson}">${state.started||Object.keys(state.clip).length?'Resume course':'Start course'}</a>`;
const heroAlt='A woman leads a meeting at the head of a conference table. The whiteboard reads “Nothing about us without us.”';
const hero=()=>`<img class="hero" src="/equity-toolkit-player/images/cover.webp" alt="${heroAlt}" width="3840" height="1748" fetchpriority="high">`;
const routes: Record<string, string>={'/learn/equity-toolkit':'#overview','/equity-review/toolkit':'#analysis-1','/minnesota-communities':'#briefs'};
const external=(label: string,href: string)=>routes[href]?`<a href="${routes[href]}">${esc(label)}</a>`:`<a href="${esc(href.startsWith('/')?site+href:href)}" target="_blank" rel="noopener noreferrer">${esc(label)}${href.startsWith("/")?" (optional · One DSD)":""}</a>`;
function setView(title: string,content: string){document.title=title+' | DHS Equity Analysis Toolkit';$('#view').innerHTML=content}
function progress(){
 const count=checked(),pct=Math.round(count*100/L.length);
 return `<div class="progressline"><span>${count} of ${L.length} lessons complete</span><strong>${pct}%</strong></div><progress aria-label="Course progress" value="${count}" max="${L.length}"></progress>`;
}
function lessonList(){
 return C.sections.map((s,j)=>`<section class="group"><h3>${esc(s)}</h3>${L.map((l,i)=>l.section!==s?'':`<a class="lessonlink ${state.completed[l.id]?'done':''}" href="#lesson-${i+1}" ${i+1===activeLesson?'aria-current="page"':''}><span class="circle" aria-label="${state.completed[l.id]?'Done':'Lesson '+(i+1)}">${state.completed[l.id]?'Done':i+1}</span><span>${esc(l.title)}</span><small>${l.minutes} min</small></a>`).join('')}</section>`).join('')
}
function overview(){
 setView('Equity Analysis Toolkit',`<div class="wrap coursehome">
 <section class="cover"><div class="cover-copy"><div class="eyebrow">DHS learning</div><h1>Equity Analysis Toolkit</h1><p class="lead">${esc(C.summary)}</p><div class="row">${resume()}<button class="flat" id="show-lessons">View lessons</button></div></div>${hero()}</section>
 <div class="homecols"><section id="outline" tabindex="-1"><h2>Course outline</h2>${progress()}${lessonList()}</section>
 <aside><h2>About the course</h2>${C.description.map(s=>`<p>${esc(s)}</p>`).join('')}
 <details><summary>Learning objectives</summary><ul>${C.outcomes.map(s=>`<li>${esc(s)}</li>`).join('')}</ul></details>
 <details><summary>Sources and further reading</summary>${C.sources.map(s=>`<p>${external(s.title,s.href)}<br>${esc(s.note)}</p>`).join('')}</details>
 <div class="resources"><h3>Course resources</h3><a href="#briefs">Explore 42 cultural briefs</a><a href="#analysis-1">Open the six-step analysis tool</a></div>
 ${saveOK?'':'<p class="muted">Progress is available for this session only.</p>'}<button id="reset" class="flat">Reset progress</button></aside></div></div>`);
 $('#show-lessons').onclick=()=>{$('#outline').focus();$('#outline').scrollIntoView()};
 $('#reset').onclick=()=>{if(confirm('Clear your lesson progress, recording positions, guide notes and analysis responses from this browser?')){state=fresh();persist();overview()}}
}
/**
 * A recording: its title and length, one row of controls, and the exact words behind "Read the transcript". It never
 * starts by itself. `key` names the place it keeps in state.positions.
 */
function player(r: Recording,key: string,label=r.title){
 const id='rec-'+key.replace(/[^a-z0-9]+/gi,'-');
 return `<div class="rec" role="group" aria-labelledby="${id}" data-rec="${esc(key)}">
 <div class="rec-head"><span class="eyebrow">Listen</span><p class="rec-title" id="${id}">${esc(label)}</p><span class="rec-length">${lengthOf(r.seconds)}</span></div>
 <div class="rec-row"><button class="primary rec-play" aria-describedby="${id}">Play</button>
 <input type="range" class="rec-seek" min="0" max="${r.seconds}" step="1" value="0" aria-label="Position in the recording" aria-valuetext="0:00 of ${fmt(r.seconds)}">
 <span class="rec-time">0:00 / ${fmt(r.seconds)}</span>
 <label class="rec-speed"><span>Speed</span><select>${[.75,1,1.25,1.5,2].map(x=>`<option value="${x}" ${x===state.speed?'selected':''}>${x}×</option>`).join('')}</select></label></div>
 <p class="rec-status" role="status" hidden></p>
 <audio preload="none" src="${esc(r.src)}"></audio>
 <details><summary>Read the transcript</summary><div class="rec-words">${r.note?`<p class="muted">${esc(r.note)}</p>`:''}${r.transcript.map(para).join('')}</div></details></div>`
}
/** The controls of every recording on the page just drawn. Playing one pauses the other. */
function wirePlayers(){
 for(const box of $$('.rec')){
 const a=$<HTMLAudioElement>('audio',box),btn=$('.rec-play',box),seek=$<HTMLInputElement>('.rec-seek',box),status=$('.rec-status',box),k=box.dataset.rec!,total=Number(seek.max);
 let at=state.positions[k]||0;if(at>=total)at=0;
 const show=()=>{
 btn.textContent=!a.paused?'Pause':a.ended?'Replay':at>0?'Resume':'Play';
 const now=Math.min(at,total);seek.value=String(Math.floor(now));seek.style.setProperty('--played',now*100/total+'%');
 seek.setAttribute('aria-valuetext',fmt(now)+' of '+fmt(total));$('.rec-time',box).textContent=fmt(now)+' / '+fmt(total)};
 const say=(t: string)=>{status.textContent=t;status.hidden=!t};
 const keep=()=>{state.positions[k]=a.ended?0:at;persist()};
 a.onloadedmetadata=()=>{a.playbackRate=state.speed;if(at>0)a.currentTime=at};
 a.ontimeupdate=()=>{if(a.readyState&&!a.seeking){at=a.currentTime;show()}};
 a.onplay=()=>{say('');show()};
 a.onpause=()=>{keep();show()};
 a.onended=()=>{at=total;keep();show()};
 a.onerror=()=>say('This recording could not be loaded. The transcript below has every word.');
 btn.onclick=()=>{
 if(!a.paused){a.pause();return}
 if(audio&&audio!==a)audio.pause();
 audio=a;if(a.ended||at>=total){at=0;if(a.readyState)a.currentTime=0}
 a.playbackRate=state.speed;a.play().catch(()=>{if(!a.error&&audio===a)say('Press Play again to start the recording.')})};
 seek.oninput=()=>{at=Number(seek.value);if(a.readyState)a.currentTime=at;state.positions[k]=at;persist();show()};
 $<HTMLSelectElement>('select',box).onchange=e=>{
 state.speed=Number((e.target as HTMLSelectElement).value);persist();
 for(const other of $$<HTMLSelectElement>('.rec select'))other.value=String(state.speed);
 for(const other of $$<HTMLAudioElement>('.rec audio'))other.playbackRate=state.speed};
 show();
 }
}
/** Leaving a lesson stops its recording and keeps the place. */
function stopAudio(){const old=audio;audio=null;if(old&&!old.paused)old.pause()}
const para=(t: string)=>`<p>${esc(t)}</p>`;
function optionPanel<O extends Choice>(question: string,options: O[],feedback: (o: O)=>string | undefined,correct: (o: O)=>boolean | undefined,level: 'h2' | 'h3'='h3'){
 return `<section class="quiz"><${level}>${esc(question)}</${level}>${options.map(o=>`<button class="option" data-feedback="${esc(feedback(o))}" data-good="${correct(o)?1:0}" aria-pressed="false">${esc(o.text)}</button>`).join('')}<div class="feedback" role="status" hidden></div></section>`
}
function renderBlock(b: Block,i: number,n: number){
 const l=L[n-1],title='heading' in b&&b.heading?`<h2>${esc(b.heading)}</h2>`:'',intro='intro' in b&&b.intro?para(b.intro):'';
 switch(b.kind){
 case 'text':return title+b.paragraphs.map(para).join('');
 case 'image':return band(b.photo);
 case 'statement':return `<blockquote>${esc(b.text)}</blockquote>`;
 case 'note':return `<div class="note"><strong>${esc(b.lead)}</strong>${para(b.text)}</div>`;
 case 'numbered':return title+'<ol>'+b.items.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ol>';
 case 'accordion':return title+intro+b.items.map(x=>`<details><summary>${esc(x.title)}</summary>${para(x.body)}</details>`).join('');
 case 'tabs':case 'process':{const list=b.kind==='tabs'?b.items:b.steps;return title+intro+`<div class="switch"><div class="tabs">${list.map((x,j)=>`<button data-tab="${j}" aria-pressed="${!j}">${esc(x.label||'Step '+(j+1))}</button>`).join('')}</div>${list.map((x,j)=>`<section data-panel="${j}" ${j?'hidden':''}>${x.title?'<h3>'+esc(x.title)+'</h3>':''}${para(x.body)}</section>`).join('')}</div>`}
 case 'flashcards':return title+intro+`<div class="flash">${b.cards.map(x=>`<button aria-pressed="false" class="flashcard"><span>${esc(x.front)}</span><span hidden>${esc(x.back)}</span><small>Turn card</small></button>`).join('')}</div>`;
 case 'twoColumn':return `<div class="duo">${b.columns.map(x=>`<div><h2>${esc(x.heading)}</h2>${para(x.text)}</div>`).join('')}</div>`;
 case 'scenario':return `<div class="eyebrow">Team scenario</div>${title}${para(b.setup)}${b.lines.map(x=>`<div class="dialogue"><span class="face"><img src="/equity-toolkit-player/images/C${x.cast}.webp" alt="" width="600" height="1066" loading="lazy"></span><div><strong>${esc(x.role)}</strong>${para(x.text)}</div></div>`).join('')}${optionPanel(b.question,b.options,o=>o.feedback,o=>o.best)}`;
 case 'check':{const checks=l.blocks.filter(x=>x.kind==='check');return `<div class="eyebrow">${checks.length>1?`Question ${checks.indexOf(b)+1} of ${checks.length}`:'Check your understanding'}</div>`+optionPanel(b.question,b.options,o=>o.correct?b.right:b.wrong,o=>o.correct,'h2')}
 case 'sorting':return title+intro+b.items.map(x=>`<label class="sort-row"><span>${esc(x.text)}</span><select class="sort" data-answer="${x.category}"><option value="">Choose a category</option>${b.categories.map((c,j)=>`<option value="${j}">${esc(c)}</option>`).join('')}</select><small aria-live="polite"></small></label>`).join('')+`<div class="sort-done" role="status" hidden>${esc(b.done)}</div>`;
 case 'quote':return `<blockquote>${esc(b.text)}<footer>${esc(b.who)}</footer></blockquote>`;
 case 'continue':return '<button class="primary keepgoing">Continue</button>';
 case 'recording':return title+player(b.recording,l.id+':'+i);
 case 'downloads':return title+intro+`<ul class="downloads">${b.items.map(x=>`<li><a href="${esc(x.href)}" download>Download the ${esc(x.type)} version</a><span>${esc(x.title)}, ${x.pages} ${x.pages===1?'page':'pages'}</span></li>`).join('')}</ul>`;
 case 'credit':return `<p class="muted">${b.parts.map(x=>x.href?`<a href="${esc(x.href)}" target="_blank" rel="noopener noreferrer">${esc(x.text)}</a>`:esc(x.text)).join('')}</p>`;
 case 'useAtWork':return `<div class="tool-banner"><div class="eyebrow">Apply it at work</div><h2>${esc(b.step)}</h2>${para(b.text)}<div class="row"><a class="primary" href="#analysis-${b.toolStep}">Open analysis tool</a>${(b.also||[]).map(x=>x.href==='/minnesota-communities'?'<a href="#briefs">Cultural briefs</a>':x.href==='/learn/equity-toolkit'?'<a href="#overview">Course overview</a>':external(x.label,x.href)).join('')}</div></div>`;
 default:return b satisfies never
 }}
/** A photograph across the full width of the page. The browser picks the size that suits the screen. */
function band(p: Photo){
 const set=(type: string,widths: number[])=>widths.map(w=>`${p.base}-${w}.${type} ${w}w`).join(', '),sizes='(max-width: 960px) 100vw, 80vw';
 return `<figure class="band"><picture><source type="image/avif" srcset="${set('avif',[960,1600,2560,3840])}" sizes="${sizes}"><img src="${p.base}-1600.webp" srcset="${set('webp',[960,1600,2560])}" sizes="${sizes}" alt="${esc(p.alt)}" width="${p.width}" height="${p.height}" loading="lazy" decoding="async"${p.focus?` style="object-position:${p.focus}"`:''}></picture></figure>`
}

function lesson(n: number){
 activeLesson=n;state.started=true;state.lesson=n;persist();
 const l=L[n-1],isDone=()=>Boolean(state.completed[l.id]);
 const blocks=l.blocks.map((b,i)=>`<section class="learning-block kind-${b.kind}" tabindex="-1">${renderBlock(b,i,n)}</section>`).join('');
 setView(l.title,`<div class="shell">
 <aside class="sidebar" id="sidebar"><a class="sidehead" href="#overview"><div class="sidelabel">Equity Analysis Toolkit<div id="prog">${progress()}</div></div></a><nav id="lesson-nav" aria-label="Lesson navigator">${lessonList()}</nav></aside>
 <div class="lesson-main"><div class="toolbar"><button id="menu" aria-controls="sidebar" aria-expanded="true">Lessons</button><a href="#overview">Course overview</a></div>
 <div class="lesson-head"><span class="eyebrow">Lesson ${n} of ${L.length} &nbsp; · &nbsp; ${l.minutes} min</span><h1>${esc(l.title)}</h1><button id="mark-done" class="flat"></button></div>
 ${player(l.introduction,l.id+':introduction')}
 ${l.narration?`<details class="more-audio"><summary>Listen to the lesson’s main points, ${lengthOf(l.narration.seconds)}</summary>${player(l.narration,l.id+':narration','The lesson’s main points, read aloud')}</details>`:''}
 <div class="reading">${blocks}<div class="row foot"><a href="${n>1?lessonURL(n-1):'#overview'}">${n>1?'Previous lesson':'Course overview'}</a><button class="primary" id="complete-next"></button></div></div></div></div>`);
 function labels(){
 $('#mark-done').innerHTML=isDone()?'Completed · Undo':'Mark lesson complete';
 $('#complete-next').textContent=(isDone()?'':'Complete and ')+(n===L.length?(isDone()?'Course overview':'finish course'):(isDone()?'Next lesson':'continue'));
 }
 labels();wirePlayers();
 const shell=$('.shell'),side=$('.sidebar'),menu=$('#menu');
 function open(open: boolean){shell.classList.toggle('closed',!open);menu.setAttribute('aria-expanded',open);if(open){const a=$('[aria-current]',side),scroller=matchMedia('(max-width: 960px)').matches?side:$('#lesson-nav');if(a)scroller.scrollTop=Math.max(0,scroller.scrollTop+a.getBoundingClientRect().top-scroller.getBoundingClientRect().top-scroller.clientHeight/2)}}
 open(!matchMedia('(max-width: 960px)').matches);
 menu.onclick=()=>open(shell.classList.contains('closed'));
 $('#mark-done').onclick=()=>{state.completed[l.id]=!isDone();persist();$('#prog').innerHTML=progress();$('#lesson-nav').innerHTML=lessonList();labels()};
 $('#complete-next').onclick=()=>{state.completed[l.id]=true;persist();location.hash=n<L.length?lessonURL(n+1):'#overview'};
}
function analysis(n: number){
 const inst=state.mode==='scan'?C.scan:C.full,stage=inst.stages[n-1],linked=C.mapping[n-1],l=lessonsShown()[linked-1],last=lessonsShown().length;
 const questions=(qs: Question[])=>qs.map(q=>`<label class="question">${esc(q.prompt)}${q.help?`<small>${esc(q.help)}</small>`:''}<textarea rows="3" data-question="${esc(q.id)}" placeholder="Enter your practice response">${esc(state.answers[q.id]||'')}</textarea></label>`).join('');
 setView('Six-step equity analysis',`<div class="wrap analysis">
 <div class="mast"><div><div class="eyebrow">Practice worksheet</div><h1>Six-step equity analysis</h1></div>
 <label>Worksheet type<select id="mode"><option value="full">Full analysis</option><option value="scan">Adapted scan</option></select></label></div>
 <p>Use a practice example and leave out identifying information. Your responses stay in this browser.</p>
 <div class="worksheet"><nav class="stepnav" aria-label="Analysis steps">${inst.stages.map((s,i)=>`<a ${n===i+1?'aria-current="step"':''} href="#analysis-${i+1}"><span class="eyebrow">Step ${i+1}</span>${esc(s.title)}</a>`).join('')}<a href="#lesson-${state.lesson}">Return to lesson ${state.lesson}</a></nav>
 <section><details id="preparation" ${state.lesson===3&&n===1?'open':''}><summary>Preparation</summary>${para(inst.preparationIntro)}${questions(inst.preparation)}</details>
 <div class="linked"><div><div class="eyebrow">Related lesson</div><strong>${esc(l.title)}</strong></div><a class="primary" href="#lesson-${linked}">Open lesson ${linked}</a></div>
 <h2>Step ${n} · ${esc(stage.title)}</h2>${para(stage.description)}
 ${n===3?'<a href="#briefs">Explore cultural briefs</a>':''}${questions(stage.questions)}
 <p class="muted" id="worksheet-status" role="status">${saveOK?'Responses saved in this browser only.':'Browser storage unavailable. Responses stay in this session.'}</p>
 <div class="row foot">${n>1?`<a href="#analysis-${n-1}">Previous step</a>`:'<span></span>'}${n<6?`<a class="primary" href="#analysis-${n+1}">Next step</a>`:`<a href="#lesson-${last}" class="primary">${esc(lessonsShown()[last-1].title)}</a>`}</div>
 <p class="muted">${esc(inst.authorityNote)}</p></section></div></div>`);
 $<HTMLSelectElement>('#mode').value=state.mode;
 $('#mode').onchange=e=>{state.mode=(e.target as HTMLSelectElement).value;persist();analysis(n);$('#mode').focus()};
 $('.worksheet').oninput=e=>{if((e.target as HTMLTextAreaElement).matches('[data-question]')){state.answers[(e.target as HTMLTextAreaElement).dataset.question!]=(e.target as HTMLTextAreaElement).value;persist();$('#worksheet-status').textContent=saveOK?'Response saved in this browser.':'Storage unavailable. Response kept for this session.'}}
}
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
 $('#tiles').innerHTML=list.length?list.map((b,i)=>`<a class="tile" href="${briefURL(b)}"><div class="thumb"><img src="${pic(b,'-sm')}" srcset="${pic(b,'-sm')} 768w, ${pic(b,'-md')} 1440w, ${pic(b)} 3840w" sizes="(max-width:570px) 90vw, (max-width:960px) 44vw, (max-width:1500px) 29vw, 460px" alt="" width="768" height="432" loading="${i<6?'eager':'lazy'}"></div><div class="tiletext"><h2>${esc(b.title)}</h2>${state.brief[b.slug]?.done?`<span class="finished">Completed</span>`:''}</div></a>`).join(''):'<div class="empty"><h2>No matching briefs</h2><button id="clear">Show all briefs</button></div>';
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

/** Where "Skip to content" goes: the main area, or on One DSD's Rise lessons the lesson itself, past the list of lessons. */
const skipTarget=(): HTMLElement=>document.getElementById('rz-lesson')??$('#main');
document.querySelector<HTMLElement>('.skip')!.onclick=e=>{e.preventDefault();const to=skipTarget();to.focus();to.scrollIntoView()};
$('#view').addEventListener('click',e=>{
 const btn=(e.target as Element).closest('button');if(!btn)return;
 if(btn.matches('[data-feedback]')){
 const q=btn.closest('.quiz')!,f=$('.feedback',q);
 for(const el of $$('.option',q))el.setAttribute('aria-pressed',el===btn);
 f.hidden=false;f.classList.toggle('good',btn.dataset.good==='1');
 f.innerHTML=`<strong>${btn.dataset.good==='1'?'Why this works':'Consider another choice'}</strong>${para(btn.dataset.feedback!)}`;
 }else if(btn.matches('[data-tab]')){
 const group=btn.closest('.switch')!;
 for(const el of $$('[data-tab]',group))el.setAttribute('aria-pressed',btn===el);
 for(const el of $$('[data-panel]',group))el.hidden=el.dataset.panel!==btn.dataset.tab;
 }else if(btn.matches('.flashcard')){
 const value=btn.getAttribute('aria-pressed')==='true';btn.setAttribute('aria-pressed',!value);
 const [front,back]=$$('span',btn);front.hidden=!value;back.hidden=value;$('small',btn).textContent=value?'Turn card':'Show front'
 }else if(btn.matches('.keepgoing')){let next=btn.closest('section')!.nextElementSibling as HTMLElement | null;next?.focus();next?.scrollIntoView({block:'start'})}
});
$('#view').addEventListener('change',e=>{
 const t=e.target as HTMLSelectElement;if(t.matches('.sort')){
 t.nextElementSibling!.textContent=t.value===t.dataset.answer?'Correct':t.value?'Try again':'';
 const parent=t.closest('.learning-block')!;$('.sort-done',parent).hidden=!$$<HTMLSelectElement>('.sort',parent).every(x=>x.value===x.dataset.answer)
 }});
let previous='';
function route(){
 if(location.hash==='#main'){history.replaceState(null,'',previous||'#overview');skipTarget().focus();return}
 stopAudio();activeLesson=0;
 if($<HTMLDialogElement>('#photo').open)$<HTMLDialogElement>('#photo').close();
 const hash=location.hash,match=hash.match(/^#(lesson|analysis)-(\d+)$/);
 const b=B.find(x=>briefURL(x)===hash);
 const category=b||hash==='#briefs'?'briefs':match?.[1]==='analysis'?'tool':'course';
 for(const el of $$('.top nav a')){if(el.id===category+'-tab')el.setAttribute('aria-current','page');else el.removeAttribute('aria-current')}
 if(b)brief(b);
 else if(hash==='#briefs')directory();
 else if(match?.[1]==='analysis')analysis(Math.min(6,Math.max(1,+match[2])));
 else if(match?.[1]==='lesson'){const n=Math.min(lessonsShown().length,Math.max(1,+match[2]));if(window.RISE_COURSE)riseLesson(n);else lesson(n)}
 else if(window.RISE_COURSE)riseCover();
 else overview();
 // The focus goes where "Skip to content" goes: on One DSD's lessons the lesson's own header, so the next Tab reaches
 // the lesson's first control, not the list of lessons; everywhere else the main area.
 skipTarget().focus({preventScroll:true});
 const returning=hash==='#briefs'&&previous.startsWith('#brief/');
 window.scrollTo({top:returning?listScroll:0,behavior:'instant'});
 if(returning&&listScroll)$$<HTMLAnchorElement>('.tile').find(x=>x.hash===previous)?.focus({preventScroll:true});
 previous=hash
}
if(window.RISE_COURSE)riseWire($('#view'));
if('scrollRestoration' in history)history.scrollRestoration='manual';
window.addEventListener('hashchange',route);window.addEventListener('pagehide',stopAudio);
route();
// Opened afresh on a lesson (a reload or a saved address), the page has put the focus on the lesson's header, for
// screen readers and the next Tab, but shows no mark round it until the focus moves (rise.css): browsers mark any focus
// a script moves before the first click or key. Moved there from the keyboard later, by a link or the skip link, it is marked.
// One DSD only: rise.css is the only reader of the class, and One DHS's page stays exactly as it was.
if(window.RISE_COURSE){const to=skipTarget();to.classList.add('rz-landed');to.addEventListener('blur',()=>to.classList.remove('rz-landed'),{once:true})}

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
