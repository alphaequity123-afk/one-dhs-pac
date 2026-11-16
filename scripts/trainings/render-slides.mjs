/** Render code-authored 4K teaching slides around unchanged approved cast assets. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
const id = process.argv[2];
assert.ok(['cultural-humility', 'psychological-safety'].includes(id));
const root = `output/training-production/${id}`;
const plan = JSON.parse(readFileSync(`${root}/reviewed-core-dialogue.json`, 'utf8'));
const training = JSON.parse(readFileSync(`data/trainings/built/${id}.json`, 'utf8'));
mkdirSync(`${root}/slides`, { recursive: true });
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
// Conservative width bound for Arial at these sizes. Reject overflow rather than shrink individual slides.
function wrap(text, max) {
  const lines = []; let line = '';
  for (const word of text.split(/\s+/)) {
    if (`${line} ${word}`.trim().length > max && line) { lines.push(line); line = word; }
    else line = `${line} ${word}`.trim();
  }
  if (line) lines.push(line);
  // Avoid a single short word stranded at the end of a heading or point.
  if (lines.length > 1) {
    while (lines.at(-1).length < 14) {
      const previous = lines.at(-2).split(' ');
      if (previous.length < 2) break;
      const word = previous.at(-1);
      if (`${word} ${lines.at(-1)}`.length > max || previous.slice(0,-1).join(' ').length < 14) break;
      lines[lines.length - 1] = `${previous.pop()} ${lines.at(-1)}`;
      lines[lines.length - 2] = previous.join(' ');
    }
  }
  return lines;
}
const report = [];
for (const scene of plan.sceneMap) {
  const segment = training.segments.find(s => s.id === scene.segment);
  const title = segment?.title ?? 'Bring it into your work';
  const titleLines = wrap(title, 35);
  const portrait = readFileSync(`public/images/learning-guides/${scene.figure}.png`);
  const image = `data:image/png;base64,${portrait.toString('base64')}`;
  let y = 435;
  const heading = titleLines.map(line => { const tag = `<text x="200" y="${y}" font-size="106" font-weight="600">${esc(line)}</text>`; y += 128; return tag; }).join('');
  y += 100;
  const points = scene.on_screen.map((point, index) => {
    const lines = wrap(point, 53);
    let out = `<circle cx="212" cy="${y-21}" r="10" fill="#318365"/>`;
    for (const line of lines) { out += `<text x="260" y="${y}" font-size="62" fill="#263d4b">${esc(line)}</text>`; y += 86; }
    y += 52;
    return `<g id="point-${index + 1}">${out}</g>`;
  }).join('');
  assert.ok(y <= 1870, `Slide exceeds text area: ${scene.id} (${y})`);
  const segmentNumber = segment ? training.segments.indexOf(segment) + 1 : 6;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="3840" height="2160" viewBox="0 0 3840 2160">
    <rect width="3840" height="2160" fill="white"/>
    <g font-family="Arial, sans-serif" fill="#102a43">
      <text x="200" y="170" font-size="38" letter-spacing="3" fill="#3e5968">PEOPLE, ACCESS AND CULTURE</text>
      <text x="3640" y="170" text-anchor="end" font-size="38" fill="#3e5968">${esc(plan.title)}</text>
      ${heading}${points}
      <image x="2720" y="360" width="850" height="1510" preserveAspectRatio="xMidYMax meet" xlink:href="${image}"/>
      <path d="M200 1980H3640" stroke="#d7dfdf" stroke-width="2"/>
      <text x="200" y="2042" font-size="32" fill="#49616d">${esc(plan.title)}</text>
      <text x="3640" y="2042" text-anchor="end" font-size="32" fill="#49616d">${scene.segment === 'closing' ? 'Closing' : `Section ${segmentNumber} of 6`}</text>
    </g><rect y="2148" height="12" width="${3840*scene.index/plan.totalTurns}" fill="#318365"/>
  </svg>`;
  const stem = `${root}/slides/${String(scene.index).padStart(4,'0')}`;
  writeFileSync(`${stem}.svg`, svg);
  await sharp(Buffer.from(svg)).png().toFile(`${stem}.png`);
  for (let visible = 1; visible <= scene.on_screen.length; visible++) {
    let frame = svg;
    for (let point = visible + 1; point <= scene.on_screen.length; point++) {
      frame = frame.replace(`<g id="point-${point}">`, `<g id="point-${point}" visibility="hidden">`);
    }
    await sharp(Buffer.from(frame)).png().toFile(`${stem}-points-${visible}.png`);
  }
  report.push({ scene: scene.id, figure: scene.figure, dimensions: [3840,2160], textBottom: y,
    portraitSha256: createHash('sha256').update(portrait).digest('hex'),
    frameSha256: createHash('sha256').update(readFileSync(`${stem}.png`)).digest('hex'),
    progressiveFrames: scene.on_screen.length });
}
writeFileSync(`${root}/slide-layout-report.json`, JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({ id, slides: report.length, dimensions: [3840,2160], review: 'Visual inspection required before video assembly.' }));
