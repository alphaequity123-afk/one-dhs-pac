import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { spawn } from 'node:child_process';
import ts from 'typescript';

const files = { 'package.json': '{"type":"module"}' };
for (const name of ['lib/db.ts', 'lib/ask/openai.ts', 'lib/kb/resources.ts', 'lib/kb/reindex.ts', 'lib/kb/chunk.ts', 'lib/kb/text.ts', 'scripts/workforce/owner-workflow-audit.ts']) {
  // Compile the exact checked-in functions for standalone Node, without Next's
  // server-only boundary marker. No auth shortcut or production route is added.
  let source = ts.transpileModule(readFileSync(name, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
  source = source.replace(/import "server-only";\s*/g, '').replace(/"@\/lib\/db"/g, '"../db.js"').replace(/"@\/lib\/ask\/openai"/g, '"../ask/openai.js"').replace(/"\.\/reindex"/g, '"./reindex.js"').replace(/\.ts"/g, '.js"');
  files[name.replace(/\.ts$/, '.js')] = source;
}
const remote = `
const fs=require('node:fs'),zlib=require('node:zlib'),cp=require('node:child_process');
(async()=>{
 let input='';for await(const c of process.stdin)input+=c;
 const files=JSON.parse(zlib.gunzipSync(Buffer.from(input.trim(),'base64')));
 const root='/tmp/one-dhs-owner-workflow-20261116';fs.mkdirSync(root,{recursive:true});
 for(const [name,body] of Object.entries(files)){if(name.includes('..')||name.startsWith('/'))throw Error('Invalid path');const p=root+'/'+name;fs.mkdirSync(require('node:path').dirname(p),{recursive:true});fs.writeFileSync(p,body);}
 if(!fs.existsSync(root+'/node_modules'))fs.symlinkSync('/app/node_modules',root+'/node_modules','dir');
 const url=new URL(process.env.DATABASE_URL);url.pathname='/pac_integration_20261116';
 const result=cp.spawnSync(process.execPath,['scripts/workforce/owner-workflow-audit.js'],{cwd:root,env:{...process.env,DATABASE_URL:url.href,OPENAI_API_KEY:''},stdio:'inherit'});process.exitCode=result.status??1;
})().catch(e=>{console.error(e.message);process.exitCode=1});`;
const child=spawn(process.argv[2]||'railway',['ssh','-p','08cc23b9-032e-4137-aac9-c9c6cc6b23f6','-e','production','-s','web','--','node','-e',`eval(Buffer.from('${Buffer.from(remote).toString('base64')}','base64').toString())`],{stdio:['pipe','inherit','inherit'],windowsHide:true});
child.stdin.end(gzipSync(JSON.stringify(files)).toString('base64'));
child.on('error',e=>{console.error(e.message);process.exitCode=1});
child.on('exit',code=>{process.exitCode=code??1});
