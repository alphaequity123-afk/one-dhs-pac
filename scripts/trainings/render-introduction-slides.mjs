/** Render 4K role-introduction frames from the frozen script and approved cast. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { JOB_FAMILIES } from '../../lib/workforce/matrix.ts';
const root='output/training-production/role-introductions';
const plan=JSON.parse(readFileSync(`${root}/reviewed-dialogue.json`,'utf8'));
const hash=value=>createHash('sha256').update(value).digest('hex');
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const wrap=(text,max)=>{const result=[];let line='';for(const word of text.split(/\s+/)){if((line+' '+word).trim().length>max&&line){result.push(line);line=word;}else line=(line+' '+word).trim();}if(line)result.push(line);return result;};
mkdirSync(`${root}/slides`,{recursive:true});
const report=[];
for(const intro of plan.introductions){
 const training=JSON.parse(readFileSync(`data/trainings/built/${intro.course}.json`,'utf8'));
 const simulation=training.simulations.find(sim=>sim.version===intro.version);
 const turn=plan.turns.find(row=>row.index===intro.index);
 assert.equal(simulation.intro,turn.text);assert.equal(hash(turn.text),intro.textSha256);
 assert.equal(simulation.intro_by,intro.figure);assert.equal(simulation.title,intro.title);
 const portrait=readFileSync(`public/images/learning-guides/${intro.figure}.png`);
 assert.equal(hash(portrait),intro.portraitSha256);
 const family=intro.version==='all-staff'?'All staff':JOB_FAMILIES.find(f=>f.id===intro.version)?.title;
 assert.ok(family);
 let y=450;
 const title=wrap(family,35).map(line=>{const element=`<text x="200" y="${y}" font-size="106" font-weight="600">${escape(line)}</text>`;y+=128;return element;}).join('');
 y+=130;
 const context=wrap(intro.title,52).map(line=>{const element=`<text x="200" y="${y}" font-size="64" fill="#263d4b">${escape(line)}</text>`;y+=90;return element;}).join('');
 assert.ok(y<1820);
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="3840" height="2160" viewBox="0 0 3840 2160"><rect width="3840" height="2160" fill="white"/><g font-family="Arial, sans-serif" fill="#102a43"><text x="200" y="170" font-size="38" letter-spacing="3" fill="#3e5968">PEOPLE, ACCESS AND CULTURE</text><text x="3640" y="170" text-anchor="end" font-size="38" fill="#3e5968">${escape(training.title)}</text>${title}${context}<image x="2720" y="360" width="850" height="1510" preserveAspectRatio="xMidYMax meet" xlink:href="data:image/png;base64,${portrait.toString('base64')}"/><path d="M200 1980H3640" stroke="#d7dfdf" stroke-width="2"/><text x="200" y="2042" font-size="32" fill="#49616d">About this version</text></g></svg>`;
 const stem=`${root}/slides/${intro.index}`;
 writeFileSync(`${stem}.svg`,svg);await sharp(Buffer.from(svg)).png().toFile(`${stem}.png`);
 report.push({index:intro.index,course:intro.course,version:intro.version,figure:intro.figure,textSha256:intro.textSha256,portraitSha256:intro.portraitSha256,frameSha256:hash(readFileSync(`${stem}.png`)),dimensions:[3840,2160],textBottom:y});
}
writeFileSync(`${root}/slide-layout-report.json`,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({frames:report.length,dimensions:[3840,2160],publicationApproved:false}));
