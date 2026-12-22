'use strict';
const C=window.COURSE,L=C.lessons,B=window.BRIEFS||[],P=window.COURSE_COPY,$=<E extends Element = HTMLElement>(s: string,r: ParentNode=document)=>r.querySelector(s) as E,$$=<E extends Element = HTMLElement>(s: string,r: ParentNode=document)=>Array.from(r.querySelectorAll<E>(s));
const site=P?.site||window.COURSE_SITE||"",key="dhs-toolkit-player-v1";
/** The application the course is for, as a link to one of its pages names it. */
const application=C.application==="dhs"?"One DHS":"One DSD";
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
const external=(label: string,href: string)=>routes[href]?`<a href="${routes[href]}">${esc(label)}</a>`:`<a href="${esc(href.startsWith('/')?site+href:href)}" target="_blank" rel="noopener noreferrer">${esc(label)}${href.startsWith("/")?` (optional · ${application})`:""}</a>`;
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
 const l=L[n-1],title='heading' in b&&b.heading?`<h2>${esc(b.heading)}</h2>`:'',intro='intro' in b&&b.intro?para(b.intro):'',id=`b-${n}-${i}`;
 switch(b.kind){
 case 'text':{const h=b.level===3?'h3':'h2';return (b.heading?`<${h}>${esc(b.heading)}</${h}>`:'')+intro+b.paragraphs.map(para).join('')}
 case 'image':return band(b.photo);
 case 'statement':return `<p class="statement${b.look?' statement-'+b.look:''}">${esc(b.text)}</p>`;
 case 'note':return `<div class="note"><strong>${esc(b.lead)}</strong>${para(b.text)}</div>`;
 case 'numbered':return title+intro+'<ol>'+b.items.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ol>';
 case 'bulleted':return title+intro+'<ul>'+b.items.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>';
 case 'accordion':return title+intro+b.items.map(x=>`<details><summary>${esc(x.title)}</summary>${para(x.body)}</details>`).join('');
 case 'tabs':case 'process':{const list=b.kind==='tabs'?b.items:b.steps;return title+intro+`<div class="switch"><div class="tabs">${list.map((x,j)=>`<button data-tab="${j}" aria-pressed="${!j}">${esc(x.label||'Step '+(j+1))}</button>`).join('')}</div>${list.map((x,j)=>`<section data-panel="${j}" ${j?'hidden':''}>${x.title?'<h3>'+esc(x.title)+'</h3>':''}${para(x.body)}</section>`).join('')}</div>`}
 case 'flashcards':return title+intro+`<div class="flash">${b.cards.map(x=>`<button aria-pressed="false" class="flashcard"><span>${esc(x.front)}</span><span hidden>${esc(x.back)}</span><small>Turn card</small></button>`).join('')}</div>`;
 case 'twoColumn':return `<div class="duo">${b.columns.map(x=>`<div><h2>${esc(x.heading)}</h2>${para(x.text)}</div>`).join('')}</div>`;
 case 'scenario':return `<div class="eyebrow">Team example</div>${title}${para(b.setup)}${b.lines.map(x=>`<div class="dialogue"><span class="face"><img src="${at(`/equity-toolkit-player/images/C${x.cast}.webp`)}" alt="" width="600" height="1066" loading="lazy"></span><div><strong>${esc(x.role)}</strong>${para(x.text)}</div></div>`).join('')}${optionPanel(b.question,b.options,o=>o.feedback,o=>o.best)}`;
 case 'check':{const checks=l.blocks.filter(x=>x.kind==='check');return `<div class="eyebrow">${checks.length>1?`Question ${checks.indexOf(b)+1} of ${checks.length}`:'Check your understanding'}</div>`+optionPanel(b.question,b.options,o=>o.correct?b.right:b.wrong,o=>o.correct,'h2')}
 case 'sorting':return title+intro+b.items.map(x=>`<label class="sort-row"><span>${esc(x.text)}</span><select class="sort" data-answer="${x.category}"><option value="">Choose a category</option>${b.categories.map((c,j)=>`<option value="${j}">${esc(c)}</option>`).join('')}</select><small aria-live="polite"></small></label>`).join('')+`<div class="sort-done" role="status" hidden>${esc(b.done)}</div>`;
 case 'quote':{
 // The portrait's description is empty: the name is written beside it.
 const who=b.role?`<span class="quote-who">${esc(b.who)}</span><span class="quote-role">${esc(b.role)}</span>`:esc(b.who);
 return `<figure class="quote${b.look?' quote-'+b.look:''}"><blockquote>${esc(b.text)}</blockquote>${b.portrait?`<figcaption class="with-face">${face(b.portrait,'')}<span class="quote-by">${who}</span></figcaption>`:`<figcaption>${who}</figcaption>`}</figure>`}
 case 'continue':return '<button class="primary keepgoing">Continue</button>';
 case 'recording':return title+player(b.recording,l.id+':'+i);
 case 'downloads':return title+intro+`<ul class="downloads">${b.items.map(x=>{
 // The link names the document, its kind of file and its length: pages where they apply, otherwise its size.
 const size=x.pages?`${x.pages} ${x.pages===1?'page':'pages'}`:x.bytes?sizeOf(x.bytes):'';
 return `<li><a href="${esc(at(x.href))}" download>Download ${esc(x.title)} <span>(${esc(x.type)}${size?', '+size:''})</span></a></li>`}).join('')}</ul>`;
 case 'credit':return `<p class="muted">${b.parts.map(x=>x.href?`<a href="${esc(x.href.startsWith('/')?site+x.href:x.href)}" target="_blank" rel="noopener noreferrer">${esc(x.text)}</a>`:esc(x.text)).join('')}</p>`;
 case 'table':return title+intro+dataTable(b.caption,b.columns,b.rows,Boolean(b.rowHeaders));
 case 'barChart':case 'lineChart':return title+intro+chart(b,id);
 case 'wholePicture':return `<figure class="whole">${pictureTag(b.photo,'(max-width: 760px) 100vw, 760px')}${caption(b.caption,b.credit)}</figure>${fullPicture(b.photo,id,b.caption)}`;
 case 'pictureBeside':return `<div class="beside${b.side==='right'?' beside-right':''}"><div class="beside-words">${title}${b.paragraphs.map(para).join('')}</div><div class="beside-picture"><figure>${pictureTag(b.photo,'(max-width: 560px) 100vw, 320px')}${caption(b.caption,b.credit)}</figure>${fullPicture(b.photo,id,b.caption)}</div></div>`;
 case 'timeline':return title+intro+`<ol class="timeline">${b.events.map(x=>`<li><p class="timeline-date">${dateTag(x.date)}</p><h3>${esc(x.title)}</h3>${para(x.body)}${x.picture?`<figure class="timeline-picture">${pictureTag(x.picture,'(max-width: 560px) 100vw, 480px')}</figure>`:''}</li>`).join('')}</ol>`;
 case 'divider':return b.part?`<h2 class="part-heading"><span class="part-number">Part ${partNumber(l,i)}:</span> ${esc(b.part)}</h2>`:'<hr class="divider">';
 case 'conversation':return `<div class="eyebrow">Practice conversation</div>${title}${intro}<div class="talk" data-talk="${n}-${i}">${talk(b,`${n}-${i}`)}</div>`;
 case 'useAtWork':return `<div class="tool-banner"><div class="eyebrow">Apply it at work</div><h2>${esc(b.step)}</h2>${para(b.text)}<div class="row">${C.full?`<a class="primary" href="#analysis-${b.toolStep}">Open analysis tool</a>`:external(b.tool,b.href)}${(b.also||[]).map(x=>B.length&&x.href==='/minnesota-communities'?'<a href="#briefs">Cultural briefs</a>':routes[x.href]==='#overview'?'<a href="#overview">Course overview</a>':external(x.label,x.href)).join('')}</div></div>`;
 default:return b satisfies never
 }}
