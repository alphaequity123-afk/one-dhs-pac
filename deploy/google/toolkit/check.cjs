const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs');
require('./toolkit.cjs');
const unit=fs.readFileSync(__dirname+'/unit','utf8').trim();
const app=http.createServer((req,res)=>res.end('original:'+req.url));
app.listen(0,'127.0.0.1',async()=>{
 const url='http://127.0.0.1:'+app.address().port;
 try {
 const read=path=>fetch(url+path).then(res=>res.text());
 assert.equal(await read('/learn/equity-toolkit/resources?x=1'),'original:/learn/equity-toolkit?x=1');
 for(const p of ['/','/learn','/learn/equity-toolkit/practice','/api/ask/speak']) assert.equal(await read(p),'original:'+p);
 assert.ok((await read('/learn/equity-toolkit')).includes('data-site="'+unit+'"'));
 assert.ok((await read('/dhs-equity-analysis-toolkit/')).includes('data-site="standalone"'));
 const request=await fetch(url+'/api/toolkit-voice',{method:'POST',body:'{}'});
 assert.equal(await request.text(),unit==='dsd'?'original:/api/ask/speak':'original:/api/toolkit-voice');
 const file='/equity-analysis/media/lesson-1-narration.mp3';
 const part=await fetch(url+file,{headers:{Range:'bytes=20-39'}});
 assert.equal(part.status,206);assert.equal((await part.arrayBuffer()).byteLength,20);
 assert.equal((await fetch(url+file,{headers:{Range:'bytes=90000000-'}})).status,416);
 assert.equal((await fetch(url+'/equity-analysis/%2fetc')).status,404);
 console.log(unit,'OK');
 }finally {app.close()}
});
