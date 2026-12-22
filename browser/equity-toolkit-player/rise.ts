'use strict';
/**
 * One DSD only: the course drawn the way Articulate Rise 360 draws it. The cover, the lesson pages and every block
 * follow the finished Rise course "DHS Equity Analysis Toolkit" (its text, block for block, is in
 * data/courses/equity-analysis-toolkit-rise.json). The page loads this file after course-data-rise.js and before
 * app.js (app/learn/equity-toolkit/route.ts); app.js keeps everything else (the analysis tool, the cultural briefs, the
 * recordings' controls and the saved state) and calls riseCover and riseLesson for the course's own pages.
 *
 * Nothing is locked. Every question, sorting activity and flip card is practice: nothing is scored, nothing has to be
 * finished, and the rest of a lesson never waits for a click. Rise's icons are words here (owner rule, no icons).
 */
const riseCourse=()=>window.RISE_COURSE!;
const riseDone=(l: RiseLesson)=>Boolean(state.completed[l.id]);
const risePercent=()=>{const ls=riseCourse().lessons;return Math.round(ls.filter(riseDone).length*100/ls.length)};

/** Plain text with **bold** and [links](address). Everything else is shown as typed. */
function riseInline(t: string){
 return esc(t).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>').replace(/\[([^\][]+)\]\((https:\/\/[^)\s]+)\)/g,'<a href="$2" target="_blank" rel="noopener noreferrer">$1<span class="rz-hidden"> (opens in a new tab)</span></a>');
}
function riseBody(body: RiseBody){
 return body.map(part=>typeof part==='string'?`<p>${riseInline(part)}</p>`:`<ul>${part.list.map(item=>typeof item==='string'?`<li>${riseInline(item)}</li>`:`<li>${riseInline(item.text)}<ul>${item.list.map(x=>`<li>${riseInline(x)}</li>`).join('')}</ul></li>`).join('')}</ul>`).join('');
}

/** The background Rise gives each kind of block: navy for key messages and flip cards, light blue for activities. */
const RISE_BACKGROUND: Partial<Record<RiseBlock['kind'],string>>={audio:'listen',impact:'band',flashcards:'band',process:'soft',sorting:'soft',tabs:'soft',check:'soft'};

