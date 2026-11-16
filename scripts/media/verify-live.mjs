import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const origin = new URL(process.argv[2]);
if (origin.protocol !== 'https:' || origin.username || origin.password || origin.pathname !== '/') throw Error('Use a public HTTPS origin.');
const manifest = JSON.parse(readFileSync(new URL('../../data/media/assertive-communication.json', import.meta.url)));
const release = JSON.parse(readFileSync(new URL('../../data/media/releases/assertive-communication-v3.json', import.meta.url)));
for (const part of manifest.parts.filter(part => part.ready)) {
  for (const field of ['video', 'audio', 'captions', 'transcript', 'poster']) {
    const response = await fetch(new URL(part[field], origin), { headers: { range: 'bytes=0-31' }, signal: AbortSignal.timeout(30000) });
    const type = response.headers.get('content-type') || '';
    const expected = { video: /^video\//, audio: /^audio\//, captions: /text\/vtt/, transcript: /text\/plain/, poster: /^image\// }[field];
    await response.body?.cancel();
    if (![200, 206].includes(response.status) || !expected.test(type)) throw Error(`Unavailable media: part ${part.part} ${field} (${response.status}, ${type})`);
    console.log(JSON.stringify({ part: part.part, field, status: response.status, type }));
  }
}
for (const file of release.files.filter(file => /\/(transcript\.txt|chapters\.json|captions\.vtt)$/.test(file.key))) {
  const response = await fetch(new URL(`/media/${file.key}`, origin), { signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw Error('Approved companion file unavailable.');
  const digest = createHash('sha256').update(Buffer.from(await response.arrayBuffer())).digest('hex');
  if (digest !== file.sha256) throw Error(`Approved companion file mismatch: ${file.key}`);
  console.log(JSON.stringify({ approvedCompanion: file.key.split('/').at(-1), hashMatches: true }));
}
