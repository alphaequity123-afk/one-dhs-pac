/** Verify full public delivery and seek support against the accepted release bytes. */
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { mediaKey } from '../../lib/media/bucket.ts';

const [releasePath, originText, receiptPath] = process.argv.slice(2);
if (!releasePath || !originText || !receiptPath) throw Error('Usage: verify-release-live.mjs <release.json> <HTTPS origin> <receipt.json>');
const origin = new URL(originText);
if (origin.protocol !== 'https:' || origin.username || origin.password || origin.pathname !== '/' || origin.search || origin.hash) throw Error('Use a public HTTPS origin.');
const raw = readFileSync(releasePath), release = JSON.parse(raw);
if (release.review?.status !== 'accepted') throw Error('An accepted media release is required.');
const types = { mp4: /^video\/mp4/, mp3: /^audio\/mpeg/, png: /^image\/png/, vtt: /^text\/vtt/, txt: /^text\/plain/, json: /^application\/json/ };
const files = [];
for (const file of release.files) {
  if (!mediaKey(file.key.split('/'))) throw Error('Invalid media object key.');
  const url = new URL(`/media/${file.key}`, origin);
  const expectedType = types[file.key.split('.').at(-1)];
  if (/\.(mp4|mp3)$/.test(file.key)) {
    const range = await fetch(url, { headers: { Range: 'bytes=0-31' }, signal: AbortSignal.timeout(60000) });
    const contentRange = range.headers.get('content-range');
    await range.body?.cancel();
    if (range.status !== 206 || contentRange !== `bytes 0-31/${file.bytes}`) throw Error(`Seeking response differs: ${file.key}`);
  }
  const response = await fetch(url, { signal: AbortSignal.timeout(300000) });
  if (!response.ok || !response.body || !expectedType.test(response.headers.get('content-type') ?? '')) throw Error(`Public media unavailable: ${file.key}`);
  const digest = createHash('sha256'); let bytes = 0;
  for await (const chunk of response.body) { digest.update(chunk); bytes += chunk.length; }
  const sha256 = digest.digest('hex');
  if (bytes !== file.bytes || sha256 !== file.sha256) throw Error(`Public media bytes differ: ${file.key}`);
  files.push({ ...file, liveVerified: true });
  console.log(JSON.stringify({ key:file.key, bytes, liveVerified:true }));
}
writeFileSync(receiptPath, JSON.stringify({ verifiedAt:new Date().toISOString(), origin:origin.origin, sourceFingerprint:release.sourceFingerprint, releaseSha256:createHash('sha256').update(raw).digest('hex'), files },null,2)+'\n');
