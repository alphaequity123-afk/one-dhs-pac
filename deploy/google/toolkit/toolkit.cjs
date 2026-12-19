'use strict';
// Mounted after any existing Cloud Run media and navigation preloads.
// Only serve the public toolkit. Delegate all other requests to the current application.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const base = path.join(__dirname,'equity-analysis');
const site = fs.readFileSync(path.join(__dirname, 'unit'), 'utf8').trim();
if (!['dsd','dhs'].includes(site)) throw new Error('Missing toolkit unit');
const title = site === 'dsd' ? 'One DSD' : 'One DHS';
const prefix = '/learn/equity-toolkit';
const mime = {'.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.mp3':'audio/mpeg','.woff2':'font/woff2','.avif':'image/avif','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg'};
const standalone = fs.readFileSync(path.join(base,'index.html'),'utf8');
const integrated = standalone
 .replace('data-site="standalone"', 'data-site="'+site+'"')
 .replace('class="pac-brand" href="#home"', 'class="pac-brand" href="/" aria-label="'+title+' People, Access and Culture home"')
 .replace('<b>Equity Analysis Toolkit</b>', '<b>'+title+'</b>')
 .replace('<!-- app-links -->', '<a class="pac-work" href="/work" aria-label="Your work">Work</a><a class="pac-learn" href="/learn">Learn</a>')
 .replace('<!-- app-resources -->', '<a href="/learn/equity-toolkit/resources">Resources</a>')
 .replace('Public practice toolkit',title+' · Equity Analysis Toolkit')
 .replace('<a href="#evidence">Sources</a>', '<a href="#evidence">Sources</a><a href="/work">Your work</a><a href="/learn">Learn</a>');
function documentPage(req,res,body) {
 res.setHeader('Content-Type','text/html; charset=utf-8');
 res.setHeader('Content-Length', Buffer.byteLength(body));
 res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'");
 res.setHeader('Referrer-Policy','no-referrer');
 res.end(req.method==='HEAD'?undefined:body);
}
function asset(req,res,name) {
 const type = mime[path.extname(name)];
 if (!type || !/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.[a-zA-Z0-9]+$/.test(name)) {
  res.writeHead(404); res.end(); return;
 }
 const file = path.join(base,name);
 fs.stat(file,(error,stat)=>{
  if(error || !stat.isFile()){res.writeHead(404);res.end();return}
  const size = stat.size;
  let start=0,end=size-1;
  const match = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  res.setHeader('Accept-Ranges','bytes');
  if(match && (match[1] || match[2])){
   start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]));
   if(match[1] && match[2]) end=Math.min(end, Number(match[2]));
   if(start>=size || end<start){res.writeHead(416,{'Content-Range':'bytes */'+size});res.end();return}
   res.statusCode=206;
   res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size);
  }
  res.setHeader('Content-Type',type);
  res.setHeader('Content-Length',end-start+1);
  if(req.method==='HEAD'){res.end();return}
  const stream=fs.createReadStream(file,{start,end});
  stream.on('error',()=>res.destroy());
  res.on('close',()=>stream.destroy());
  stream.pipe(res);
 });
}
const previous = http.Server.prototype.emit;
http.Server.prototype.emit = function(event,req,res) {
 // On Google Cloud the trusted Kelly endpoint is part of the same One DSD service.
 // Preserve the original origin checks, stream, rate limits and Google identity.
 if(site==='dsd' && event==='request' && req.method==='POST' && req.url==='/api/toolkit-voice') {
  req.url='/api/ask/speak';
 }
 if(event==='request' && (req.method==='GET'||req.method==='HEAD')) {
  const route = req.url.split('?',1)[0];
  if(route===prefix+'/resources' || route===prefix+'/resources/'){
   req.url = prefix + req.url.slice(route.length);
  } else if(route===prefix || route===prefix+'/' || route==='/dhs-equity-analysis-toolkit/' || route==='/dhs-equity-analysis-toolkit' || route==='/dhs-equity-analysis-toolkit/index.html' || route.startsWith('/equity-analysis/')){
   res.setHeader('X-Content-Type-Options','nosniff');
   res.setHeader('Cache-Control','no-cache');
   if(route===prefix || route===prefix+'/') documentPage(req,res,integrated);
   else if(route.startsWith('/equity-analysis/') && route!=='/equity-analysis/index.html') asset(req,res,route.slice('/equity-analysis/'.length));
   else documentPage(req,res,standalone);
   return true;
  }
 }
 return previous.apply(this,arguments);
};