/** A photograph across the full width of the page. The browser picks the size that suits the screen; a picture kept in one size is drawn as it is. */
function band(p: Photo | Picture){
 if('src' in p)return `<figure class="band"><img src="${esc(at(p.src))}" alt="${esc(p.alt)}" width="${p.width}" height="${p.height}" loading="lazy" decoding="async"${p.focus?` style="object-position:${p.focus}"`:''}></figure>`;
 const set=(type: string,widths: number[])=>widths.map(w=>`${at(p.base)}-${w}.${type} ${w}w`).join(', '),sizes='(max-width: 960px) 100vw, 80vw';
 return `<figure class="band"><picture><source type="image/avif" srcset="${set('avif',[960,1600,2560,3840])}" sizes="${sizes}"><img src="${at(p.base)}-1600.webp" srcset="${set('webp',[960,1600,2560])}" sizes="${sizes}" alt="${esc(p.alt)}" width="${p.width}" height="${p.height}" loading="lazy" decoding="async"${p.focus?` style="object-position:${p.focus}"`:''}></picture></figure>`
}

/** About how large a file is, as a person reads it: "820 KB", "3.4 MB". */
function sizeOf(bytes: number){const mb=bytes/1048576;return mb<1?Math.max(1,Math.round(bytes/1024))+' KB':(mb<10?mb.toFixed(1):String(Math.round(mb)))+' MB'}
/** A picture at its own proportions, never cropped. A photograph kept in several sizes offers the browser each one. */
function pictureTag(p: Photo | Picture,sizes: string){
 const size=`alt="${esc(p.alt)}" width="${p.width}" height="${p.height}" loading="lazy" decoding="async"`;
 if('src' in p)return `<img src="${esc(at(p.src))}" ${size}>`;
 const set=(type: string)=>[960,1600,2560].map(w=>`${at(p.base)}-${w}.${type} ${w}w`).join(', ');
 return `<picture><source type="image/avif" srcset="${set('avif')}" sizes="${sizes}"><img src="${at(p.base)}-1600.webp" srcset="${set('webp')}" sizes="${sizes}" ${size}></picture>`
}
/** The caption and credit under a picture, when it has either. */
const caption=(words?: string,credit?: string)=>words||credit?`<figcaption>${words?`<span>${esc(words)}</span>`:''}${credit?`<small class="credit">${esc(credit)}</small>`:''}</figcaption>`:'';
/** "Open the full picture": the picture on its own, as large as the screen allows, in a dialog that Escape and Close shut. */
function fullPicture(p: Photo | Picture,id: string,words?: string){
 const src='src' in p?at(p.src):`${at(p.base)}-2560.webp`;
 return `<button class="flat picture-open" data-dialog="${id}-full" aria-haspopup="dialog">Open the full picture</button><dialog class="picture-full" id="${id}-full" aria-label="${esc(words||'The full picture')}"><form method="dialog"><button class="picture-close">Close</button></form><img src="${esc(src)}" alt="${esc(p.alt)}" width="${p.width}" height="${p.height}" loading="lazy"></dialog>`
}
/** A square portrait: one of the cast pictures, framed to the face, or the author's own picture. */
function face(p: Portrait,alt: string){
 if('cast' in p)return `<span class="face"><img src="${at(`/equity-toolkit-player/images/C${p.cast}.webp`)}" alt="${esc(alt)}" width="600" height="1066" loading="lazy"></span>`;
 return `<span class="face face-own"><img src="${esc(at(p.src))}" alt="${esc(alt)}" width="${p.width}" height="${p.height}" loading="lazy"></span>`
}
/** A table with its caption and headings. On a narrow screen each row becomes a list of "Column: value" (style.css). */
function dataTable(words: string,columns: string[],rows: string[][],rowHeaders: boolean){
 // The roles keep the table a table for a screen reader when the narrow layout stacks its rows.
 const head=`<thead role="rowgroup"><tr role="row">${columns.map(c=>`<th scope="col" role="columnheader">${esc(c)}</th>`).join('')}</tr></thead>`;
 const body=rows.map(r=>`<tr role="row">${r.map((cell,j)=>j===0&&rowHeaders?`<th scope="row" role="rowheader">${esc(cell)}</th>`:`<td role="cell" data-label="${esc(columns[j])}">${esc(cell)}</td>`).join('')}</tr>`).join('');
 return `<table class="data-table${rowHeaders?' row-headers':''}" role="table"><caption>${esc(words)}</caption>${head}<tbody role="rowgroup">${body}</tbody></table>`
}
/** A chart's number as it is written: "45%", "$1,200", "38 people". */
function amount(v: {value: number; unit?: string},unit?: string){
 const u=v.unit??unit??'',number=v.value.toLocaleString('en-US',{maximumFractionDigits:2});
 return !u?number:/^[$£€¥]$/.test(u)?u+number:/^[%‰°]/.test(u)?number+u:number+' '+u
}
/** The width of some chart text, in the chart's units: about 7.4 for each character at its text size. */
const chartWidth=(t: string)=>Math.ceil(t.length*7.4);
/** Words in at most three lines, each no wider than `width`; null when a word or the lines do not fit. */
function chartLines(t: string,width: number){
 const most=Math.max(1,Math.floor(width/7.4)),lines: string[]=[];let line='';
 for(const word of t.split(/\s+/).filter(Boolean)){if(word.length>most)return null;if(!line)line=word;else if(line.length+1+word.length<=most)line+=' '+word;else{lines.push(line);line=word}}
 if(line)lines.push(line);
 return lines.length<=3?lines:null
}
type ChartBlock = Extract<Block,{kind: 'barChart' | 'lineChart'}>;
/**
 * A chart drawn for a width of `w` units: wide (640) for a lesson column, narrow (320) for a phone, each scaled to fit.
 * Every label and value is written on it, so nothing is told by colour alone. Bars run across, one row each, with the
 * label beside the bar (above it when narrow) and the value at its end. A line runs across with each label under its
 * point and the value above it; when those do not fit, it runs down the chart in rows, as the bars do.
 */
