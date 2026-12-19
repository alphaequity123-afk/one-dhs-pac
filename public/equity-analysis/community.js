'use strict';
const storyFor = b => window.DSD_STORIES[b.slug];
const storyAudio = b => window.DSD_RECORDINGS?.[b.slug] || '';
// Community guides can only play a specifically released, same-origin Gary file.
// Other toolkit pages retain their separate Read Aloud controls.
function guideAudio(b){
 const src=window.DSD_GARY_GUIDES?.[b.slug];
 if (src!=='/audio/community-guides/gary/'+b.slug+'.mp3') return '';
 return '<audio controls preload="none" aria-label="Cultural brief narrated by Gary Banks" src="'+esc(src)+'"></audio>';
}
const storyText = x => [x.scene,'“'+x.words+'”',x.turn].join(' ');
const storyPhoto = b => b.slug==='african-american'?'/equity-analysis/denise-jo.webp':pic(b,'-md');
const deniseLead='Denise wants to record her neighbors’ stories. The only ride she’s offered leaves before her neighbors can hear their recordings. What would you write in her file?';
const storyAlt = b => b.slug==='african-american'?'Denise and her aunt Jo sharing a laugh on the front steps.':b.alt;
const asWords = text => text.replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/https?:\/\/\S+/g,'').replace(/[#*_]/g,'').replace(/\s+/g,' ').trim();
function storyRounds(b,x) {
 if(b.slug==='african-american')return [
  ['Listen for the goal',isDeniseGuide(b)?'Denise’s file says “Declined transportation.” Her pickup is at 6:30 p.m. She plays recordings back for her neighbors until seven. What would you ask first?':'The pickup is at 6:30 p.m. Playback ends at seven. What would you ask first?',[
    ['“Would you like Aunt Jo to handle the ride?”','Denise asked Jo to introduce neighbors. Ask Denise what she needs from the ride before suggesting a different role for Jo.'],
    ['“What do you need to be able to finish before you leave?”','Denise wants to hear each guest approve the recording. That tells you why an earlier departure would cost her something.',true],
    ['“Should we record that you’ll arrange your own way home?”','Denise still needs a ride. She declined the time offered.']]],
  ['Make the next call easier','Denise uses a power wheelchair. She wants to leave through the level side entrance after playback. What would you write?',[
    ['“Declined transportation. Family involved.”','A colleague may close the request or call Jo. The note leaves out the scheduling conflict.'],
    ['“Aunt Jo will arrange a later pickup.”','Jo offered to introduce guests. No one has confirmed a ride.'],
    ['“Denise declined the 6:30 pickup. She requests an accessible ride at 7:15 from the side entrance. Contact Denise directly.”','The next worker knows what Denise requested, where to arrange the ride and who should hear back.',true]]],
  ['Keep the commitment','The provider hasn’t confirmed a later ride. What can you promise Denise today?',[
    ['“I can request 7:15 today and call you Friday by noon, even if I’m still waiting. Would that work?”','You have named an action and a time you control. After Wednesday, ask Denise if she finished playback with her guest.',true],
    ['“Your ride will be there at 7:15.”','Someone still has to confirm the pickup. Explain the next step and agree on when Denise will hear from you.'],
    ['“Call us if the provider doesn’t respond.”','That leaves the follow-up with Denise. Name the person who will check the request and call her.']]]
 ];
 const who=x.name;
 const next=b.gated?'Who should confirm the next step?':'Which question would you bring to the conversation?';
 const second=b.gated?[
  [b.questions[0],b.reason,true],['Could a single invitation take care of both responsibilities?',b.reason+' Confirm the appropriate process with the responsible offices.']
 ]:[[b.questions[0],b.questions[1],true],['Could we just use the plan from the last visit?',b.reason+' Give '+who+' room to describe what would work now.']];
 const rounds=[
  ['Listen for the goal','What would you do first?',[[b.action,b.reason,true],[b.alternative,b.reason+' '+b.action]]],
  ['Check your understanding',next,second],
  ['Follow through','What evidence would tell you whether your response helped?',[[x.check,'This checks the part of the process that matters here. '+x.lens,true],[b.gated?'Count everyone who attended the meeting.':'Count the number of times staff opened the request.','A count by itself cannot tell you what happened next. '+x.check]]]
 ];
 rounds.forEach((r,j)=>{if((B.indexOf(b)+j)%2===0)r[2].reverse()});
 return rounds;
}

// Only the One DSD community page connects Denise's decisions to her note.
const dsdStoryPage = document.body.dataset.site === 'dsd' && location.pathname.replace(/\/$/,'') === '/community-stories';
const isDeniseGuide = b => dsdStoryPage && b.slug === 'african-american';
function openDeniseNote(){
 stopKelly();
 const act = $('.guide-steps [data-stage="2"]');
 if(!act)return;
 act.click();
 const heading = $('#activity h3');
 heading.focus({preventScroll:true});
 heading.scrollIntoView({block:'start'});
}
function bindStory(b) {
 const x=storyFor(b), rounds=storyRounds(b,x), box=$('#story-choice');
 let currentRound=0;
 const answers=[];
 function show(j,focus=false){
  currentRound=j;
  const [heading,question,choices]=rounds[j];
  box.innerHTML=`<div class="eyebrow">${isDeniseGuide(b)?'Practice · ':''}Decision ${j+1} of ${rounds.length}</div>
    <h3 tabindex="-1">${esc(heading)}</h3>
    ${optionPanel(question,choices.map(([text,reason,best])=>({text,reason,best})),o=>o.reason,o=>o.best).replace('<h3>','<p class="story-question">').replace('</h3>','</p>')}
    <div class="row decision-buttons">${j?'<button data-prev-turn type="button">Back</button>':''}<button type="button" class="primary" hidden data-next-turn>${j===2?(isDeniseGuide(b)?'Write the support plan note':'Open the conversation guide'):'Next decision'}</button></div>
    ${kellyControls([heading,question,...choices.map(c=>c[0])].join('. ').replace(/([?!.])\./g,'$1'),'Listen to the choices')}`;
  if(answers[j]!==undefined)showAnswer(answers[j]);
  if(focus)$('h3',box).focus();
 }
 function showAnswer(idx) {
  const [,,choices]=rounds[currentRound],answer=choices[idx];
  const feedback=$('.feedback',box);
  $$('[data-feedback]',box).forEach((el,i)=>el.setAttribute('aria-pressed',String(i===idx)));
  feedback.hidden=false;feedback.classList.toggle('good',!!answer[2]);
  feedback.innerHTML='<strong>'+(answer[2]?'Why this works':'Consider another choice')+'</strong>'+para(answer[1])+kellyControls(answer[1],'Listen to feedback');
  $('[data-next-turn]',box).hidden=false;
 }
 function go(target){const el=$(target);el.focus({preventScroll:true});el.scrollIntoView({block:'start'});}
 box.onclick=e=>{
  const btn=e.target.closest('button');if(!btn||btn.closest('.kelly-reader'))return;
  stopKelly();
  if(btn.hasAttribute('data-feedback')){
   e.stopPropagation();
   const i=$$('[data-feedback]',box).indexOf(btn);
   answers[currentRound]=i;showAnswer(i);
  }else if(btn.hasAttribute('data-next-turn')){
   if(currentRound<2)show(currentRound+1,true);
   else if(isDeniseGuide(b))openDeniseNote();
   else go('#conversation-title');
  }else if(btn.hasAttribute('data-prev-turn')&&currentRound)show(currentRound-1,true);
 };
 show(0);
 if(isDeniseGuide(b)){
  $('#denise-start').onclick=()=>{stopKelly();go('#story-choice h3')};
  $('#denise-note').onclick=openDeniseNote;
 }
 for(const btn of $$('[data-story-focus]'))btn.onclick=()=>{stopKelly();go('#'+btn.dataset.storyFocus)};
 const photo=$('.story-photo');
 photo.onclick=()=>{
  const dialog=$('#photo'),image=$('img',dialog);
  dialog.classList.toggle('portrait-jo',b.slug==='african-american');
  image.src=b.slug==='african-american'||b.gated?storyPhoto(b):pic(b);
  image.alt=storyAlt(b);dialog.showModal();
 };
}

function storyIntro(b) {
 const x=storyFor(b),p=byPath(x.area),denise=b.slug==='african-american';
 const lead=denise?deniseLead:('“'+x.words+'”');
 return `<div class="story-front">
  <button type="button" class="story-photo openphoto${denise?' with-jo':''}" aria-label="View full image">
   <img src="${storyPhoto(b)}" alt="${esc(storyAlt(b))}" fetchpriority="high"></button>
  <div class="pac-width">
   <div class="story-heading"><div class="row"><a href="#briefs">Minnesota communities</a>${backCase()}${returnLink()}</div>
    <h1>${esc(b.title)}</h1><p>${esc(lead)}</p>
    <div class="row story-buttons">
    <button type="button" class="primary" data-story-focus="story-title">Meet ${esc(x.name)}</button>
    <button type="button" data-story-focus="conversation-title">Conversation guide</button>
    <button type="button" id="read" data-story-focus="read-title">${denise?'Minnesota stories':b.gated?'Consultation guidance':'Community context'}</button>
    ${dsdStoryPage?guideAudio(b):kellyControls(storyText(x),'Listen to the story with Kelly',storyAudio(b))}</div>
   </div>
   ${b.gated?'<div class="authority"><strong>Tribal relations and consultation</strong>'+para(window.READINGS[b.slug][0].body)+'<p>This practice story cannot establish consultation or authority to speak for a Nation.</p></div>':''}
   <div class="story-pair">
    <article id="story-scene"><div class="eyebrow">${isDeniseGuide(b)?'Learn · Denise and Aunt Jo · Fictional story':'A fictional conversation'}</div>
    <h2 id="story-title" tabindex="-1">${esc(x.title)}</h2>
    ${x.scene.split('\n\n').map(para).join('')}
    <blockquote>“${esc(x.words)}”<cite>${esc(x.name)}</cite></blockquote>
    ${para(x.turn)}
    ${dsdStoryPage?'':kellyControls(storyText(x),'Read the story with Kelly',storyAudio(b))}
    ${isDeniseGuide(b)?'<div class="row"><button type="button" class="primary" id="denise-start">Practice the three decisions</button><button type="button" id="denise-note">Write the note</button></div>':''}</article>
    <section aria-label="Three decisions" id="story-choice"></section>
   </div>
   <div class="story-apply"><h2>Take the question back to your work</h2>${para(x.lens)}
    <div class="row"><a href="${pathHref(p)}">Practice a decision in ${esc(p.name.toLowerCase())}</a>
    <a href="#areas">Explore all 17 guided lessons</a><a href="#overview">Open the 14-lesson course</a></div>
    ${kellyControls(x.lens,'Listen to the reflection question')}
   </div>
  </div></div>`;
}
