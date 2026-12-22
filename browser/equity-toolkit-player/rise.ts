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
 <div class="rz-dots" role="group" aria-label="Go to a card">${cards.map((x,k)=>`<button data-go="${k}"${k&&k<last?` aria-label="${esc(label(k))}"`:''} ${k?'':'aria-current="step"'}>${name(k)}</button>`).join('')}</div></div>`}
 case 'check':return `<form class="rz-check" data-right="${esc(b.right||'')}" data-wrong="${esc(b.wrong||'')}"><fieldset><legend>${riseInline(b.question)}</legend>${b.options.map((o,k)=>`<label class="rz-option"><input type="radio" name="${id}" value="${k}" data-good="${o.correct?1:0}" data-feedback="${esc(o.feedback||'')}"><span>${riseInline(o.text)}</span></label>`).join('')}</fieldset>
 <p class="rz-choose" role="status"></p><button class="rz-submit">Submit</button><div class="rz-result" tabindex="-1" hidden></div></form>`;
 // Sorting: the card on top (it can be dragged onto a pile), a status line, and a button for each pile, named
 // "Put in <pile>", which does the same from the keyboard or a screen reader.
 case 'sorting':return `<div class="rz-sort" data-cards="${esc(JSON.stringify(b.cards))}">
 <div class="rz-deck"><div class="rz-drag"><p class="rz-count"></p><p class="rz-card-text" tabindex="-1"></p></div><p class="rz-how">Choose the pile this card belongs in.</p><p class="rz-said" role="status"></p></div>
 <div class="rz-piles" role="group" aria-label="Piles">${b.piles.map((p,k)=>`<div class="rz-pile"><button data-pile="${k}"><span class="rz-hidden">Put in </span>${riseInline(p)}</button><ul class="rz-pile-cards" aria-label="${esc(p)}"></ul></div>`).join('')}</div>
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

/**
 * The cover: title and the way in on navy beside the photograph, then the description and every lesson. Drawn again
 * after "Clear my progress" (`cleared`), it says so where the button was, and the focus goes there.
 */
function riseCover(cleared=false){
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
 <p class="rz-progress-line" tabindex="-1">${cleared?'Your progress is cleared. ':''}${risePercent()}% of the course complete. <button class="rz-reset">Clear my progress</button></p></section></div></div>`);
 $('.rz-reset').onclick=()=>{if(confirm('Clear your lesson progress, recording positions, guide notes and analysis responses from this browser?')){state=fresh();persist();riseCover(true);$('.rz-progress-line').focus()}};
}

/** A lesson: the course's lessons at the side, the navy title, every block in order, the way to the tool, then the next lesson. */
function riseLesson(n: number){
 const course=riseCourse(),lessons=course.lessons,l=lessons[n-1];
 activeLesson=n;state.started=true;state.lesson=n;persist();riseHeld=null;
 const blocks=l.blocks.map((b,i)=>b.kind==='continue'?'':`<section class="rz-block rz-k-${b.kind}${RISE_BACKGROUND[b.kind]?' rz-on-'+RISE_BACKGROUND[b.kind]:''}"><div class="rz-inner">${riseBlock(b,`rz-${n}-${i+1}`,l)}</div></section>`).join('');
 const whole=l.atWork.toolStep===1&&(n<4||n===lessons.length),go=whole?'Open the analysis tool':`Open step ${l.atWork.toolStep} in the analysis tool`;
 const also=(l.atWork.also||[]).map(x=>x.href==='/minnesota-communities'?'<a href="#briefs">Cultural briefs</a>':external(x.label,x.href)).join('');
 const next=n<lessons.length?`<a class="rz-next-lesson" href="#lesson-${n+1}"><span>Next lesson</span>${esc(lessons[n].title)}</a>`:'<a class="rz-next-lesson" href="#overview"><span>This is the last lesson</span>Back to the course overview</a>';
 // The Lessons button comes just before the list it shows, so the list follows it in the tab order on every screen.
 // "Skip to content" goes to the lesson's own header (#rz-lesson), past the list of lessons, and so does the focus when
 // a lesson opens (app.ts), so the next Tab reaches the lesson's first control.
 setView(l.title,`<div class="rz-shell" id="rz-shell">
 <div class="rz-tools"><button id="rz-menu" aria-controls="rz-side" aria-expanded="true">Lessons</button></div>
 <aside class="rz-side" id="rz-side" aria-label="Course"><div class="rz-side-head"><a class="rz-side-title" href="#overview">${esc(course.title)}</a><div id="rz-progress">${riseProgress()}</div></div>
 <nav aria-label="Lessons" id="rz-lessons">${riseOutline(n)}</nav></aside>
 <div class="rz-main">
 <header class="rz-head" id="rz-lesson" tabindex="-1"><div class="rz-inner"><p class="rz-of">Lesson ${n} of ${lessons.length}</p><h1>${esc(l.title)}</h1></div></header>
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

/** Words as a reader sees them, without the marks for bold and links: status lines are plain text. */
const risePlain=(t: string)=>t.replace(/\*\*/g,'').replace(/\[([^\][]+)\]\((https:\/\/[^)\s]+)\)/g,'$1');

