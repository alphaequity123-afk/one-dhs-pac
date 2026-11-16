/** Freeze the reviewed role introductions without changing cast or the selected voices. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const hash = text => createHash('sha256').update(text).digest('hex');
const voices = { C1: 'host2', C2: 'host1', C3: 'host1', C4: 'host2', C5: 'host1', C6: 'host2', C7: 'host2', C8: 'host1' };
const turns = [], introductions = [], sources = [];
for (const id of ['cultural-humility', 'psychological-safety']) {
  const source = readFileSync(`data/trainings/built/${id}.json`);
  const training = JSON.parse(source);
  const reviewPath = `data/editorial/reviews/${id}-supporting-material-review.json`;
  const review = readFileSync(reviewPath);
  assert.ok(JSON.parse(review).reviewedScope.includes('all eleven version introductions'));
  assert.equal(training.simulations.length, 11);
  sources.push({ course: id, sourceSha256: hash(source), reviewPath, reviewSha256: hash(review) });
  for (const sim of training.simulations) {
    assert.ok(/\bI\b/.test(sim.intro), `Introduction must use the assigned facilitator's first person: ${id}/${sim.version}`);
    assert.ok(voices[sim.intro_by]);
    const index = 501 + turns.length;
    turns.push({ index, host: voices[sim.intro_by], text: sim.intro });
    introductions.push({ index, course: id, version: sim.version, figure: sim.intro_by, title: sim.title,
      textSha256: hash(sim.intro), portraitSha256: hash(readFileSync(`public/images/learning-guides/${sim.intro_by}.png`)) });
  }
}
const target = 'output/training-production/role-introductions/reviewed-dialogue.json';
assert.ok(!existsSync(target), 'Preserve the existing frozen introduction plan.');
mkdirSync('output/training-production/role-introductions', { recursive: true });
writeFileSync(target, JSON.stringify({ title: 'One DHS course introductions', totalTurns: turns.length, sources, turns, introductions }, null, 2) + '\n');
console.log(JSON.stringify({ target, turns: turns.length, words: turns.reduce((n,t) => n + t.text.split(/\s+/).length, 0) }));