function riseBlock(b: RiseBlock,id: string,l: RiseLesson){
 switch(b.kind){
 // Rise shows only its caption under the recording, so a captioned recording's own title and length are left to
 // screen readers (they name its controls) rather than shown twice, with a second length beside "about 42 seconds".
 case 'audio':{
 const controls=player(b.recording,l.id+':'+id,b.recording.title);
 return b.caption?`<div class="rz-captioned">${controls}<p class="rz-caption">${riseInline(b.caption)}</p></div>`:controls}
 case 'heading':return `<h2>${riseInline(b.heading)}</h2>${riseBody(b.body)}`;
 case 'paragraph':return riseBody(b.body);
 case 'image':return band(b.photo);
 case 'numbered':return `<ol class="rz-numbered">${b.items.map(t=>`<li>${riseInline(t)}</li>`).join('')}</ol>`;
 case 'impact':return `<div class="rz-impact">${riseBody(b.body)}</div>`;
 case 'accordion':return `<div class="rz-accordion">${b.items.map(x=>`<details><summary>${riseInline(x.title)}</summary><div class="rz-panel">${riseBody(x.body)}</div></details>`).join('')}</div>`;
 case 'tabs':return `<div class="rz-tabs"><div role="tablist">${b.items.map((x,k)=>`<button role="tab" id="${id}-tab-${k}" aria-controls="${id}-panel-${k}" aria-selected="${!k}" tabindex="${k?-1:0}">${riseInline(x.title)}</button>`).join('')}</div>${b.items.map((x,k)=>`<div role="tabpanel" id="${id}-panel-${k}" aria-labelledby="${id}-tab-${k}" tabindex="0" ${k?'hidden':''}>${riseBody(x.body)}</div>`).join('')}</div>`;
 // A flip card: the front, a "Turn card" button whose name never changes (it says whether the back is showing), and
 // the back it shows in place of the front. The button covers the card, so the whole card turns it, as in Rise.
 case 'flashcards':return `<ul class="rz-cards">${b.cards.map((x,k)=>`<li><div class="rz-card"><p class="rz-front" id="${id}-front-${k}">${riseInline(x.front)}</p><button class="rz-turn" aria-expanded="false" aria-controls="${id}-back-${k}" aria-describedby="${id}-front-${k}">Turn card</button><p class="rz-back" id="${id}-back-${k}" hidden>${riseInline(x.back)}</p></div></li>`).join('')}</ul>`;
 case 'process':{
 const cards=[b.intro,...b.steps,b.summary],last=cards.length-1;
 const name=(k: number)=>k===0?'Intro':k===last?'Summary':String(k);
 const label=(k: number)=>k===0?'Introduction':k===last?'Summary':`Step ${k} of ${b.steps.length}: ${cards[k].title.replace(/\*\*/g,'')}`;
 return `<div class="rz-process" data-at="0"><div class="rz-stage"><button class="rz-prev" disabled>Previous</button>
 <div class="rz-slides">${cards.map((x,k)=>`<div class="rz-slide" role="group" data-slide="${k}" tabindex="-1" aria-label="${esc(label(k))}" ${k?'hidden':''}>${k&&k<last?`<p class="rz-step">Step ${k}</p>`:''}<h3>${riseInline(x.title)}</h3>${riseBody(x.body)}${k===0?'<button class="rz-begin" data-go="1">Start</button>':''}</div>`).join('')}</div>
 <button class="rz-next">Next</button></div>
 <div class="rz-dots" role="group" aria-label="Go to a card">${cards.map((x,k)=>`<button data-go="${k}" aria-label="${esc(label(k))}" ${k?'':'aria-current="step"'}>${name(k)}</button>`).join('')}</div></div>`}
 case 'check':return `<form class="rz-check" data-right="${esc(b.right||'')}" data-wrong="${esc(b.wrong||'')}"><fieldset><legend>${riseInline(b.question)}</legend>${b.options.map((o,k)=>`<label class="rz-option"><input type="radio" name="${id}" value="${k}" data-good="${o.correct?1:0}" data-feedback="${esc(o.feedback||'')}"><span>${riseInline(o.text)}</span></label>`).join('')}</fieldset>
 <p class="rz-choose" role="status"></p><button class="rz-submit">Submit</button><div class="rz-result" tabindex="-1" hidden></div></form>`;
 case 'sorting':return `<div class="rz-sort" data-cards="${esc(JSON.stringify(b.cards))}">
 <div class="rz-deck"><p class="rz-count"></p><p class="rz-card-text" tabindex="-1"></p><p class="rz-how">Choose the pile this card belongs in.</p><p class="rz-said" role="status"></p></div>
 <div class="rz-piles" role="group" aria-label="Piles: choose the one this card belongs in">${b.piles.map((p,k)=>`<div class="rz-pile"><button data-pile="${k}">${riseInline(p)}</button><ul aria-label="${esc(p)}"></ul></div>`).join('')}</div>
 <div class="rz-sorted" hidden><p tabindex="-1">Every card is sorted.</p><button class="rz-again">Start again</button></div></div>`;
 case 'continue':return '';
 case 'attachment':return `<a class="rz-file" href="${esc(b.href)}" download><span class="rz-file-name">${esc(b.name)}</span><span class="rz-file-about">${b.type==='Word'?'Word document':'PDF'}, ${b.pages} ${b.pages===1?'page':'pages'}</span><span class="rz-file-get">Download</span></a>`;
 default:return b satisfies never;
 }
}

