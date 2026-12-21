'use strict';
// Read only authored material. Personal workspaces use the fixed prompt data
// directly. The rendered report, editable fields and saved review names stay local.
function readSection(el: HTMLElement,label='Read this section',after=false){
 return; // Owner, 2026-12-21: no narration here; Kelly reads only the e-learning trainings.
 if(!el)return;
 const old=el.querySelector(':scope > .reader-block');
 if(old)old!.remove();
 const root=el.cloneNode(true) as HTMLElement;
 root.querySelectorAll('input, textarea, select, [contenteditable], [hidden], .kelly-reader, .reader-block, .reviewline, .report, .config, .steps, #recommend, #score, #voice-state, #listen-case, [data-save], a[href^="#review/"], a[href="#reviews"], .level-next, .row.foot, nav').forEach(n=>n.remove());
 root.querySelectorAll('p,li,summary,h1,h2,h3,h4,td,tr,dt,dd,blockquote,strong,button,br,section,article,div').forEach(n=>n.append(' '));
 const content=asWords(root.textContent);
 if(!content)return;
 const control='<div class="reader-block">'+kellyControls(content,label)+'</div>';
 if(after) el.insertAdjacentHTML('beforeend',control);
 else if(el.matches('details')&&el.querySelector('summary'))el.querySelector('summary')!.insertAdjacentHTML('afterend',control);
 else el.insertAdjacentHTML('afterbegin',control);
}
function addReadAloud(hash: string){
 return; // Owner, 2026-12-21: no narration here.
 if(hash.startsWith('#brief/'))return;
 if(hash.startsWith('#review/')){
  const n=Number(hash.split('/').at(-1)),r=current();
  if(!r||!$('.sheet h2'))return;
  const prompts=[titles[n],...(guide[n]||[]),...questions(r!,n).flatMap(q=>[q[1],q[3]])].filter(Boolean);
  if(n===7)prompts.push('Record your recommendation and check what still needs work. Record what happened after the decision and whether to revise it.');
  $('.sheet h2').insertAdjacentHTML('afterend',kellyControls(prompts.join(' '),'Read the worksheet prompts with Kelly'));return;
 }
 if(hash.startsWith('#analysis-')){const i=Number(hash.split('-')[1]);$('#view h1')?.insertAdjacentHTML('afterend',kellyControls([titles[i],...(guide[i]||[])].join(' ')));return}
 if(hash==='#help'){readSection($('#view .wrap'),'Listen to help with Kelly');return}
 if($('.pac-intro')){
  const intro=$('.pac-intro');
  intro.insertAdjacentHTML('beforeend',kellyControls($('h1',intro).textContent+'. '+$('p',intro).textContent,'Read aloud with Kelly'));
  if(hash==='#areas')readSection($('#pathlist'),'Listen to the work areas');
  if(hash==='#overview')readSection($('#outline'),'Listen to the course outline');
  if(hash==='#home')readSection($('.learn-context'));
  return;
 }
 if(hash.startsWith('#lesson-')){
  for(const part of $$('.reading .learning-block,.reading .lesson-connection')) {
   if(part.matches('.image,.continue'))continue;
   readSection(part,'Listen to this activity',true);
  }
  return;
 }
 if($('.impact')){
  for(const details of $$('.impact details'))readSection(details);
  readSection($('.impact .launch'),'Listen to the review instructions',true);
  return;
 }
 const article=$('#view article')||$('#view .wrap');
 if(article){
  readSection(article,'Read aloud with Kelly');
  for(const details of $$('details',article))readSection(details);
 }
}
// Rebuild scripts when the learner reveals the next part of a fixed example.
document.addEventListener('click',e=>{
 const button=(e.target as Element).closest('button');if(!button||button.closest('.kelly-reader'))return;
 const activity=button.closest<HTMLElement>('.learning-block');
 if(activity&&button.matches('[data-tab], .flashcard'))readSection(activity,'Listen to this activity',true);
 if(button.matches('[data-claim]')&&$('#level-body'))readSection($('#level-body'),'Listen to this practice level');
 if(location.hash.startsWith('#trace')&&button.closest('article')&&!button.matches('#listen-case'))readSection($('#view article'),'Read aloud with Kelly');
});