function chartSvg(b: ChartBlock,w: number,label: string){
 const narrow=w<480,values=b.values,said=values.map(v=>amount(v,b.unit)),most=Math.max(...values.map(v=>v.value))||1;
 const text=(x: number,y: number,t: string,anchor='start')=>`<text x="${x}" y="${y}"${anchor==='start'?'':` text-anchor="${anchor}"`}>${esc(t)}</text>`;
 const svg=(h: number,inner: string)=>`<svg class="chart-${narrow?'narrow':'wide'}" role="img" aria-labelledby="${label}" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${inner}</svg>`;
 // Rows: the label to the left (wide) or above (narrow), the drawing after it, the values at the far end.
 const left=narrow?0:Math.min(250,Math.max(...values.map(v=>chartWidth(v.label)))+14),step=narrow?54:36;
 const span=w-left-(Math.max(...said.map(chartWidth))+12),height=8+values.length*step;
 const top=(j: number)=>narrow?26+j*step:10+j*step,labels=values.map((v,j)=>text(0,narrow?top(j)-8:top(j)+16,v.label)).join('');
 if(b.kind==='barChart'){
 const bars=values.map((v,j)=>{const len=v.value?Math.max(2,Math.round(v.value/most*span)):0;
 return `<rect class="mark" data-mark="bar" x="${left}" y="${top(j)}" width="${len}" height="22"></rect>`+text(left+len+8,top(j)+16,said[j])}).join('');
 return svg(height,`<line class="axis" x1="${left}" x2="${left}" y1="0" y2="${height}"></line>`+labels+bars)}
 // Across: each point's label under it, its value above it, when every label and value fits its place.
 const slot=(w-16)/values.length,base=narrow?150:170,lines=values.map(v=>chartLines(v.label,slot-6));
 if(lines.every(Boolean)&&said.every(t=>chartWidth(t)<=slot-4)){
 const xs=values.map((_,j)=>Math.round(8+slot*(j+.5))),ys=values.map(v=>Math.round(base-v.value/most*(base-36)));
 const deepest=Math.max(...lines.map(x=>x!.length));
 return svg(base+12+deepest*17,`<line class="axis" x1="0" x2="${w}" y1="${base}" y2="${base}"></line><polyline class="mark mark-line" data-mark="line" points="${xs.map((x,j)=>x+','+ys[j]).join(' ')}"></polyline>`
 +xs.map((x,j)=>`<circle class="mark" data-mark="point" cx="${x}" cy="${ys[j]}" r="5"></circle>`+text(x,ys[j]-11,said[j],'middle')+lines[j]!.map((t,k)=>text(x,base+20+k*17,t,'middle')).join('')).join(''))}
 // Down: one row for each value, the line through its points, the values in a column at the end.
 const xs=values.map(v=>left+6+Math.round(v.value/most*(span-12)));
 return svg(height,`<polyline class="mark mark-line" data-mark="line" points="${xs.map((x,j)=>`${x},${top(j)+11}`).join(' ')}"></polyline>`+labels
 +xs.map((x,j)=>`<circle class="mark" data-mark="point" cx="${x}" cy="${top(j)+11}" r="5"></circle>`+text(w,top(j)+16,said[j],'end')).join(''))
}
/** A chart: its caption, the drawing at two widths, and the same numbers as a table, shown on request and in print. */
function chart(b: ChartBlock,id: string){
 const head=b.unit?`Value (${b.unit})`:'Value';
 return `<figure class="chart"><figcaption id="${id}-caption">${esc(b.caption)}</figcaption>${chartSvg(b,640,id+'-caption')}${chartSvg(b,320,id+'-caption')}</figure>`
 +`<button class="flat chart-toggle" aria-expanded="false" aria-controls="${id}-numbers">Show the numbers as a table</button>`
 +`<div class="chart-numbers" id="${id}-numbers" data-shut>${dataTable(b.caption,['Label',head],b.values.map(v=>[v.label,amount(v,b.unit)]),true)}</div>`
}
const MONTHS=['january','february','march','april','may','june','july','august','september','october','november','december'];
/** A date written in words or numbers, as a <time> where it can be read as one ("March 2024", "2024-03-05", "1998"). */
function dateTag(t: string){
 const month=(m: string)=>{const k=MONTHS.findIndex(x=>x===m.toLowerCase()||x.slice(0,3)===m.toLowerCase().replace(/\.$/,''));return k<0?'':String(k+1).padStart(2,'0')};
 const day=(d: string)=>Number(d)>=1&&Number(d)<=31?d.padStart(2,'0'):'';
 let when='',m: RegExpMatchArray | null;
 const v=t.trim();
 if(/^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/.test(v))when=v;
 else if((m=v.match(/^([A-Za-z]+\.?) (\d{4})$/))&&month(m[1]))when=`${m[2]}-${month(m[1])}`;
 else if((m=v.match(/^([A-Za-z]+\.?) (\d{1,2}),? (\d{4})$/))&&month(m[1])&&day(m[2]))when=`${m[3]}-${month(m[1])}-${day(m[2])}`;
 else if((m=v.match(/^(\d{1,2}) ([A-Za-z]+\.?),? (\d{4})$/))&&month(m[2])&&day(m[1]))when=`${m[3]}-${month(m[2])}-${day(m[1])}`;
 return when?`<time datetime="${when}">${esc(t)}</time>`:esc(t)
}
/** The number of a part heading: parts are counted through the lesson, from 1 again where a part says so. */
function partNumber(l: Lesson,i: number){
 let count=0;
 l.blocks.slice(0,i+1).forEach(x=>{if(x.kind==='divider'&&x.part)count=x.restart?1:count+1});
 return count
}
/** The choices made in each practice conversation on the page, by lesson and block: kept while the page is open. */
const talks: Record<string, number[]>={};
type Talk = Extract<Block,{kind: 'conversation'}>;
/**
 * A practice conversation as far as a person has taken it: the steps passed, each with what they chose and the
 * response, then the step they are on, or the closing message. Nothing is scored and every choice may be made.
 */
