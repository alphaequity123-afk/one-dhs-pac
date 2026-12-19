'use strict';
function warn(message){
 const box=document.querySelector('#alert');
 box.replaceChildren(document.createTextNode(message+' '));
 const a=document.createElement('a'); a.href='#help'; a.textContent='Recovery options';box.append(a);
 box.hidden=false;
}
addEventListener('error',e=>{
 if(e.target?.tagName==='AUDIO')return;
 if(e.target?.tagName==='IMG'){e.target.alt=e.target.alt||'Image unavailable';return}
 warn('Part of the toolkit failed to load or run. Check the current screen and back up open work before reloading.');
},true);
addEventListener('unhandledrejection',()=>warn('An operation failed. Check the result and back up your work before reloading.'));

