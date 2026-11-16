import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync, gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { bookReadingBody } from '../../lib/kb/book-reading.ts';
import { applySourceRevisions } from '../../lib/kb/source-editorial.ts';
const source = process.argv[2];
if (!source) throw Error('Supply the canonical DSD reading-collection.json path.');
const root = new URL('../../', import.meta.url);
const raw = readFileSync(source);
const readings = JSON.parse(raw);
const exported = gunzipSync(readFileSync(new URL('data/kb/source/one-dsd-export.jsonl.gz', root))).toString().split('\n').filter(Boolean).map(JSON.parse);
const revisions = JSON.parse(readFileSync(new URL('data/editorial/source-field-revisions.json', root))).entries;
const byId = new Map(applySourceRevisions(exported, revisions).map(row => [row.id, row]));
const hash = value => createHash('sha256').update(value).digest('hex');
const entries = readings.map(reading => {
  const legacyId = `program-reading-${reading.id}`;
  const doc = byId.get(legacyId);
  if (!doc || doc.href !== `/learn/readings/${reading.id}` || doc.title !== reading.title) throw Error(`Reading identity requires reconciliation: ${reading.id}`);
  const body = bookReadingBody(reading);
  for (const change of revisions.find(entry => entry.legacyId === legacyId)?.changes ?? []) {
    if (!body.includes(change.after)) throw Error(`Canonical reading does not retain the accepted field correction: ${reading.id}`);
  }
  return { legacyId, href: doc.href, sourceSha256: hash(doc.text ?? ''), canonicalSha256: hash(JSON.stringify(reading)), body };
});
if (new Set(entries.map(entry => entry.legacyId)).size !== entries.length) throw Error('Duplicate reading identity.');
const bundle = { schemaVersion: 1, sourceFile: 'lib/content/reading-collection.json', sourceFileSha256: hash(raw), editorialAcceptanceInferred: false, entries };
writeFileSync(new URL('data/kb/source/book-reading.json.gz', root), gzipSync(JSON.stringify(bundle), { level: 9 }));
console.log(JSON.stringify({ restoredFullReadings: entries.length, editorialAcceptanceInferred: false }));