function talk(b: Talk,key: string){
 let step=b.steps[0],ended: Talk['steps'][number]['choices'][number] | undefined;
 const past: {step: Talk['steps'][number]; choice: Talk['steps'][number]['choices'][number]}[]=[];
 for(const c of talks[key]||[]){
 const choice=step.choices[c];if(!choice)break;
 past.push({step,choice});
 if(choice.end!==undefined){ended=choice;break}
 const next=b.steps.find(x=>x.id===choice.next);if(!next)break;step=next;
 }
 const id=`talk-${key}`,line=(x: Talk['steps'][number])=>`<div class="talk-line">${x.portrait?face(x.portrait,'alt' in x.portrait&&x.portrait.alt?x.portrait.alt:''):''}<p>${esc(x.says)}</p></div>`;
 const heard=past.length?` aria-describedby="${id}-r${past.length-1}"`:'';
 const now=ended
 ?`<section class="talk-now talk-end"><h3 tabindex="-1"${heard}>The conversation ends here</h3>${para(ended.end!)}</section>`
 :`<section class="talk-now"><h3 tabindex="-1"${heard}>${esc(step.role)}</h3>${line(step)}<div class="talk-choices" role="group" aria-label="Choose what to say">${step.choices.map((c,j)=>`<button class="talk-choice" data-choice="${j}">${esc(c.text)}</button>`).join('')}</div></section>`;
 return (past.length?`<ol class="talk-path" aria-label="The conversation so far">${past.map((x,k)=>`<li><h3>${esc(x.step.role)}</h3>${line(x.step)}<p class="talk-chose"><strong>You chose:</strong> ${esc(x.choice.text)}</p><p class="talk-response" id="${id}-r${k}">${esc(x.choice.response)}</p></li>`).join('')}</ol>`:'')
 +now+(past.length?'<button class="flat talk-restart">Start again</button>':'')
}