function riseOutline(current: number){
 return `<ol class="rz-list">${riseCourse().lessons.map((l,i)=>`<li><a href="#lesson-${i+1}" ${i+1===current?'aria-current="page"':''}><span>${esc(l.title)}</span>${riseDone(l)?'<span class="rz-done">Done</span>':''}</a></li>`).join('')}</ol>`;
}
function riseProgress(){
 const pct=risePercent();
 return `<p class="rz-pct">${pct}% complete</p><progress aria-label="Course progress" value="${pct}" max="100"></progress>`;
}
function risePicture(p: Photo,widths: number[],sizes: string,more: string){
 const set=(type: string)=>widths.map(w=>`${p.base}-${w}.${type} ${w}w`).join(', ');
 return `<picture><source type="image/avif" srcset="${set('avif')}" sizes="${sizes}"><img src="${p.base}-${widths[1]}.webp" srcset="${set('webp')}" sizes="${sizes}" alt="${esc(p.alt)}" width="${p.width}" height="${p.height}" ${more}></picture>`;
}

/** The cover: title and the way in on navy beside the photograph, then the description and every lesson. */
function riseCover(){
 const course=riseCourse(),started=state.started||Object.keys(state.positions).length>0;
 setView('Course overview',`<div class="rz-cover">
 <section class="rz-hero" aria-labelledby="rz-title"><div class="rz-hero-copy"><h1 id="rz-title">${esc(course.title)}</h1><a class="rz-start" href="#lesson-${started?state.lesson:1}">${started?'Resume course':'Start course'}</a></div>
 <div class="rz-hero-photo">${risePicture(course.cover,[960,1600,2100],'(max-width: 767px) 100vw, 50vw','fetchpriority="high"')}</div></section>
 <div class="rz-cover-body"><img class="rz-logo" src="/equity-toolkit-player/logo-3x.webp" alt="Minnesota Department of Human Services" width="340" height="72">
 <p class="rz-description">${esc(course.description)}</p>
 <nav aria-label="Lessons">${riseOutline(0)}</nav>
 <section class="rz-more" aria-labelledby="rz-more"><h2 id="rz-more">Use the Toolkit on your own work</h2>
 <p>The analysis tool takes your own work through preparation and the six steps, and each lesson links to the step it teaches. The cultural briefs help you prepare to engage the people a change affects.</p>
 <p class="rz-links"><a href="#analysis-1">Open the analysis tool</a><a href="#briefs">Explore 42 cultural briefs</a></p>
 <details><summary>Sources and further reading</summary>${C.sources.map(s=>`<p>${external(s.title,s.href)}<br>${esc(s.note)}</p>`).join('')}</details>
 <p class="rz-progress-line">${risePercent()}% of the course complete. <button class="rz-reset">Clear my progress</button></p></section></div></div>`);
 $('.rz-reset').onclick=()=>{if(confirm('Clear your lesson progress, recording positions, guide notes and analysis responses from this browser?')){state=fresh();persist();riseCover()}};
}

