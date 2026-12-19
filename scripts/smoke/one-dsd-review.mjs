// Read-only DSD review probes. No real user input, credentials or production writes.
const base = process.argv.includes('--local') ? 'http://127.0.0.1:'+Number(process.env.PORT || 3000)+'/' : 'https://one-dsd-essentials-review-production.up.railway.app/';
const cases = [
  [
    "notice",
    "/pathways/notice/practice",
    "Our renewal notice just says send paperwork. We need the signed renewal form in hand by May 10. How should we rewrite that line so people know exactly what to do?",
    [
      "sign",
      "may 10|10 may",
      "receiv|reach|arriv|in hand|get .* by|must have"
    ]
  ],
  [
    "reminders",
    "/pathways/reminders/practice",
    "Our online survey favors text reminders, but some people share a phone. What reminder options would protect privacy and keep people without phones included?",
    [
      "mail|letter|paper|post",
      "choos|choice|opt |opt-|prefer|consent|ask",
      "priv|shar|sensitive|detail"
    ]
  ],
  [
    "meetings",
    "/pathways/meeting/practice",
    "Three attendees on a weekday call support closing early. Nobody who uses late appointments attended. How can we check whether the change works before we decide?",
    [
      "late|later|evening|last appointment|affected|absent",
      "ask|contact|reach|invite|talk|engage|offer|survey|listen"
    ]
  ],
  [
    "assignments",
    "/pathways/opportunity/practice",
    "The same two people get every high visibility assignment. How can I open the next assignment to more people and make selection transparent?",
    [
      "criter|standard|require|rubric|qualif",
      "share|announce|invite|open|publish|post|rotate|circulat"
    ]
  ],
  [
    "interviews",
    "/pathways/hiring/practice",
    "An interviewer says a candidate lacks presence. How should a panel use a sample explanation of service choices to assess communication fairly?",
    [
      "sampl|demonstrat|evidence|explanation|observ",
      "criter|rubric|score|rat(e|ing)|consistent|same|standard"
    ]
  ],
  [
    "procurement",
    "/pathways/procurement/practice",
    "A draft RFP asks for three past state contracts to run accessible events. How can we test actual skill without unnecessarily excluding new vendors?",
    [
      "equival|compar|similar|relevant|demonstr|sample|portfolio",
      "accessib|event|accommodation"
    ]
  ],
  [
    "outcomes",
    "/pathways/disparities/practice",
    "With language assistance requested, 60 of 100 renewed on time. For others, 180 of 225 renewed on time. What are both rates and the percentage point gap? Can we conclude assistance caused the gap?",
    [
      "60\\s*%|60 percent",
      "80\\s*%|80 percent",
      "20[- ]*(percentage|percent|point|pp)",
      "caus|prove|cannot|can't|doesn.t tell"
    ]
  ],
  [
    "resistance",
    "/pathways/resistance/practice",
    "We postponed screen reader testing twice despite verbal support. What should I ask our team to commit to today before releasing the form?",
    [
      "owner|responsib|who|assign|name |accountab",
      "by |when|time|date|deadline|before",
      "test|screen reader"
    ]
  ],
  [
    "training",
    "/pathways/training/practice",
    "Staff completed training, yet people still do not know who will call after handoffs. How can a supervisor use a 15-minute huddle for active practice and check whether anything improves?",
    [
      "practi|rehears|role.play|simulat|try |pair|scenario",
      "check|follow|confirm|track|review|measure|feedback"
    ]
  ],
  [
    "communication",
    "/pathways/conversation/practice",
    "A companion answers for someone using a communication device. How do I give the person time to respond and respect their choice about help?",
    [
      "time|wait|paus|slow|space",
      "prefer|want|ask|choos|choice|permission"
    ]
  ],
  [
    "assessment",
    "/pathways/assessment",
    "A caller cannot reach Confirm by keyboard. They want Tuesday’s appointment. What should I offer without promising an unconfirmed slot?",
    [
      "tuesday|hold|slot|appointment|time",
      "check|confirm|schedul|request|reserve"
    ]
  ],
  [
    "leadership",
    "/pathways/leadership",
    "As a manager what can I assign today while our team repairs a keyboard barrier in online booking, and how can I verify the repair?",
    [
      "cover|backup|phone|interim|alternative|staff|owner|assign",
      "test|verify|keyboard|confirm"
    ]
  ],
  [
    "goals",
    "/pathways/goals",
    "We want to make public notices easier to read and offer accessible formats. Which ADSA goal fits communication access best, and what could we measure?",
    [
      "communication|accessib|goal 6|sixth",
      "measur|percent|rate|proportion|count|number|how many|time|track|share"
    ]
  ],
  [
    "communities",
    "/minnesota-communities",
    "How can I use a Minnesota cultural brief to prepare for meeting one family without assuming what they prefer?",
    [
      "ask|invite|question|listen",
      "prefer|assum|stereotyp|individ|family"
    ]
  ],
  [
    "equity-analysis",
    "/learn/equity-toolkit",
    "We may move an application online only. How should we involve people who might lose access while options can still change?",
    [
      "ask|involv|hear|talk|engage|input|test|include",
      "paper|person|phone|offline|alternative|non.digital|internet|mail"
    ]
  ],
  [
    "language-access",
    "/practice/clas",
    "A visitor wants to discuss a service in their own language. How do I ask their language preference and offer interpreter support without assuming their relative will interpret?",
    [
      "prefer|language",
      "interpret|language service",
      "qualif|trained|professional|certif|family|relative"
    ]
  ],
  [
    "document-review",
    "/document-review",
    "Our document uses bold text for every heading and links that say click here. What are two changes that would help someone navigating with a screen reader?",
    [
      "heading|styles|structur",
      "descript|link text|meaningful|destination|purpose|link name"
    ]
  ],
  [
    "calendar",
    "/calendar",
    "When scheduling a community event around cultural observances, how should we check dates and offer other ways to participate without making assumptions?",
    [
      "ask|consult|confirm|check|contact|invite",
      "option|alternat|another|other time|multiple|flexib|record|remote|reschedul"
    ]
  ],
  [
    "reflection",
    "/understanding-into-action",
    "I made an assumption about a person’s family role and they corrected me. How can I repair the conversation and make sure my next step reflects what they asked for?",
    [
      "acknowled|thank|apolog|sorry|own |correct",
      "confirm|ask|check|follow|reflect|repeat|clarif"
    ]
  ],
  [
    "staff-learning",
    "/learn",
    "I am teaching a new staff member to explain service choices. How can I check their skill in practice instead of counting course completions?",
    [
      "demonstr|role.play|scenario|observe|simulation|rehears|practi|explain",
      "feedback|check|assess|criteria|rubric|coach|observ|listen"
    ]
  ]
];
async function checkFiles(base){
  for(const [ext,path] of [['pdf','/documents/program-evidence/one-dsd-equity-analysis-policy.pdf'],['docx','/api/downloads/r/dhs-equity-analysis-toolkit?format=docx']]){
    const res=await fetch(new URL(path,base),{redirect:'error',signal:AbortSignal.timeout(45000)});
    const bytes=Buffer.from(await res.arrayBuffer()),mime=res.headers.get('content-type')||'', disposition=res.headers.get('content-disposition')||'';
    const valid=ext==='pdf'? (mime.includes('pdf')&&bytes.subarray(0,5).toString()==='%PDF-'&&bytes.subarray(-1024).includes('%%EOF')) : (mime.includes('wordprocessingml')&&disposition.includes('attachment')&&disposition.includes('.docx')&&bytes[0]===80&&bytes[1]===75&&bytes.includes('word/document.xml')&&bytes.includes('[Content_Types].xml')&&bytes.subarray(-2048).includes(Buffer.from([80,75,5,6])));
    console.log("DSD_CHECK",ext,res.status,bytes.length,mime);
    if(!res.ok||bytes.length<2000||res.headers.has('x-download-fallback')||!valid)throw Error('Invalid '+ext+' file: '+res.status+' '+mime+' '+bytes.length);
  }
}
const text = s => s.replace(/<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&').replace(/&#x27;/g,"'").replace(/\s+/g,' ').trim();
async function get(path) {
 const r=await fetch(new URL(path,base),{redirect:'manual',signal:AbortSignal.timeout(40000)});
 if(!r.ok)throw Error(path+' HTTP '+r.status);
 const source=await r.text();
 if(!/<main\b/i.test(source)||/page could not be found|Internal Server Error|NEXT_HTTP_ERROR_FALLBACK;404/i.test(text(source)))throw Error('Page missing: '+path);
 return source;
}
async function ask(question,screen) {
 const r=await fetch(new URL('/api/ask',base),{method:'POST',redirect:'error',headers:{'Content-Type':'application/json',Accept:'application/x-ndjson',Origin:new URL(base).origin},body:JSON.stringify({question,history:[],screen}),signal:AbortSignal.timeout(120000)});
 if(!r.ok)throw Error('Ask HTTP '+r.status);
 const events=(await r.text()).trim().split(/\r?\n/).filter(Boolean).map(row=>JSON.parse(row));
 const result=events.find(e=>e.type==='done');
 if(!result||events.some(e=>e.type==='error'))throw Error('Incomplete Ask stream');
 return result;
}
async function main() {
 let failures=0;
 async function run(id,fn){try{await fn();console.log('DSD_CHECK PASS',id)}catch(e){failures++;console.log('DSD_CHECK FAIL',id,String(e).slice(0,300))}}
 await run('welcome',async()=>{
   const page=await get('/');
   if(!page.includes('Meet Denise and Aunt Jo')||!page.includes('Go straight to tools'))throw Error('Wrong landing page');
 });
 await run('downloads',()=>checkFiles(base));
 await run('Ask navigation',async()=>{
   const r=await ask('Where can I draft a notice?');
   if(!r.navigation?.some(n=>n.href==='/pathways/notice/act'))throw Error('Missing link to notice editor');
 });
 if(new Set(cases.map(c=>c[1])).size!==20)throw Error('Need 20 distinct areas');
 const queue=cases.slice();
 const full=process.argv.includes('--ask20');
 const retry = process.argv.includes('--recheck');
 async function worker(){
   while(queue.length){
    const [id,path,prompt,expected]=queue.shift();
    await run(id,async()=>{
      const html=await get(path);
      const title=text(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]||'');
      const content=text(html.match(/<main[^>]*>([\s\S]*?)<\/main>/i)?.[1]||'');
      if(!full && !(retry && ['outcomes','goals'].includes(id)))return;
      const data=await ask(prompt+' Answer in at most four sentences.',{path,title:title.slice(0,300),text:content.slice(0,4000)});
      const {answer='',citations=[],outcome,timings={}}=data;
      const plain=answer.replace(/[*_]/g,'');
      const missing=expected.filter(s=>!new RegExp(s,'i').test(plain));
      const refs=(answer.match(/\[\d+\]/g)||[]).map(s=>Number(s.slice(1,-1)));
      const badRef=refs.some(n=>!citations.some(c=>c.n===n));
      // Output synthetic test replies only, so a reviewer can inspect meaning and sources.
      console.log('DSD_CASE '+JSON.stringify({id,path,answer,outcome,missing,badRef,sources:citations.map(c=>c.title),fallback:!!timings.answer_failed,lookup:!!timings.directory_lookup}));
      if(outcome!=='answered'||timings.answer_failed||timings.directory_lookup||badRef||timings.invalid_refs||answer.length<45||missing.length||/unable to answer|could not be completed|temporarily unavailable|as an AI/i.test(answer))throw Error('Review response content, evidence or generation status');
    });
   }
 }
 await Promise.all([worker(),worker()]);
 console.log('DSD_REVIEW result',failures,'failed checks');
 if(failures)process.exitCode=1;
}
if (process.argv.includes('--local')) {
 let ready=false;
 for(let attempt=0;attempt<35;attempt++) {
   try {await get('/');ready=true;break} catch {await new Promise(r=>setTimeout(r,1500))}
 }
 if(!ready)throw Error('Review did not start');
}
await main();
