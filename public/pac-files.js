(()=>{
 if(window.top!==window||document.querySelector('[data-pac-files]')||location.protocol==='file:')return;
 const box=document.createElement('details');
 box.dataset.pacFiles='';box.className='downloads no-print';
 box.style.cssText="display:block;margin:10px auto;padding:0 1rem;max-width:72rem;line-height:1.6;font:inherit;color:#123958;background:white;text-align:left";
 const label=document.createElement('summary');label.textContent='Download or share';label.style.cssText="cursor:pointer;font-weight:600;padding:6px 0";box.append(label);
 const status=document.createElement('span');status.setAttribute('role','status');status.style.overflowWrap='anywhere';
 function refresh(){
  const target=new URL(location.pathname,location.origin);
  for(const [k,v] of new URL(location.href).searchParams)if(['course','lesson','case','program','source','full','view','version'].includes(k)&&/^[a-z0-9_-]+$/i.test(v))target.searchParams.set(k,v);
  if(/^#(?:lesson-|analysis-|brief\/|chapter-|overview|briefs)[a-z0-9-]*$/i.test(location.hash))target.hash=location.hash;
  if(target.hash.startsWith('#brief/'))target.href=new URL('/minnesota-communities/'+target.hash.slice(7),location.origin).href;
  const path=target.pathname+target.search+target.hash;
  box.replaceChildren(label);
  for(const [type,name] of [['docx','Word'],['xlsx','Excel'],['pptx','PowerPoint'],['pdf','PDF'],['copy','Copy link'],['email','Email link']]){
   const el=document.createElement(type==='copy'?'button':'a');el.textContent=name;
   el.style.cssText="font:inherit;display:inline-block;min-height:28px;padding:4px 9px;margin:3px;border:1px solid #a5bac9;border-radius:5px;color:#123958;background:white;cursor:pointer";
   if(type==='copy'){el.type='button';el.onclick=async()=>{try{await navigator.clipboard.writeText(target.href);status.textContent='Link copied.'}catch{status.textContent=target.href}}}
   else if(type==='email')el.href='mailto:?subject='+encodeURIComponent(document.title)+'&body='+encodeURIComponent(target.href);
   else {el.href='/api/downloads/page?path='+encodeURIComponent(path)+'&format='+type;el.download=''}
   box.append(el)
  }
  status.textContent='';box.append(status)
 }
 refresh();window.addEventListener('hashchange',refresh);box.addEventListener('toggle',()=>{if(box.open)refresh()});
 const main=document.querySelector('main');if(main)main.before(box);else document.body.append(box);
})()