/** A lesson: the course's lessons at the side, the navy title, every block in order, the way to the tool, then the next lesson. */
function riseLesson(n: number){
 const course=riseCourse(),lessons=course.lessons,l=lessons[n-1];
 activeLesson=n;state.started=true;state.lesson=n;persist();
 const blocks=l.blocks.map((b,i)=>b.kind==='continue'?'':`<section class="rz-block rz-k-${b.kind}${RISE_BACKGROUND[b.kind]?' rz-on-'+RISE_BACKGROUND[b.kind]:''}"><div class="rz-inner">${riseBlock(b,`rz-${n}-${i+1}`,l)}</div></section>`).join('');
 const whole=l.atWork.toolStep===1&&(n<4||n===lessons.length),go=whole?'Open the analysis tool':`Open step ${l.atWork.toolStep} in the analysis tool`;
 const also=(l.atWork.also||[]).map(x=>x.href==='/minnesota-communities'?'<a href="#briefs">Cultural briefs</a>':external(x.label,x.href)).join('');
 const next=n<lessons.length?`<a class="rz-next-lesson" href="#lesson-${n+1}"><span>Next lesson</span>${esc(lessons[n].title)}</a>`:'<a class="rz-next-lesson" href="#overview"><span>This is the last lesson</span>Back to the course overview</a>';
 setView(l.title,`<div class="rz-shell" id="rz-shell">
 <aside class="rz-side" id="rz-side" aria-label="Course"><div class="rz-side-head"><a class="rz-side-title" href="#overview">${esc(course.title)}</a><div id="rz-progress">${riseProgress()}</div></div>
 <nav aria-label="Lessons" id="rz-lessons">${riseOutline(n)}</nav></aside>
 <div class="rz-main"><div class="rz-tools"><button id="rz-menu" aria-controls="rz-side" aria-expanded="true">Lessons</button></div>
 <header class="rz-head"><div class="rz-inner"><p class="rz-of">Lesson ${n} of ${lessons.length}</p><h1>${esc(l.title)}</h1></div></header>
 ${blocks}
 <section class="rz-block rz-atwork" aria-labelledby="rz-atwork"><div class="rz-inner"><p class="rz-eyebrow">Use it on your own work</p><h2 id="rz-atwork">${esc(l.atWork.title)}</h2><p>${esc(l.atWork.text)}</p>
 <p class="rz-links"><a class="rz-button" href="#analysis-${l.atWork.toolStep}">${go}</a>${also}</p></div></section>
 <nav class="rz-lesson-nav" aria-label="Previous and next lesson">${n>1?`<a class="rz-prev-lesson" href="#lesson-${n-1}"><span>Previous lesson</span>${esc(lessons[n-2].title)}</a>`:''}${next}</nav></div></div>`);
 wirePlayers();
 const shell=$('#rz-shell'),menu=$('#rz-menu');
 const open=(on: boolean)=>{shell.classList.toggle('closed',!on);menu.setAttribute('aria-expanded',on)};
 open(!matchMedia('(max-width: 960px)').matches);
 menu.onclick=()=>open(shell.classList.contains('closed'));
 for(const box of $$('.rz-sort'))riseSortStart(box);
 // As in Rise, a lesson counts as complete once a person reaches its end. Nothing depends on it.
 const end=$('.rz-lesson-nav');
 if('IntersectionObserver' in window&&!riseDone(l)){
 const seen=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)&&activeLesson===n){seen.disconnect();state.completed[l.id]=true;persist();$('#rz-progress').innerHTML=riseProgress();$('#rz-lessons').innerHTML=riseOutline(n)}});
 seen.observe(end);
 }
}

/** Sorting, one card at a time as in Rise: choose the pile it belongs in; a card in the wrong pile comes back. */
function riseSortStart(box: HTMLElement){
 const cards=JSON.parse(box.dataset.cards!) as {text: string,pile: number}[];
 box.dataset.at='0';
 for(const list of $$('.rz-pile ul',box))list.innerHTML='';
 $('.rz-deck',box).hidden=false;$('.rz-sorted',box).hidden=true;$('.rz-said',box).textContent='';
 for(const btn of $$<HTMLButtonElement>('[data-pile]',box))btn.disabled=false;
 riseSortShow(box,cards);
}
function riseSortShow(box: HTMLElement,cards: {text: string,pile: number}[]){
 const at=Number(box.dataset.at);
 $('.rz-count',box).textContent=`Card ${at+1} of ${cards.length}`;
 $('.rz-card-text',box).innerHTML=riseInline(cards[at].text);
}
function riseSortChoose(box: HTMLElement,pile: number){
 const cards=JSON.parse(box.dataset.cards!) as {text: string,pile: number}[],at=Number(box.dataset.at),card=cards[at];
 const name=$$('[data-pile]',box)[pile].textContent;
 if(card.pile!==pile){$('.rz-said',box).textContent=`Not ${name}. Try another pile.`;return}
 $$('.rz-pile ul',box)[pile].insertAdjacentHTML('beforeend',`<li>${riseInline(card.text)}</li>`);
 if(at+1<cards.length){box.dataset.at=String(at+1);$('.rz-said',box).textContent=`Correct: ${name}. Next card.`;riseSortShow(box,cards);return}
 $('.rz-said',box).textContent='';$('.rz-deck',box).hidden=true;
 for(const btn of $$<HTMLButtonElement>('[data-pile]',box))btn.disabled=true;
 const done=$('.rz-sorted',box);done.hidden=false;$('p',done).focus();
}

