'use strict';
const C=window.COURSE,L=C.lessons,B=window.BRIEFS||[],P=window.COURSE_COPY,$=<E extends Element = HTMLElement>(s: string,r: ParentNode=document)=>r.querySelector(s) as E,$$=<E extends Element = HTMLElement>(s: string,r: ParentNode=document)=>Array.from(r.querySelectorAll<E>(s));
const site=P?.site||"",key="dhs-toolkit-player-v1";
const fresh=(): PlayerState=>({lesson:1,clip:{},positions:{},completed:{},answers:{},mode:'full',brief:{},speed:1});
let state=fresh(),saveOK=true,activeLesson=0,audio: HTMLAudioElement | null=null,listScroll=0,seen: IntersectionObserver | null=null;
/** Lessons the person marked as not finished during this visit. Reaching their end again does not finish them. */
const unmarked=new Set<string>();
try{Object.assign(state,P?P.load():JSON.parse(localStorage.getItem(key)||'{}') as Partial<PlayerState>)}catch{saveOK=false}
function persist(){try{if(P)P.save(state);else localStorage.setItem(key,JSON.stringify(state))}catch{saveOK=false}}
/** Where the page finds one of the course's files: at the site's address, or beside the page in a downloaded copy. */
const at=(file: string)=>P?P.file(file):file;
/** The name shown on the cover and beside the lessons. */
const courseName=C.shortTitle||C.title;
const esc=(v: unknown)=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x as '&'|'<'|'>'|'"'|"'"]));
const fmt=(t: number)=>Number.isFinite(t)?Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'):'0:00';
const lessonURL=(n: number)=>'#lesson-'+n,analysisURL=(n: number)=>'#analysis-'+n;
const lengthOf=(t: number)=>{const m=Math.floor(t/60),s=t%60;return [m?m+(m===1?' minute':' minutes'):'',s?s+(s===1?' second':' seconds'):''].filter(Boolean).join(' ')};
const checked=()=>L.filter(l=>state.completed[l.id]).length;
const resume=()=>`<a class="primary" href="#lesson-${state.lesson}">${state.started||Object.keys(state.clip).length?'Resume course':'Start course'}</a>`;
/** How the cover is laid out: the photograph beside the title, across the top above it, or no photograph. */
const coverLayout=C.cover&&C.coverLayout!=='none'?C.coverLayout==='above'?'above':'beside':'none';
/** The cover: one picture file, or a photograph kept in several sizes, from which the browser picks the one that suits the screen. */
const hero=()=>{
 const c=C.cover;if(!c||coverLayout==='none')return '';
 const size=`alt="${esc(c.alt)}" width="${c.width}" height="${c.height}" fetchpriority="high"`;
 if('src' in c)return `<img class="hero" src="${esc(at(c.src))}" ${size}${c.focus?` style="object-position:${c.focus}"`:''}>`;
 const base=esc(at(c.base));
 return `<img class="hero" src="${base}-1600.webp" srcset="${[960,1600,2560].map(w=>`${base}-${w}.webp ${w}w`).join(', ')}" sizes="${coverLayout==='above'?'100vw':'(max-width: 960px) 100vw, 60vw'}" ${size}${c.focus?` style="object-position:${c.focus}"`:''}>`;
};
/** A block's background, when the page gives the player a look beside the course (lib/courses/builder/look.ts). */
const tone=(l: Lesson,i: number)=>{const t=window.COURSE_LOOK?.backgrounds[l.id]?.[i];return t==='blue'||t==='navy'?' bg-'+t:''};
/** Pages of the application that are also part of this page, so a link to one stays here. */
const routes: Record<string, string>={[P?P.home:'/learn/equity-toolkit']:'#overview',...(C.full?{'/equity-review/toolkit':'#analysis-1'}:{}),...(B.length?{'/minnesota-communities':'#briefs'}:{})};
const external=(label: string,href: string)=>routes[href]?`<a href="${routes[href]}">${esc(label)}</a>`:`<a href="${esc(href.startsWith('/')?site+href:href)}" target="_blank" rel="noopener noreferrer">${esc(label)}${href.startsWith("/")?" (optional · One DSD)":""}</a>`;
function setView(title: string,content: string){document.title=title+' | '+C.title;$('#view').innerHTML=content}
function progress(){
 const count=checked(),pct=Math.round(count*100/L.length);
 return `<div class="progressline"><span>${count} of ${L.length} lessons complete</span><strong>${pct}%</strong></div><progress aria-label="Course progress" value="${count}" max="${L.length}"></progress>`;
}
function lessonList(){
 return C.sections.map((s,j)=>`<section class="group"><h3>${esc(s)}</h3>${L.map((l,i)=>l.section!==s?'':`<a class="lessonlink ${state.completed[l.id]?'done':''}" href="#lesson-${i+1}" ${i+1===activeLesson?'aria-current="page"':''}><span class="circle" aria-label="${state.completed[l.id]?'Done':'Lesson '+(i+1)}">${state.completed[l.id]?'Done':i+1}</span><span>${esc(l.title)}</span><small>${l.minutes} min</small></a>`).join('')}</section>`).join('')
}
function overview(){
 setView(courseName,`<div class="wrap coursehome">
 <section class="cover cover-${coverLayout}">${coverLayout==='above'?hero():''}<div class="cover-copy"><div class="eyebrow">DHS learning</div><h1>${esc(courseName)}</h1><p class="lead">${esc(C.summary)}</p><div class="row">${resume()}<button class="flat" id="show-lessons">View lessons</button></div></div>${coverLayout==='beside'?hero():''}</section>
 <div class="homecols"><section id="outline" tabindex="-1"><h2>Course outline</h2>${progress()}${lessonList()}</section>
 <aside><h2>About the course</h2>${C.description.map(s=>`<p>${esc(s)}</p>`).join('')}
 <details><summary>Learning objectives</summary><ul>${C.outcomes.map(s=>`<li>${esc(s)}</li>`).join('')}</ul></details>
 ${C.sources.length?`<details><summary>Sources and further reading</summary>${C.sources.map(s=>`<p>${external(s.title,s.href)}<br>${esc(s.note)}</p>`).join('')}</details>`:''}
 ${B.length||C.full?`<div class="resources"><h3>Course resources</h3>${B.length?`<a href="#briefs">Explore ${B.length} cultural briefs</a>`:''}${C.full?'<a href="#analysis-1">Open the six-step analysis tool</a>':''}</div>`:''}
 ${saveOK||P?.recorded?'':'<p class="muted">Progress is available for this session only.</p>'}${P?.recorded?'':'<button id="reset" class="flat">Reset progress</button>'}</aside></div></div>`);
 $('#show-lessons').onclick=()=>{$('#outline').focus();$('#outline').scrollIntoView()};
 if($('#reset'))$('#reset').onclick=()=>{if(confirm(P?'Clear your progress in this course from this browser?':'Clear your lesson progress, recording positions, guide notes and analysis responses from this browser?')){state=fresh();unmarked.clear();persist();overview()}}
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
 <audio preload="none" src="${esc(at(r.src))}"></audio>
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
 case 'text':return title+intro+b.paragraphs.map(para).join('');
 case 'image':return band(b.photo);
 case 'statement':return `<p class="statement">${esc(b.text)}</p>`;
 case 'note':return `<div class="note"><strong>${esc(b.lead)}</strong>${para(b.text)}</div>`;
 case 'numbered':return title+'<ol>'+b.items.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ol>';
 case 'accordion':return title+intro+b.items.map(x=>`<details><summary>${esc(x.title)}</summary>${para(x.body)}</details>`).join('');
 case 'tabs':case 'process':{const list=b.kind==='tabs'?b.items:b.steps;return title+intro+`<div class="switch"><div class="tabs">${list.map((x,j)=>`<button data-tab="${j}" aria-pressed="${!j}">${esc(x.label||'Step '+(j+1))}</button>`).join('')}</div>${list.map((x,j)=>`<section data-panel="${j}" ${j?'hidden':''}>${x.title?'<h3>'+esc(x.title)+'</h3>':''}${para(x.body)}</section>`).join('')}</div>`}
 case 'flashcards':return title+intro+`<div class="flash">${b.cards.map(x=>`<button aria-pressed="false" class="flashcard"><span>${esc(x.front)}</span><span hidden>${esc(x.back)}</span><small>Turn card</small></button>`).join('')}</div>`;
 case 'twoColumn':return `<div class="duo">${b.columns.map(x=>`<div><h2>${esc(x.heading)}</h2>${para(x.text)}</div>`).join('')}</div>`;
 case 'scenario':return `<div class="eyebrow">Team example</div>${title}${para(b.setup)}${b.lines.map(x=>`<div class="dialogue"><span class="face"><img src="${at(`/equity-toolkit-player/images/C${x.cast}.webp`)}" alt="" width="600" height="1066" loading="lazy"></span><div><strong>${esc(x.role)}</strong>${para(x.text)}</div></div>`).join('')}${optionPanel(b.question,b.options,o=>o.feedback,o=>o.best)}`;
 case 'check':{const checks=l.blocks.filter(x=>x.kind==='check');return `<div class="eyebrow">${checks.length>1?`Question ${checks.indexOf(b)+1} of ${checks.length}`:'Check your understanding'}</div>`+optionPanel(b.question,b.options,o=>o.correct?b.right:b.wrong,o=>o.correct,'h2')}
 case 'sorting':return title+intro+b.items.map(x=>`<label class="sort-row"><span>${esc(x.text)}</span><select class="sort" data-answer="${x.category}"><option value="">Choose a category</option>${b.categories.map((c,j)=>`<option value="${j}">${esc(c)}</option>`).join('')}</select><small aria-live="polite"></small></label>`).join('')+`<div class="sort-done" role="status" hidden>${esc(b.done)}</div>`;
 case 'quote':return `<figure class="quote"><blockquote>${esc(b.text)}</blockquote><figcaption>${esc(b.who)}</figcaption></figure>`;
 case 'continue':return '<button class="primary keepgoing">Continue</button>';
 case 'recording':return title+player(b.recording,l.id+':'+i);
 case 'downloads':return title+intro+`<ul class="downloads">${b.items.map(x=>`<li><a href="${esc(at(x.href))}" download>Download the ${esc(x.type)} version</a><span>${esc(x.title)}, ${x.pages} ${x.pages===1?'page':'pages'}</span></li>`).join('')}</ul>`;
 case 'credit':return `<p class="muted">${b.parts.map(x=>x.href?`<a href="${esc(x.href.startsWith('/')?site+x.href:x.href)}" target="_blank" rel="noopener noreferrer">${esc(x.text)}</a>`:esc(x.text)).join('')}</p>`;
 case 'useAtWork':return `<div class="tool-banner"><div class="eyebrow">Apply it at work</div><h2>${esc(b.step)}</h2>${para(b.text)}<div class="row">${C.full?`<a class="primary" href="#analysis-${b.toolStep}">Open analysis tool</a>`:external(b.tool,b.href)}${(b.also||[]).map(x=>B.length&&x.href==='/minnesota-communities'?'<a href="#briefs">Cultural briefs</a>':routes[x.href]==='#overview'?'<a href="#overview">Course overview</a>':external(x.label,x.href)).join('')}</div></div>`;
 default:return b satisfies never
 }}