/**
 * Draws the lesson list again with the new progress. A learner may be on one of its links when a lesson is finished
 * (the foot of a lesson reached while moving through the list): that link keeps keyboard focus.
 */
function redrawNav(){
 const nav=$('#lesson-nav'),on=document.activeElement as HTMLElement|null,had=on?.closest?.('#lesson-nav')?on.getAttribute('href'):null;
 nav.innerHTML=lessonList();
 if(had)nav.querySelector<HTMLElement>(`a[href="${CSS.escape(had)}"]`)?.focus();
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
 function finish(){state.completed[l.id]=true;persist();$('#prog').innerHTML=progress();redrawNav();labels()}
 labels();wirePlayers();
 const shell=$('.shell'),side=$('.sidebar'),menu=$('#menu');
 function open(open: boolean){shell.classList.toggle('closed',!open);menu.setAttribute('aria-expanded',open);if(open){const a=$('[aria-current]',side),scroller=matchMedia('(max-width: 960px)').matches?side:$('#lesson-nav');if(a)scroller.scrollTop=Math.max(0,scroller.scrollTop+a.getBoundingClientRect().top-scroller.getBoundingClientRect().top-scroller.clientHeight/2)}}
 open(!matchMedia('(max-width: 960px)').matches);
 menu.onclick=()=>open(shell.classList.contains('closed'));
 $('#mark-done').onclick=()=>{state.completed[l.id]=!isDone();if(isDone())unmarked.delete(l.id);else unmarked.add(l.id);persist();$('#prog').innerHTML=progress();redrawNav();labels()};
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
 }else if(btn.matches('.keepgoing')){let next=btn.closest('section')!.nextElementSibling as HTMLElement | null;next?.focus();next?.scrollIntoView({block:'start'})
 }else if(btn.matches('.chart-toggle')){
 // The same numbers as a table: shown and hidden by this button, and always in print.
 const open=btn.getAttribute('aria-expanded')!=='true',numbers=btn.closest('.learning-block')!.querySelector('.chart-numbers')!;
 btn.setAttribute('aria-expanded',open);btn.textContent=open?'Hide the table of numbers':'Show the numbers as a table';
 if(open)numbers.removeAttribute('data-shut');else numbers.setAttribute('data-shut','');
 }else if(btn.matches('.picture-open')){
 const d=document.getElementById(btn.dataset.dialog!) as HTMLDialogElement | null;if(!d)return;
 // Escape or Close shuts it, and focus goes back to the button that opened it.
 d.addEventListener('close',()=>btn.focus(),{once:true});d.showModal();
 }else if(btn.matches('.talk-choice,.talk-restart')){
 const box=btn.closest<HTMLElement>('.talk')!,key=box.dataset.talk!,[n,i]=key.split('-').map(Number),b=L[n-1]?.blocks[i];
 if(b?.kind!=='conversation')return;
 talks[key]=btn.matches('.talk-restart')?[]:[...(talks[key]||[]),Number(btn.dataset.choice)];
 box.innerHTML=talk(b,key);
 // Focus moves to the step now on the screen; the conversation so far stays above it.
 $('.talk-now h3',box).focus();
 }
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
