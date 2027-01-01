(()=>{
'use strict'
const {id,chapters,cues,scenes,focus,topics,quote,hero,decisions,practice}=window.story
const $=s=>document.querySelector(s),byId=id=>document.getElementById(id),a=$('audio'),dialog=$('dialog'),steps=$('#steps'),key='community-narration-1/'+id
let ch=-1,lastFrame='',lastCue=-1,cap=true,ask=false,persistAt=-1,active=false,checkpoint=-1,returnTo=null
const done=new Set()
function read(){try{return +(localStorage.getItem(key)||0)}catch{return 0}}
function save(n){try{if(n>0)localStorage.setItem(key,String(n));else localStorage.removeItem(key)}catch{}}
function resume(){const t=read(),b=$('#resume');b.hidden=!(t>3&&t<window.story.duration-1);if(!b.hidden)b.textContent='Resume at '+Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')}
function elt(tag,str,parent){const el=document.createElement(tag);el.textContent=str;parent.appendChild(el);return el}
const txt=(s,t)=>{byId(s).textContent=t}
txt('intro',quote)
for(const [i,c] of chapters.entries()){
 const l=elt('a','',steps);elt('span',String(i+1),l);elt('b',c.title,l);l.href='#part-'+(i+1)
 l.onclick=e=>{e.preventDefault();playAt(c.start,true)}
 const section=elt('section','',$('#prose'));const heading=elt('h3','',section);const go=elt('button',(i+1)+'. '+c.title,heading);go.onclick=()=>playAt(c.start,true)
 c.paragraphs.forEach((t,j)=>{const p=elt('p',t,section);p.id='para-'+i+'-'+j})
}
function scene(i,p){
 const [title,place,question,options,best,follow]=decisions[i],first=i===0?2:1
 const stage=p<0?'music':p<first?'opening':p===first?'question':p===first+1?'consider':p===first+2?'response':'after'
 let f=i+' '+stage;if(f===lastFrame)return;lastFrame=f
 const card=$('#paper'),img=$('#scene'),asset=scenes[i]
 const photograph=stage==='music'&&i===0?[hero.src,hero.alt]:stage==='opening'&&asset?asset:null
 card.hidden=!!photograph;img.hidden=!photograph
 if(photograph){img.alt=photograph[1];img.src=photograph[0];return}
 const [k,h,b]=({
 opening:[topics[i],title,focus[i]],
 question:['What would you do?',question,place],
 consider:['Consider the choice',focus[i],place],
 response:['One approach',options[best][0],options[best][1]],
 after:['Try it at work',follow,''],
 music:['Take it with you',focus[i],'']
 })[stage]
 txt('paperLabel',k);txt('paperTitle',h);txt('artifact',b)
 card.dataset.stage=stage;card.classList.toggle('long',h.length+b.length>200)
}
function tick(){
 if(!active)return
 const t=a.currentTime
 let i=chapters.findLastIndex(c=>t>=c.start-.005);i=Math.max(0,i)
 const n=Math.max(0,cues.findLastIndex(c=>c.t<=t+.025)),cue=cues[n]
 if(i!==ch){
 ch=i;lastFrame='';lastCue=-1
 Array.from(steps.children).forEach((l,k)=>k===i?l.setAttribute('aria-current','step'):l.removeAttribute('aria-current'))
 txt('title',chapters[i].title);txt('topic',(i+1)+' / 6   ·   '+topics[i]);txt('live','Chapter '+(i+1)+'. '+chapters[i].title)
 if(innerWidth<720){const el=steps.children[i];steps.scrollLeft=Math.max(0,el.offsetLeft-steps.offsetLeft-8)}
 }
 const para=cue.i===i?cue.p:0
 if(n!==lastCue){
 lastCue=n
 $('#prose [aria-current]')?.removeAttribute('aria-current')
 byId('para-'+i+'-'+para)?.setAttribute('aria-current','true')
 scene(i,para)
 }
 let line=cue.i===i&&t<cue.end+.31?cue.text:''
 if($('#caption').textContent!==line)txt('caption',line)
 if(!dialog.open&&ask&&!done.has(i)&&!a.paused&&!a.seeking&&para===(i===0?3:2))openChoice(i,true)
 if(Math.abs(t-persistAt)>2&&!a.seeking){save(t);persistAt=t}
}
function showPlayer(){
 $('#cover').hidden=true;$('#listen').hidden=false;$('#finish').hidden=true;active=true;lastFrame='';lastCue=-1;$('#error').hidden=true
}
function attempt(){
 const p=a.play()
 p?.catch(e=>{if(active&&e.name!=='AbortError')$('#error').hidden=false})
}
function playAt(t,clear){
 if(dialog.open)dialog.close()
 showPlayer()
 if(clear){done.clear();save(t)}
 a.currentTime=t;tick();attempt()
 if($('#listen').getBoundingClientRect().top<0)window.scrollTo({top:0})
}
function openChoice(i,cont){
 if(dialog.open)return
 done.add(i);returnTo=cont||!a.paused;checkpoint=a.currentTime;a.pause()
 const [label,setup,q,opts,best,follow]=decisions[i]
 txt('count','Chapter '+(i+1)+'  ·  '+label);txt('case',setup);txt('question',q);txt('feedback','')
 $('#answers').replaceChildren()
 opts.forEach(([act,reply],k)=>{
 const b=elt('button',act,$('#answers'));b.onclick=()=>{
 for(const o of $('#answers').children)o.setAttribute('aria-pressed',String(o===b))
 txt('feedback',reply+(k===best?' '+follow:''))
 }
 })
 txt('back',returnTo?'Continue listening':'Back to the chapter');dialog.showModal()
}
dialog.onclose=()=>{if(returnTo&&active&&checkpoint>=0)attempt();returnTo=null}
$('#back').onclick=()=>dialog.close()
$('#choice').onclick=()=>openChoice(ch,false)
$('#cc').onclick=e=>{cap=!cap;e.currentTarget.setAttribute('aria-pressed',String(cap));$('#caption').style.visibility=cap?'visible':'hidden'}
$('#practice').onclick=e=>{ask=!ask;e.currentTarget.setAttribute('aria-pressed',String(ask));txt('practice',ask?'✓ Pause for choices':'Pause for choices')}
$('#begin').onclick=$('#again').onclick=()=>playAt(0,true)
$('#resume').onclick=()=>playAt(read(),true)
$('#home').onclick=()=>{a.pause();save(a.ended?0:a.currentTime);active=false;$('#cover').hidden=false;$('#listen').hidden=true;$('#finish').hidden=true;resume();steps.querySelector('[aria-current]')?.removeAttribute('aria-current');ch=-1;$('#begin').focus({preventScroll:true})}
$('#retry').onclick=()=>{const t=a.currentTime||read();a.load();playAt(t,false)}
a.addEventListener('play',()=>{if(a.currentTime<.25)done.clear()})
a.onplaying=()=>$('#error').hidden=true
a.addEventListener('timeupdate',tick);a.addEventListener('seeked',tick)
a.onpause=()=>{if(active&&!a.ended)save(a.currentTime)}
a.onerror=()=>{if(active)$('#error').hidden=false}
window.addEventListener('pagehide',()=>{if(active&&!a.ended)save(a.currentTime)})
a.onended=()=>{save(0);$('#finish').hidden=false;txt('next',chapters[5].paragraphs.at(-1));txt('live','End of course')}
window.addEventListener("resize",()=>{if(active&&innerWidth<720&&ch>=0)steps.scrollLeft=Math.max(0,steps.children[ch].offsetLeft-steps.offsetLeft-8)})
resume()
function hash(){const h=location.hash.match(/^#part-([1-6])$/);if(h)playAt(chapters[+h[1]-1].start,true)}
window.addEventListener('hashchange',hash);hash()
})()