/**
 * Writes a status line (role=status) so that screen readers read it out, even when it repeats the last one word for
 * word: the line is emptied first and filled again a moment later. `heard` is read out but not shown, for words that
 * are already on the screen. The line stays in the page while empty, so its first message is read too.
 */
function riseSay(line: HTMLElement,said: string,heard=''){
 const html=esc(said)+(heard?`<span class="rz-hidden"> ${esc(heard)}</span>`:'');
 clearTimeout(Number(line.dataset.later));
 if(html&&line.innerHTML===html){line.textContent='';line.dataset.later=String(setTimeout(()=>{line.innerHTML=html},150))}
 else line.innerHTML=html;
}

/** A sorting card and the number of the pile it belongs in. */
type RiseCard={text: string,pile: number};
const riseCards=(box: HTMLElement)=>JSON.parse(box.dataset.cards!) as RiseCard[];

/**
 * Putting the card on top of the deck (number `at`) on a pile, by its button or by dragging the card there: whether it
 * belongs there, where the deck is then, and the words for the status line. A card on the wrong pile stays on top. The
 * words never name a pile, and nothing is counted: `said` is shown and read out; `heard`, read out only, gives the next
 * card's words, so a screen reader user at the pile buttons knows what to sort next.
 */
function riseSortStep(cards: RiseCard[],at: number,pile: number){
 if(cards[at].pile!==pile)return {right:false,at,done:false,said:'This card goes in another pile.',heard:''};
 const next=at+1;
 if(next>=cards.length)return {right:true,at:next,done:true,said:'',heard:''};
 return {right:true,at:next,done:false,said:'Sorted.',heard:`Card ${next+1} of ${cards.length}: ${risePlain(cards[next].text)}`};
}

/** Sorting, one card at a time as in Rise: put each card on the pile it belongs in; a card on the wrong pile comes back. */
function riseSortStart(box: HTMLElement){
 box.dataset.at='0';
 for(const list of $$('.rz-pile ul',box))list.innerHTML='';
 $('.rz-deck',box).hidden=false;$('.rz-sorted',box).hidden=true;riseSay($('.rz-said',box),'');
 for(const btn of $$<HTMLButtonElement>('[data-pile]',box))btn.disabled=false;
 riseSortShow(box);
}
function riseSortShow(box: HTMLElement){
 const cards=riseCards(box),at=Number(box.dataset.at);
 $('.rz-count',box).textContent=`Card ${at+1} of ${cards.length}`;
 $('.rz-card-text',box).innerHTML=riseInline(cards[at].text);
}
/** The card on top goes on a pile, from the pile's button or by a drop. Returns whether it belonged there. */
function riseSortChoose(box: HTMLElement,pile: number){
 const cards=riseCards(box),at=Number(box.dataset.at),step=riseSortStep(cards,at,pile);
 riseSay($('.rz-said',box),step.said,step.heard);
 if(!step.right)return false;
 $$('.rz-pile ul',box)[pile].insertAdjacentHTML('beforeend',`<li>${riseInline(cards[at].text)}</li>`);
 box.dataset.at=String(step.at);
 if(!step.done){riseSortShow(box);return true}
 $('.rz-deck',box).hidden=true;
 for(const btn of $$<HTMLButtonElement>('[data-pile]',box))btn.disabled=true;
 const done=$('.rz-sorted',box);done.hidden=false;$('p',done).focus();
 return true;
}