/** One set of handlers for every block on a lesson page. */
function riseWire(view: HTMLElement){
 view.addEventListener('click',e=>{
 const btn=(e.target as Element).closest<HTMLButtonElement>('button');if(!btn)return;
 if(btn.matches('.rz-turn')){
 const card=btn.closest<HTMLElement>('.rz-card')!,turned=btn.getAttribute('aria-expanded')!=='true';
 btn.setAttribute('aria-expanded',turned);card.classList.toggle('rz-turned',turned);
 $('.rz-front',card).hidden=turned;$('.rz-back',card).hidden=!turned;
 }else if(btn.matches('[role=tab]'))riseTab(btn,false);
 else if(btn.closest('.rz-process')){
 const box=btn.closest<HTMLElement>('.rz-process')!,at=Number(box.dataset.at);
 riseGo(box,btn.matches('.rz-prev')?at-1:btn.matches('.rz-next')?at+1:Number(btn.dataset.go),btn.matches('.rz-begin,.rz-prev,.rz-next'));
 }else if(btn.matches('.rz-submit')){e.preventDefault();riseAnswer(btn.closest('form')!)}
 else if(btn.matches('.rz-try')){
 const form=btn.closest('form')!;
 for(const input of $$<HTMLInputElement>('input',form)){input.checked=false;input.disabled=false}
 $('.rz-result',form).hidden=true;$('.rz-submit',form).hidden=false;$<HTMLInputElement>('input',form).focus();
 }else if(btn.matches('[data-pile]'))riseSortChoose(btn.closest<HTMLElement>('.rz-sort')!,Number(btn.dataset.pile));
 else if(btn.matches('.rz-again')){const box=btn.closest<HTMLElement>('.rz-sort')!;riseSortStart(box);$('.rz-card-text',box).focus()}
 });
 view.addEventListener('submit',e=>{if((e.target as Element).matches('.rz-check')){e.preventDefault();riseAnswer(e.target as HTMLFormElement)}});
 view.addEventListener('keydown',e=>{
 const tab=(e.target as Element).closest<HTMLButtonElement>('[role=tab]');if(!tab)return;
 const tabs=$$<HTMLButtonElement>('[role=tab]',tab.parentElement!),k=tabs.indexOf(tab);
 const to={ArrowRight:k+1,ArrowLeft:k-1,Home:0,End:tabs.length-1}[e.key];
 if(to===undefined)return;e.preventDefault();riseTab(tabs[(to+tabs.length)%tabs.length],true);
 });
}
function riseTab(tab: HTMLButtonElement,focus: boolean){
 for(const other of $$<HTMLButtonElement>('[role=tab]',tab.parentElement!)){
 const on=other===tab;other.setAttribute('aria-selected',on);other.tabIndex=on?0:-1;
 document.getElementById(other.getAttribute('aria-controls')!)!.hidden=!on;
 }
 if(focus)tab.focus();
}
function riseGo(box: HTMLElement,to: number,focus: boolean){
 const slides=$$('.rz-slide',box),k=Math.max(0,Math.min(slides.length-1,to));
 box.dataset.at=String(k);
 slides.forEach((s,j)=>{s.hidden=j!==k});
 $$('.rz-dots button',box).forEach((b,j)=>{if(j===k)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')});
 $<HTMLButtonElement>('.rz-prev',box).disabled=k===0;$<HTMLButtonElement>('.rz-next',box).disabled=k===slides.length-1;
 if(focus)slides[k].focus();
}
function riseAnswer(form: HTMLFormElement){
 const chosen=$<HTMLInputElement>('input:checked',form),note=$('.rz-choose',form);
 if(!chosen){note.textContent='Choose an answer, then press Submit.';return}
 note.textContent='';
 const good=chosen.dataset.good==='1',words=chosen.dataset.feedback||(good?form.dataset.right:form.dataset.wrong)||'';
 for(const input of $$<HTMLInputElement>('input',form))input.disabled=true;
 $('.rz-submit',form).hidden=true;
 const result=$('.rz-result',form);result.hidden=false;result.classList.toggle('rz-good',good);
 result.innerHTML=`<p class="rz-verdict">${good?'Correct':'Incorrect'}</p><p>${riseInline(words)}</p><button type="button" class="rz-try">Take again</button>`;
 result.focus();
}
