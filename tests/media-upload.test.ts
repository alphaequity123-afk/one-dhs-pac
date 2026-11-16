import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';

it.each([false, true])('verifies uploads, resumes exact matches and refuses conflicts (multipart=%s)', async multipart => {
  const root = await mkdtemp(path.join(tmpdir(), 'one-dhs-upload-test-'));
  const objects = new Map<string, Buffer>();
  let writes = 0;
  const parts = new Map<number, Buffer>();
  const server = createServer(async (req, res) => {
    const url = new URL(req.url!, 'http://localhost');
    const key = url.pathname;
    if (req.method === 'POST' && url.searchParams.has('uploads')) {
      res.writeHead(200); res.end('<InitiateMultipartUploadResult><UploadId>fixture-upload</UploadId></InitiateMultipartUploadResult>'); return;
    }
    if (req.method === 'PUT' && url.searchParams.has('partNumber')) {
      const chunks: Buffer[] = []; for await (const chunk of req) chunks.push(Buffer.from(chunk));
      parts.set(Number(url.searchParams.get('partNumber')), Buffer.concat(chunks));
      res.writeHead(200, {etag:'"fixture-part"'}); res.end(); return;
    }
    if (req.method === 'POST' && url.searchParams.has('uploadId')) {
      if (req.headers['if-none-match'] !== '*') { res.writeHead(400); res.end(); return; }
      if (objects.has(key)) { res.writeHead(412); res.end(); return; }
      let xml=''; for await (const chunk of req) xml += chunk;
      if (!xml.includes('<ETag>"fixture-part"</ETag>')) { res.writeHead(400); res.end(); return; }
      objects.set(key,Buffer.concat([...parts].sort(([a],[b])=>a-b).map(([,body])=>body))); writes++;
      res.writeHead(200); res.end('<CompleteMultipartUploadResult/>'); return;
    }
    if (req.method === 'GET') {
      const body = objects.get(key);
      res.writeHead(body ? 200 : 404); res.end(body); return;
    }
    if (req.method === 'PUT') {
      if (req.headers['if-none-match'] !== '*') { res.writeHead(400); res.end(); return; }
      if (objects.has(key)) { res.writeHead(412); res.end(); return; }
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(Buffer.from(chunk));
      objects.set(key, Buffer.concat(chunks)); writes++; res.writeHead(200); res.end(); return;
    }
    res.writeHead(405); res.end();
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as { port: number }).port;
  const vars = { MEDIA_BUCKET_ENDPOINT:`http://127.0.0.1:${port}`, MEDIA_BUCKET_NAME:'test', MEDIA_BUCKET_ACCESS_KEY_ID:'fixture-id', MEDIA_BUCKET_SECRET_ACCESS_KEY:'fixture-secret', MEDIA_BUCKET_URL_STYLE:'path' };
  const run = () => new Promise<{code: number | null; output: string}>((resolve, reject) => {
    const child = spawn(process.execPath, ['scripts/media/upload-reviewed.mjs', path.join(root,'release.json'), root], {stdio:['pipe','pipe','pipe']});
    let output = ''; child.stdout.on('data', data => output += data); child.stderr.on('data', data => output += data);
    child.once('error',reject); child.once('close', code => resolve({code,output})); child.stdin.end(JSON.stringify(vars));
  });
  try {
    const names=['video.mp4','audio.mp3','poster.png','captions.vtt','transcript.txt','chapters.json'];
    await mkdir(path.join(root,'example/v1'),{recursive:true});
    const files=[];
    for(const name of names){
      const body=multipart && name==='video.mp4' ? Buffer.alloc(32*1024*1024+1,42) : Buffer.from(`fixture-${name}`); await writeFile(path.join(root,'example/v1',name),body);
      files.push({key:`example/v1/${name}`,bytes:body.length,sha256:createHash('sha256').update(body).digest('hex')});
    }
    await writeFile(path.join(root,'release.json'),JSON.stringify({review:{status:'accepted'},sourceFingerprint:'a'.repeat(64),files}));
    expect((await run()).code).toBe(0); expect(writes).toBe(6);
    expect(parts.size).toBe(multipart ? 2 : 0);
    const receipt=JSON.parse(await readFile(path.join(root,'bucket-upload-receipt.json'),'utf8'));
    expect(receipt.files.every((f: {verified:boolean})=>f.verified)).toBe(true);
    expect((await run()).code).toBe(0); expect(writes).toBe(6);
    objects.set('/test/example/v1/video.mp4',Buffer.from('other approved recording'));
    const conflict=await run(); expect(conflict.code).not.toBe(0); expect(conflict.output).toContain('Existing object differs'); expect(writes).toBe(6);
    expect(conflict.output).not.toContain('fixture-secret');
    await writeFile(path.join(root,'example/v1/audio.mp3'),'changed locally');
    const stale=await run(); expect(stale.code).not.toBe(0); expect(stale.output).toContain('Local release identity differs'); expect(writes).toBe(6);
  } finally {
    await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
    if(path.dirname(path.resolve(root)) !== path.resolve(tmpdir()) || !path.basename(root).startsWith('one-dhs-upload-test-')) throw Error('Unexpected fixture path');
    await rm(root,{recursive:true,force:true});
  }
}, 30000);