/** A photograph across the full width of the page. The browser picks the size that suits the screen; a picture kept in one size is drawn as it is. */
function band(p: Photo | Picture){
 if('src' in p)return `<figure class="band"><img src="${esc(at(p.src))}" alt="${esc(p.alt)}" width="${p.width}" height="${p.height}" loading="lazy" decoding="async"${p.focus?` style="object-position:${p.focus}"`:''}></figure>`;
 const set=(type: string,widths: number[])=>widths.map(w=>`${at(p.base)}-${w}.${type} ${w}w`).join(', '),sizes='(max-width: 960px) 100vw, 80vw';
 return `<figure class="band"><picture><source type="image/avif" srcset="${set('avif',[960,1600,2560,3840])}" sizes="${sizes}"><img src="${at(p.base)}-1600.webp" srcset="${set('webp',[960,1600,2560])}" sizes="${sizes}" alt="${esc(p.alt)}" width="${p.width}" height="${p.height}" loading="lazy" decoding="async"${p.focus?` style="object-position:${p.focus}"`:''}></picture></figure>`
}

function lesson(n: number){
 activeLesson=n;state.started=true;state.lesson=n;persist();
 const l=L[n-1],isDone=()=>Boolean(state.completed[l.id]);
 const blocks=l.blocks.map((b,i)=>`<section class="learning-block kind-${b.kind}${tone(l,i)}" tabindex="-1">${renderBlock(b,i,n)}</section>`).join('');
 setView(l.title,`<div class="shell">
 <aside class="sidebar" id="sidebar"><a class="sidehead" href="#overview"><div class="sidelabel">${esc(courseName)}<div id="prog">${progress()}</div></div></a><nav id="lesson-nav" aria-label="Lesson navigator">${lessonList()}</nav></aside>
 <div class="lesson-main"><div class="toolbar"><button id="menu" aria-controls="sidebar" aria-expanded="true">Lessons</button><a href="#overview">Course overview</a></div>
 <div class="lesson-head"><span class="eyebrow">Lesson ${n} of ${L.length} &nbsp; · &nbsp; ${l.minutes} min</span><h1>${esc(l.title)}</h1><button id="mark-done" class="flat"></button></div>
 ${l.introduction?player(l.introduction,l.id+':introduction'):''}
 ${l.narration?`<details class="more-audio"><summary>Listen to the lesson’s main points, ${lengthOf(l.narration.seconds)}</summary>${player(l.narration,l.id+':narration','The lesson’s main points, read aloud')}</details>`:''}
 <div class="reading">${blocks}<div class="row foot"><a href="${n>1?lessonURL(n-1):'#overview'}">${n>1?'Previous lesson':'Course overview'}</a><button class="primary" id="complete-next"></button></div></div></div></div>`);
 function labels(){
 $('#mark-done').innerHTML=isDone()?'Completed · Undo':'Mark lesson complete';
 $('#complete-next').textContent=n<L.length?'Next lesson':'Back to the course overview';
 }
 /** A lesson is finished once it is viewed: nothing is a gate, and a learning system is told when every lesson is finished. */
 function finish(){state.completed[l.id]=true;persist();$('#prog').innerHTML=progress();$('#lesson-nav').innerHTML=lessonList();labels()}
 labels();wirePlayers();
 const shell=$('.shell'),side=$('.sidebar'),menu=$('#menu');
 function open(open: boolean){shell.classList.toggle('closed',!open);menu.setAttribute('aria-expanded',open);if(open){const a=$('[aria-current]',side),scroller=matchMedia('(max-width: 960px)').matches?side:$('#lesson-nav');if(a)scroller.scrollTop=Math.max(0,scroller.scrollTop+a.getBoundingClientRect().top-scroller.getBoundingClientRect().top-scroller.clientHeight/2)}}
 open(!matchMedia('(max-width: 960px)').matches);
 menu.onclick=()=>open(shell.classList.contains('closed'));
 $('#mark-done').onclick=()=>{state.completed[l.id]=!isDone();if(isDone())unmarked.delete(l.id);else unmarked.add(l.id);persist();$('#prog').innerHTML=progress();$('#lesson-nav').innerHTML=lessonList();labels()};
 $('#complete-next').onclick=()=>{state.completed[l.id]=true;persist();location.hash=n<L.length?lessonURL(n+1):'#overview'};
 // Reaching the foot of the lesson finishes it, also when the whole lesson fits on the screen.
 if(typeof IntersectionObserver==='function'){seen=new IntersectionObserver(found=>{if(found.some(x=>x.isIntersecting)&&!isDone()&&!unmarked.has(l.id))finish()});seen.observe($('.reading > .foot'))}
}
function analysis(n: number){
 const inst=(state.mode==='scan'?C.scan:C.full)!,stage=inst.stages[n-1],linked=C.mapping![n-1],l=L[linked-1];
 const questions=(qs: Question[])=>qs.map(q=>`<label class="question">${esc(q.prompt)}${q.help?`<small>${esc(q.help)}</small>`:''}<textarea rows="3" data-question="${esc(q.id)}" placeholder="Enter your practice response">${esc(state.answers[q.id]||'')}</textarea></label>`).join('');
 setView('Six-step equity analysis',`<div class="wrap analysis">
 <div class="mast"><div><div class="eyebrow">Practice worksheet</div><h1>Six-step equity analysis</h1></div>
 <label>Worksheet type<select id="mode"><option value="full">Full analysis</option><option value="scan">Adapted scan</option></select></label></div>
 <p>Use a practice example and leave out identifying information. Your responses stay in this browser.</p>
 <div class="worksheet"><nav class="stepnav" aria-label="Analysis steps">${inst.stages.map((s,i)=>`<a ${n===i+1?'aria-current="step"':''} href="#analysis-${i+1}"><span class="eyebrow">Step ${i+1}</span>${esc(s.title)}</a>`).join('')}<a href="#lesson-${state.lesson}">Return to lesson ${state.lesson}</a></nav>
 <section><details id="preparation" ${state.lesson===3&&n===1?'open':''}><summary>Preparation</summary>${para(inst.preparationIntro)}${questions(inst.preparation)}</details>
 <div class="linked"><div><div class="eyebrow">Related lesson</div><strong>${esc(l.title)}</strong></div><a class="primary" href="#lesson-${linked}">Open lesson ${linked}</a></div>
 <h2>Step ${n} · ${esc(stage.title)}</h2>${para(stage.description)}
 ${n===3?(B.length?'<a href="#briefs">Explore cultural briefs</a>':external('Explore cultural briefs','/minnesota-communities')):''}${questions(stage.questions)}
 <p class="muted" id="worksheet-status" role="status">${saveOK?'Responses saved in this browser only.':'Browser storage unavailable. Responses stay in this session.'}</p>
 <div class="row foot">${n>1?`<a href="#analysis-${n-1}">Previous step</a>`:'<span></span>'}${n<6?`<a class="primary" href="#analysis-${n+1}">Next step</a>`:`<a href="#lesson-${L.length}" class="primary">${esc(L[L.length-1].title)}</a>`}</div>
 <p class="muted">${esc(inst.authorityNote)}</p></section></div></div>`);
 $<HTMLSelectElement>('#mode').value=state.mode;
 $('#mode').onchange=e=>{state.mode=(e.target as HTMLSelectElement).value;persist();analysis(n);$('#mode').focus()};
 $('.worksheet').oninput=e=>{if((e.target as HTMLTextAreaElement).matches('[data-question]')){state.answers[(e.target as HTMLTextAreaElement).dataset.question!]=(e.target as HTMLTextAreaElement).value;persist();$('#worksheet-status').textContent=saveOK?'Response saved in this browser.':'Storage unavailable. Response kept for this session.'}}
}
document.querySelector<HTMLElement>('.skip')!.onclick=e=>{e.preventDefault();$('#main').focus();$('#main').scrollIntoView()};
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
 if(location.hash==='#main'){history.replaceState(null,'',previous||'#overview');$('#main').focus();return}
 stopAudio();activeLesson=0;seen?.disconnect();seen=null;
 const photo=$<HTMLDialogElement>('#photo');if(photo?.open)photo.close();
 const hash=location.hash,match=hash.match(/^#(lesson|analysis)-(\d+)$/);
 const b=B.find(x=>briefURL(x)===hash);
 const category=b||(B.length&&hash==='#briefs')?'briefs':match?.[1]==='analysis'?'tool':'course';
 for(const el of $$('.top nav a')){if(el.id===category+'-tab')el.setAttribute('aria-current','page');else el.removeAttribute('aria-current')}
 if(b)brief(b);
 else if(B.length&&hash==='#briefs')directory();
 else if(C.full&&match?.[1]==='analysis')analysis(Math.min(6,Math.max(1,+match[2])));
 else if(match?.[1]==='lesson')lesson(Math.min(L.length,Math.max(1,+match[2])));
 else overview();
 $('#main').focus({preventScroll:true});
 const returning=hash==='#briefs'&&previous.startsWith('#brief/');
 window.scrollTo({top:returning?listScroll:0,behavior:'instant'});
 if(returning&&listScroll)$$<HTMLAnchorElement>('.tile').find(x=>x.hash===previous)?.focus({preventScroll:true});
 previous=hash
}
if('scrollRestoration' in history)history.scrollRestoration='manual';
window.addEventListener('hashchange',route);window.addEventListener('pagehide',stopAudio);
route();
