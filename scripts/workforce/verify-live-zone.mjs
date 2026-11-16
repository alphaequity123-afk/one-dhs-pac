import { createHash } from 'node:crypto';
const origin = new URL(process.argv[2]);
if (origin.protocol !== 'https:' || origin.username || origin.password || origin.pathname !== '/') throw Error('Use the agency HTTPS origin.');
for (const path of ['/one-dsd', '/practice', '/my-work', '/learn/water-we-swim-in/module-1', '/learn/water-we-swim-in/module-2']) {
  const response = await fetch(new URL(path, origin), { signal: AbortSignal.timeout(45000) });
  const html = await response.text();
  if (!response.ok || !html.includes('/dsd-static/_next/') || !html.includes('Agency location')) throw Error(`Division route failed: ${path} (${response.status})`);
  console.log(JSON.stringify({ path, status: response.status, divisionAssets: true, agencyNavigation: true }));
}
for (const [module, expected] of [
  ['01', 'b635fc252f7e75611e8eb8e78f9815b5ea83deec8fd538d58180b8d51b9eeead'],
  ['02', '3cf5825cad801058aa0ffb156b35b9ff7569ed5a44dc16d168ba19977ef5a2ab'],
]) {
  const response = await fetch(new URL(`/learning/water-we-swim-in/${module}/office-hero.webp`, origin), { signal: AbortSignal.timeout(30000) });
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!response.ok || createHash('sha256').update(bytes).digest('hex') !== expected) throw Error(`Office image mismatch: ${module}`);
  console.log(JSON.stringify({ module, approvedOfficeImage: true, bytes: bytes.length }));
}
for (const [suppliedOrigin, expected] of [[origin.origin, 400], ['https://untrusted.example', 403]]) {
  const response = await fetch(new URL('/dsd-api/ask', origin), {
    method: 'POST', headers: { origin: suppliedOrigin, 'content-type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(30000),
  });
  await response.body?.cancel();
  if (response.status !== expected) throw Error(`Division request provenance check failed: ${response.status}, expected ${expected}`);
  console.log(JSON.stringify({ agencyOrigin: suppliedOrigin === origin.origin, status: response.status }));
}