/**
 * Dragging the card onto a pile with a mouse, a finger or a pen (pointer events). Letting go over a pile does exactly
 * what that pile's button does; anywhere else, or with Escape, the card goes back to the deck.
 */
let riseHeld: {box: HTMLElement,card: HTMLElement,deck: HTMLElement,pointer: number,x: number,y: number,gripX: number,gripY: number,top: number,lastX: number,lastY: number,moved: boolean,over: number,frame: number,left: number,width: number,rest: number} | null=null;
/** Set for the moment after a drag, so a click the browser sends on release cannot also press a pile's button. */
let riseDragged=false;
/** The number of the pile whose box (as getBoundingClientRect gives it) holds a point on the screen, or -1. */
function risePileAt(boxes: {left: number,top: number,right: number,bottom: number}[],x: number,y: number){
 return boxes.findIndex(r=>x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom);
}
function riseDragStart(e: PointerEvent){
 const card=(e.target as Element).closest<HTMLElement>('.rz-drag');
 if(!card||riseHeld||!e.isPrimary||e.button!==0)return;
 const box=card.closest<HTMLElement>('.rz-sort')!;
 if($('.rz-deck',box).hidden)return;
 e.preventDefault();
 card.setPointerCapture(e.pointerId);
 // A card picked up again while it still slides back to the deck (rise.css) is moving, so its box says nothing about
 // where it rests. The point pressed is found on the card as drawn; then the slide is stopped, the card is measured at
 // rest, and the same point of the card is the one kept under the pointer. Until it moves, the card stays where it was
 // drawn.
 const drawn=card.getBoundingClientRect(),still=getComputedStyle(card).transform;
 card.classList.remove('rz-return');
 for(const slide of card.getAnimations())slide.cancel();
 card.style.transform='';
 // Once it moves, the card is as wide as the narrowest pile (never wider than at rest). Its words keep their size and
 // wrap to that width, so they are as easy to read as on the deck, and the ring round the pile under it (rise.css)
 // shows which pile it will go on. The point picked up stays at the same place across the card, under the pointer
 // (over a pile, the card keeps to the pile's column: risePlace).
 const at=card.getBoundingClientRect(),narrowest=Math.min(...$$('.rz-pile',box).map(p=>p.getBoundingClientRect().width));
 if(still&&still!=='none')card.style.transform=still;
 const gx=Math.min(at.width,Math.max(0,(e.clientX-drawn.left)*at.width/drawn.width)),gy=Math.min(at.height,Math.max(0,(e.clientY-drawn.top)*at.height/drawn.height));
 const width=Math.min(at.width,narrowest);
 riseHeld={box,card,deck:$('.rz-deck',box),pointer:e.pointerId,x:e.clientX,y:e.clientY,gripX:at.left+Math.round(gx*width/at.width),gripY:at.top+gy,top:scrollY,lastX:e.clientX,lastY:e.clientY,moved:false,over:-1,frame:0,left:at.left,width,rest:at.height};
}
function riseDragMove(e: PointerEvent){
 const held=riseHeld;if(!held||e.pointerId!==held.pointer)return;
 held.lastX=e.clientX;held.lastY=e.clientY;
 // A small movement is still a press, not a drag.
 if(!held.moved&&Math.hypot(e.clientX-held.x,e.clientY-held.y)<6)return;
 // Held, the card leaves its place on the deck, which keeps the room it took, so nothing under it moves (rise.css).
 if(!held.moved){held.moved=true;held.deck.style.paddingTop=`${held.rest}px`;held.card.style.width=`${held.width}px`;held.card.classList.add('rz-dragging');held.frame=requestAnimationFrame(riseDragScroll)}
 risePlace(held);
}
/**
 * Keeps the card under the pointer and marks the pile it is over. Over a pile, the card is drawn in that pile's column
 * (it is as wide as the pile), so the ring outside the pile's sides (rise.css) is never under it: the card cannot hide
 * which pile it will go on. Elsewhere, from side to side the card stops at the edges of the window, so the page never
 * grows wider while it is held.
 */
