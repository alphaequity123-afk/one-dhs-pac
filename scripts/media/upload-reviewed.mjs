/** Upload an accepted six-file media release and verify every object by reading it back.
 * Pipe Railway web variables to stdin; credentials are never printed or written to disk.
 * Existing objects must match exactly. New versions use conditional writes.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash, createHmac} from 'node:crypto';
import os from 'node:os';
import { mediaKey } from '../../lib/media/bucket.ts';
import {spawnSync} from 'node:child_process';

const [releasePath, sourcePath] = process.argv.slice(2);
if (!releasePath || !sourcePath) throw Error('Usage: upload-reviewed.mjs <accepted-release.json> <media root>; Railway web variables arrive on stdin.');
const releaseBytes = await fs.readFile(releasePath);
const release = JSON.parse(releaseBytes);
const releaseSha256 = createHash('sha256').update(releaseBytes).digest('hex');
if (release.review?.status !== 'accepted' || !/^[a-f0-9]{64}$/.test(release.sourceFingerprint ?? '')) throw Error('A source-bound accepted release is required.');
const SRC = path.resolve(sourcePath);
const FILES = ['video.mp4', 'audio.mp3', 'poster.png', 'captions.vtt', 'transcript.txt', 'chapters.json'];
const seen = new Set(), groups = new Map();
for (const file of release.files ?? []) {
  if (!mediaKey(file.key.split('/')) || seen.has(file.key) || !/^[a-f0-9]{64}$/.test(file.sha256) || !Number.isSafeInteger(file.bytes) || file.bytes <= 0) throw Error('Invalid release file identity.');
  seen.add(file.key);
  const group = file.key.split('/').slice(0, 2).join('/');
  groups.set(group, [...(groups.get(group) ?? []), file.key.split('/').at(-1)]);
}
if (!groups.size || [...groups.values()].some(names => names.length !== 6 || FILES.some(name => !names.includes(name)))) throw Error('Each media version requires all six companions.');
let input = ''; for await (const chunk of process.stdin) input += chunk;
const vars = JSON.parse(input); input = '';
const TYPES = {mp4: 'video/mp4', mp3: 'audio/mpeg', png: 'image/png', vtt: 'text/vtt', txt: 'text/plain; charset=utf-8', json: 'application/json'};
const c = {endpoint: vars.MEDIA_BUCKET_ENDPOINT, bucket: vars.MEDIA_BUCKET_NAME, region: vars.MEDIA_BUCKET_REGION || 'auto',
  id: vars.MEDIA_BUCKET_ACCESS_KEY_ID, secret: vars.MEDIA_BUCKET_SECRET_ACCESS_KEY, pathStyle: vars.MEDIA_BUCKET_URL_STYLE === 'path'};
if (!c.endpoint || !c.bucket || !c.id || !c.secret) throw Error('bucket credentials are not in the environment');
const HERE = await fs.mkdtemp(path.join(os.tmpdir(), 'one-dhs-media-'));
const sha = b => createHash('sha256').update(b).digest('hex');
const hmac = (k, v) => createHmac('sha256', k).update(v).digest();
const enc = s => encodeURIComponent(s).replace(/[!'()*]/g, ch => '%' + ch.charCodeAt(0).toString(16).toUpperCase());

function request(key, method, payloadHash, query = {}, extra = {}) {
  const u = new URL(c.endpoint);
  const p = key.split('/').map(enc).join('/');
  if (c.pathStyle) u.pathname = `/${c.bucket}/${p}`; else { u.hostname = `${c.bucket}.${u.hostname}`; u.pathname = `/${p}`; }
  const qs = Object.keys(query).sort().map(k => `${enc(k)}=${enc(query[k])}`).join('&');
  u.search = qs;
  const stamp = new Date().toISOString().replace(/[:-]|\.\d{3}/g, ''), day = stamp.slice(0, 8), scope = `${day}/${c.region}/s3/aws4_request`;
  const headers = {host: u.host, 'x-amz-content-sha256': payloadHash, 'x-amz-date': stamp, ...extra};
  const names = Object.keys(headers).sort();
  const canonical = `${method}\n${u.pathname}\n${qs}\n` + names.map(k => `${k}:${headers[k]}\n`).join('') + `\n${names.join(';')}\n${payloadHash}`;
  const key2 = hmac(hmac(hmac(hmac('AWS4' + c.secret, day), c.region), 's3'), 'aws4_request');
  const sig = createHmac('sha256', key2).update(`AWS4-HMAC-SHA256\n${stamp}\n${scope}\n${sha(canonical)}`).digest('hex');
  headers.authorization = `AWS4-HMAC-SHA256 Credential=${c.id}/${scope}, SignedHeaders=${names.join(';')}, Signature=${sig}`;
  delete headers.host;
  return {url: u.href, headers};
}

async function call(key, method, body, query, extra, label) {
  const payload = body ?? Buffer.alloc(0);
  const tmp = path.join(HERE, 'tmp-part.bin'), hdr = path.join(HERE, 'tmp-headers.txt'), out = path.join(HERE, 'tmp-out.txt');
  await fs.writeFile(tmp, payload);
  for (let attempt = 1; ; attempt++) {
    const {url, headers} = request(key, method, sha(payload), query, extra);
    const args = ['-sS', '-X', method, '--max-time', '900', '-H', 'Expect:', '-D', hdr, '-o', out, '-w', '%{http_code}',
      ...Object.entries(headers).flatMap(([k, v]) => ['-H', `${k}: ${v}`]),
      ...(payload.length ? ['--data-binary', '@' + tmp] : ['-H', 'Content-Length: 0']), url];
    const res = spawnSync(process.platform === 'win32' ? 'curl.exe' : 'curl', args, {encoding: 'utf8'});
    const code = Number(res.stdout);
    const text = await fs.readFile(out, 'utf8').catch(() => '');
    if (code >= 200 && code < 300) {
      const etag = /^etag:\s*(.+)$/im.exec(await fs.readFile(hdr, 'utf8'))?.[1]?.trim();
      await fs.rm(tmp, {force: true});
      return {etag, text};
    }
    if (code === 412 || attempt >= 4) throw Error(`${label}: HTTP ${code || 'none'}; response and signed credentials are not logged.`);
    await new Promise(r => setTimeout(r, 3000 * attempt));
  }
}

const PART = 32 * 1024 * 1024;
async function put(key, body, type) {
  const extra = {'content-type': type};
  if (body.length <= PART) return call(key, 'PUT', body, {}, {...extra, 'if-none-match': '*'}, 'upload');
  const {text} = await call(key, 'POST', null, {uploads: ''}, extra, 'start multipart');
  const uploadId = /<UploadId>([^<]+)<\/UploadId>/.exec(text)?.[1];
  if (!uploadId) throw Error('no upload id');
  const parts = [];
  try {
    for (let n = 1, off = 0; off < body.length; n++, off += PART) {
      const {etag} = await call(key, 'PUT', body.subarray(off, off + PART), {partNumber: String(n), uploadId}, {}, `part ${n}`);
      if (!etag || /[<&]/.test(etag)) throw Error('Invalid multipart part receipt');
      parts.push(`<Part><PartNumber>${n}</PartNumber><ETag>${etag}</ETag></Part>`);
    }
    const completed = await call(key, 'POST', Buffer.from(`<CompleteMultipartUpload>${parts.join('')}</CompleteMultipartUpload>`), {uploadId}, {'if-none-match': '*'}, 'complete');
    if (/<Error\b/.test(completed.text)) throw Error('Multipart completion failed');
  } catch (e) {
    await call(key, 'DELETE', null, {uploadId}, {}, 'abort').catch(() => {});
    throw e;
  }
}

async function readBack(key) {
  const {url, headers} = request(key, 'GET', sha(''));
  const out = path.join(HERE, 'tmp-readback.bin');
  const res = spawnSync(process.platform === 'win32' ? 'curl.exe' : 'curl', ['-sS', '--max-time', '120', '-o', out, '-w', '%{http_code}', ...Object.entries(headers).flatMap(([k, v]) => ['-H', `${k}: ${v}`]), url], {encoding: 'utf8'});
  if (res.stdout === '404') { await fs.rm(out, {force:true}); return null; }
  if (res.stdout !== '200') throw Error(`read-back ${key}: HTTP ${res.stdout}`);
  const digest = sha(await fs.readFile(out));
  await fs.rm(out, {force: true});
  return digest;
}

const receipt = [];
try {
  // Validate the entire local release before the first external write.
  for (const file of release.files) {
    const body = await fs.readFile(path.join(SRC, ...file.key.split('/')));
    if (body.length !== file.bytes || sha(body) !== file.sha256) throw Error(`Local release identity differs: ${file.key}`);
  }
  for (const file of release.files) {
    const existing = await readBack(file.key);
    if (existing && existing !== file.sha256) throw Error(`Existing object differs; select a new version: ${file.key}`);
    if (!existing) {
      const body = await fs.readFile(path.join(SRC, ...file.key.split('/')));
      if (body.length !== file.bytes || sha(body) !== file.sha256) throw Error(`Local file changed before upload: ${file.key}`);
      await put(file.key, body, TYPES[file.key.split('.').pop()]);
      if (await readBack(file.key) !== file.sha256) throw Error(`Read-back differs: ${file.key}`);
    }
    receipt.push({...file, verified: true, uploaded: !existing});
    await fs.writeFile(path.join(SRC, 'bucket-upload-receipt.json'), JSON.stringify({at:new Date().toISOString(), sourceFingerprint:release.sourceFingerprint, releaseSha256, files:receipt}, null, 2)+'\n');
    console.log(JSON.stringify({key:file.key, bytes:file.bytes, verified:true, uploaded:!existing}));
  }
} finally {
  if (path.dirname(path.resolve(HERE)) !== path.resolve(os.tmpdir()) || !path.basename(HERE).startsWith('one-dhs-media-')) throw Error('Unexpected temporary directory');
  await fs.rm(HERE, {recursive:true, force:true});
}

