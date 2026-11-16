/** Freeze reviewed shared narration, cast and text hashes before selected-voice synthesis. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname } from 'node:path';
const id = process.argv[2];
assert.ok(['cultural-humility', 'psychological-safety'].includes(id), 'Choose a reviewed training.');
const source = readFileSync(`data/trainings/built/${id}.json`);
const training = JSON.parse(source);
const review = JSON.parse(readFileSync(`data/editorial/reviews/${id}-narration-review.json`, 'utf8'));
assert.equal(review.status, 'accepted_narration_revision');
const hash = text => createHash('sha256').update(text).digest('hex');
const scenes = training.segments.flatMap(segment => segment.scenes.map(scene => ({ ...scene, segment: segment.id, segmentTitle: segment.title })));
scenes.push({ ...training.closing, segment: 'closing', segmentTitle: 'Bring it into your work' });
const voices = { C1: 'host2', C2: 'host1', C3: 'host1', C4: 'host2', C5: 'host1', C6: 'host2', C7: 'host2', C8: 'host1' };
assert.equal(review.changes.length, scenes.length);
for (const scene of scenes) {
  assert.equal(review.changes.find(change => change.scene === scene.id)?.after, scene.narration, `Unreviewed narration: ${scene.id}`);
  assert.ok(voices[scene.figure], `Unknown cast: ${scene.figure}`);
}
const data = {
  title: training.title, sourceSha256: hash(source), totalTurns: scenes.length,
  turns: scenes.map((scene, i) => ({ index: i + 1, host: voices[scene.figure], text: scene.narration })),
  sceneMap: scenes.map((scene, i) => ({ index: i + 1, id: scene.id, segment: scene.segment, segmentTitle: scene.segmentTitle,
    figure: scene.figure, on_screen: scene.on_screen, textSha256: hash(scene.narration) })),
};
const destination = `output/training-production/${id}/reviewed-core-dialogue.json`;
assert.ok(!existsSync(destination), 'A frozen recording plan already exists; preserve its bound audio before preparing a new revision.');
mkdirSync(dirname(destination), { recursive: true });
writeFileSync(destination, JSON.stringify(data, null, 2) + '\n');
console.log(JSON.stringify({ destination, scenes: scenes.length, words: data.turns.reduce((n,t) => n + t.text.split(/\s+/).length, 0) }));
