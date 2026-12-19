import {chromium} from 'playwright';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
// Use the deployed One DSD application's own read-aloud client contract with public, fixed practice copy only.
// No browser profile, notes, credentials or alternative voice. Require verified, ordered audio.
const scripts=JSON.parse(readFileSync('cases.json','utf8'));
const browser=await chromium.launch({channel:'chrome'});
const page=await browser.newPage();
mkdirSync('kelly',{recursive:true});
try {
 const response=await page.goto('https://dsd.peopleaccessculture.com/learn',{waitUntil:'domcontentloaded'});
 if(!response.ok()||new URL(page.url()).origin!=='https://dsd.peopleaccessculture.com')throw Error('One DSD unavailable');
 for(const [id,text] of Object.entries(scripts)){
  if(!/^[a-z0-9-]+$/.test(id)||text.length>600)throw Error('Unexpected copy');
  let clips;
  for(let attempt=0;attempt<3;attempt++){
   try {clips=await page.evaluate(async text=>{
   const r=await fetch('/api/ask/speak',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({voice:'kelly',text}),signal:AbortSignal.timeout(180000)});
   if(!r.ok||!r.headers.get('content-type')?.includes('text/event-stream')) throw Error('Kelly service returned '+r.status+' '+r.headers.get('content-type'));
   const result=[];
   let done=false;
   for(const line of (await r.text()).split(/\r?\n/)){
    if(!line.startsWith('data:'))continue;
    const e=JSON.parse(line.slice(5));
    if(e.error)throw Error('Kelly unavailable');
    if(e.done) done=true;
    if(e.audio){
     if(!e.verified||e.sequence!==result.length||!e.audio.startsWith('UklG'))throw Error('Unverified or unordered audio: '+Object.keys(e).join(',')+' sequence '+e.sequence+' verified '+e.verified);
     result.push(e.audio);
    }
   }
   if(!done||!result.length)throw Error('Incomplete recording');
   return result;
  },text); break; } catch (error) { if(attempt===2) throw error; console.log(id,error.message.slice(0,110)); await new Promise(r=>setTimeout(r,15000)) }
  }
  const list=clips.map((clip,n)=>{writeFileSync(n+'.wav',Buffer.from(clip,'base64'));return 'file '+n+'.wav'}).join('\n');
  writeFileSync('segments.txt',list);
  execFileSync('ffmpeg',['-loglevel','error','-y','-f','concat','-i','segments.txt','-ac','1','-b:a','96k','kelly/'+id+'.mp3']);
  console.log('Kelly recording complete',id,clips.length);
 }
}finally{await browser.close()}
