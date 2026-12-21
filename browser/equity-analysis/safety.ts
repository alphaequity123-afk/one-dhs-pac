'use strict';
function warn(message: string){
 const box=document.querySelector<HTMLElement>('#alert')!;
 box.replaceChildren(document.createTextNode(message+' '));
 const a=document.createElement('a'); a.href='#help'; a.textContent='Recovery options';box.append(a);
 box.hidden=false;
}
addEventListener('error',e=>{
 if((e.target as HTMLElement | null)?.tagName==='AUDIO')return;
 if((e.target as HTMLElement | null)?.tagName==='IMG'){(e.target as HTMLImageElement).alt=(e.target as HTMLImageElement).alt||'Image unavailable';return}
 warn('Part of the toolkit failed to load or run. Check the current screen and back up open work before reloading.');
},true);
addEventListener('unhandledrejection',()=>warn('An operation failed. Check the result and back up your work before reloading.'));