function risePlace(held: NonNullable<typeof riseHeld>){
 const {gripX,left,width}=held,room=document.documentElement.clientWidth;
 const piles=$$('.rz-pile',held.box),boxes=piles.map(p=>p.getBoundingClientRect()),over=risePileAt(boxes,held.lastX,held.lastY);
 const across=over>=0?boxes[over].left+(boxes[over].width-width)/2-left:Math.min(Math.max(held.lastX-gripX,-left),room-left-width);
 held.card.style.transform=`translate(${across}px,${held.lastY-held.gripY+scrollY-held.top}px)`;
 if(over!==held.over){piles.forEach((p,k)=>p.classList.toggle('rz-over',k===over));held.over=over}
}
/** While the card is held near the top or bottom of the window the page scrolls, so every pile can be reached on a phone. */
function riseDragScroll(){
 const held=riseHeld;if(!held)return;
 const edge=Math.min(64,innerHeight/6),step=held.lastY>innerHeight-edge?14:held.lastY<edge?-14:0;
 if(step){scrollBy({top:step,behavior:'instant'});risePlace(held)}
 held.frame=requestAnimationFrame(riseDragScroll);
}
function riseDragEnd(e: Event,drop: boolean){
 const held=riseHeld;if(!held||('pointerId' in e&&e.pointerId!==held.pointer))return;
 riseHeld=null;cancelAnimationFrame(held.frame);
 if(held.card.hasPointerCapture(held.pointer))held.card.releasePointerCapture(held.pointer);
 for(const p of $$('.rz-pile',held.box))p.classList.remove('rz-over');
 held.card.classList.remove('rz-dragging');held.card.style.width='';held.deck.style.paddingTop='';
 // Pressed while sliding back and let go without moving, the card goes on back to the deck.
 if(!held.moved){if(held.card.style.transform){held.card.classList.add('rz-return');held.card.style.transform=''}return}
 riseDragged=true;setTimeout(()=>{riseDragged=false});
 const sorted=drop&&held.over>=0&&riseSortChoose(held.box,held.over);
 // A sorted card's place is taken at once by the next card; one that was not sorted slides back to the deck (rise.css
 // slides it only for people who have not asked for less motion).
 if(!sorted)held.card.classList.add('rz-return');
 held.card.style.transform='';
}

/** One set of handlers for every block on a lesson page. */
function riseWire(view: HTMLElement){
 view.addEventListener('click',e=>{
 const btn=(e.target as Element).closest<HTMLButtonElement>('button');if(!btn||riseDragged)return;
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
 view.addEventListener('pointerdown',riseDragStart);
 view.addEventListener('pointermove',riseDragMove);
 view.addEventListener('pointerup',e=>riseDragEnd(e,true));
 view.addEventListener('pointercancel',e=>riseDragEnd(e,false));
 view.addEventListener('lostpointercapture',e=>riseDragEnd(e,false));
 // Escape puts a held card back, wherever the focus is while the card is held.
 view.ownerDocument.addEventListener('keydown',e=>{if(e.key==='Escape'&&riseHeld)riseDragEnd(e,false)});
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
 if(!chosen){riseSay(note,'Choose an answer, then press Submit.');return}
 riseSay(note,'');
 const good=chosen.dataset.good==='1',words=chosen.dataset.feedback||(good?form.dataset.right:form.dataset.wrong)||'';
 for(const input of $$<HTMLInputElement>('input',form))input.disabled=true;
 $('.rz-submit',form).hidden=true;
 const result=$('.rz-result',form);result.hidden=false;result.classList.toggle('rz-good',good);
 result.innerHTML=`<p class="rz-verdict">${good?'Correct':'Incorrect'}</p><p>${riseInline(words)}</p><button type="button" class="rz-try">Take again</button>`;
 result.focus();
}
