// Import the owner's DHS Equity Analysis Toolkit player into public/equity-toolkit-player (owner decision, 2026-12-20:
// the player replaces the earlier interactive toolkit at /learn/equity-toolkit).
// Usage: node scripts/toolkit/import-player.mjs <folder holding the player's index.html, scripts, images, media and people>
// The player's content, structure and behavior are kept as written. The changes are the ones needed to serve it from
// the app's own address (media, image and people paths become absolute, and the hosting provider's injected script is
// left out), the two additions noted below, the removal of its icons under the owner's no-icons rule (further down),
// and the owner's decisions of 2026-12-22 for the course: its wording, its re-recorded narration and the removal of
// the standing figures (each marked "Owner, 2026-12-22" below).
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const source = process.argv[2];
if (!source) throw new Error("Give the folder that holds the player.");
const target = join(process.cwd(), "public/equity-toolkit-player");
const base = "/equity-toolkit-player/";
const sha256 = value => createHash("sha256").update(value).digest("hex");
// Owner, 2026-12-22: recordings made again here because the owner's wording (below) changed the words they speak. The
// player's own copy says the earlier words, so each recording listed is read from this application before the folder
// is emptied and put back afterwards. `words` is the fingerprint of the transcript that was recorded: if the player's
// words for that lesson change again, the import stops until the lesson is recorded again (docs/KELLY-READINGS.md).
const RERECORDED = [
  { lesson: 10, clip: "narration", file: "lesson-10-narration.mp3", seconds: 33, sha256: "d8b89605f9807bf31d6fea99eeaa4ee02243f1ac9744b1b898d9c33b85b59d60", words: "6c1771e47bb609a9d965597b4c4fd3b0ba739e3d8ec9c907fab0400081dacb3d" },
];
const recorded = RERECORDED.map(item => {
  const bytes = readFileSync(join(target, "media", item.file));
  if (sha256(bytes) !== item.sha256) throw new Error(`${item.file} is not the recording this import expects. Nothing was changed.`);
  return bytes;
});
rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
for (const folder of ["images", "media", "people"]) cpSync(join(source, folder), join(target, folder), { recursive: true });
for (const file of ["sans.woff2", "logo-3x.webp", "briefs.js", "readings.js", "topics.js"]) cpSync(join(source, file), join(target, file));
RERECORDED.forEach((item, index) => writeFileSync(join(target, "media", item.file), recorded[index]));
// Owner, 2026-12-22: the same wording in the one reading that had it (the brief for Deaf, DeafBlind and hard of hearing
// Minnesotans, "Who to involve"). The readings are text only; no recording says these words.
{
  const readings = readFileSync(join(target, "readings.js"), "utf8");
  const find = "Equity Director or administration steward.";
  if (readings.split(find).length !== 2) throw new Error(`Expected 1 of ${find} in readings.js. The player changed; review this script.`);
  writeFileSync(join(target, "readings.js"), readings.replace(find, "Equity professional or administration steward."));
}
// Owner, 2026-12-22: no standing figures of people beside the lines of the team example. The player's seven figure
// pictures are left out; the lesson photographs and the cover stay. The drawing and the course data follow below.
const FIGURES = ["C1.webp", "C2.webp", "C4.webp", "C5.webp", "C6.webp", "C7.webp", "C8.webp"];
const figures = readdirSync(join(target, "images")).filter(name => /^C\d+\.webp$/.test(name)).sort();
if (figures.join() !== FIGURES.join()) throw new Error(`Expected the figure pictures ${FIGURES.join(", ")}, found ${figures.join(", ")}. The player changed; review this script.`);
for (const name of figures) rmSync(join(target, "images", name));

const count = (text, find) => text.split(find).length - 1;
const swap = (text, find, replacement, expected) => {
  if (count(text, find) !== expected) throw new Error(`Expected ${expected} of ${find}, found ${count(text, find)}. The player changed; review this script.`);
  return text.replaceAll(find, replacement);
};
let app = readFileSync(join(source, "app.js"), "utf8");
app = swap(app, '"images/', `"${base}images/`, 3);
app = swap(app, "'people/", `'${base}people/`, 1);
// Owner, 2026-12-22: the standing figure beside each line of the team example is not drawn. The speaker's role stays
// in words above the line.
app = swap(app, `<div class="dialogue"><img src="${base}images/C\${x.cast}.webp" alt="" loading="lazy"><div><strong>`, '<div class="dialogue"><div><strong>', 1);
// Links to the full community pages stay on whichever site is serving the player.
app = app.replace(/const site="https:\/\/[^"]+"/, 'const site=""');
if (!app.includes('const site=""')) throw new Error("The player's site address was not found.");
// Two additions that belong to this application (public/equity-toolkit-additions): the owner's spoken introduction
// above each brief's conversation guide, and the short fictional story under "Meet <name>".
app = swap(app, '<div class="briefcols"><div class="guide">', '${introduction(b)}<div class="briefcols"><div class="guide">', 1);
app = swap(app, '<h2>Meet ${esc(b.name)}</h2>', '<h2>Meet ${esc(b.name)}</h2>${story(b)}', 1);
app += `
function introduction(b){
 const item=(window.INTRODUCTIONS||{})[b.slug];if(!item)return '';
 const minutes=Math.max(1,Math.round(item.seconds/60));
 return \`<section class="introduction" aria-labelledby="introduction-title"><h2 id="introduction-title">An introduction to this brief</h2>
 <p id="introduction-help">Listen to a short introduction to this brief, about \${minutes===1?'1 minute':minutes+' minutes'}. The words are below.</p>
 <audio controls preload="none" aria-label="Listen: an introduction to \${esc(b.title)}" aria-describedby="introduction-help" src="/equity-toolkit-additions/audio/\${esc(b.slug)}.mp3"></audio>
 <details><summary>Read the introduction</summary>\${item.transcript.map(para).join('')}</details></section>\`;
}
function story(b){
 const text=(window.BRIEF_STORIES||{})[b.slug];
 if(!text)return '';
 const voiced=(window.BRIEF_STORY_AUDIO||[]).includes(b.slug);
 return \`<div class="story">\${voiced?\`<audio controls preload="none" aria-label="Listen: \${esc(b.name)}'s story" src="/equity-toolkit-additions/audio/story-\${esc(b.slug)}.mp3"></audio>\`:''}\${text.map(para).join('')}</div>\`;
}
`;

// ---- No icons (owner rule, 2026-12-20) ----------------------------------------------------------------------------
// Neither application shows icons; the only exception is the control icons inside the Ask question box, which is not
// part of this player. Each step below removes one icon the player draws and leaves a label in plain words where a
// control needs one. Every step names the exact text it expects and stops the import if that text is missing, so a
// later copy of the player cannot bring an icon back unnoticed. Layout for the worded labels is in
// public/equity-toolkit-additions/additions.css.
// Icon 1: the drawing helper and the four drawings made with it (magnifier, corner arrows, check mark, play triangle).
app = swap(app, 'const icon=(d,s=22)=>`<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8">${d}</svg>`;\n', "", 1);
app = swap(app, `const searchIcon=icon('<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>');\n`, "", 1);
app = swap(app, `const expand=icon('<path d="M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5"/>',20);\n`, "", 1);
app = swap(app, `const tick=icon('<path d="M5 13l4.2 4L19 7"/>',17);\n`, "", 1);
app = swap(app, `const play=icon('<path d="M6 3v18l15-9z" fill="currentColor" stroke="none"/>',18);\n`, "", 1);
// Icon 2: the play triangle before "Start course" / "Resume course". The words stay.
app = swap(app, '<a class="primary" href="#lesson-${state.lesson}">${play}${state.started', '<a class="primary" href="#lesson-${state.lesson}">${state.started', 1);
// Icon 3: the play triangle before "Listen to <role>" on a scenario line. The words stay.
app = swap(app, '<button class="flat listen-line" data-clip="${idx}">${play}Listen to ', '<button class="flat listen-line" data-clip="${idx}">Listen to ', 1);
// Icon 4: the three-line menu drawing on the lesson list button. The button keeps its word, "Lessons".
app = swap(app, `<button id="menu" aria-controls="sidebar" aria-expanded="true">\${icon('<path d="M3 5h18M3 12h18M3 19h18"/>',18)} Lessons</button>`, '<button id="menu" aria-controls="sidebar" aria-expanded="true">Lessons</button>', 1);
// Icon 5: the check mark that replaced a finished lesson's number in the course outline. It now reads "Done".
app = swap(app, `<span class="circle" aria-label="\${state.completed[l.id]?'Complete':'Lesson '+(i+1)}">\${state.completed[l.id]?tick:i+1}</span>`, `<span class="circle" aria-label="\${state.completed[l.id]?'Done':'Lesson '+(i+1)}">\${state.completed[l.id]?'Done':i+1}</span>`, 1);
// Icon 6: the check mark on the "Completed · Undo" button of a finished lesson. The words stay.
app = swap(app, "isDone()?tick+' Completed · Undo':'Mark lesson complete'", "isDone()?'Completed · Undo':'Mark lesson complete'", 1);
// Icon 7: the check mark on a finished brief's tile in the briefs list. It now reads "Completed".
app = swap(app, '<span class="finished" aria-label="Completed">${tick}</span>', '<span class="finished">Completed</span>', 1);
// Icon 8: the magnifier inside the "Find a community" search box. The same words now sit above the box as its
// visible label, so they no longer need to be repeated inside it as placeholder text.
app = swap(app, '<label class="search">${searchIcon}<input type="search" id="filter" placeholder="Find a community" aria-label="Find a community"', '<label class="search"><span>Find a community</span><input type="search" id="filter" aria-label="Find a community"', 1);
// Icon 9: the corner arrows on a brief's photograph. The button already carries the name "View full-size image";
// the same words are now shown on it.
app = swap(app, '<span>${expand}</span></button></div>', '<span>View full-size image</span></button></div>', 1);
// Short clips (owner, 2026-12-20: "little brief few second" recordings ask people to click for little value).
// Each scenario line's words and speaker are already on the page, so the "Listen to <role>" button is dropped, and
// the line recordings leave the lesson's recording list below. The files stay in media/.
app = swap(app, '${idx>=0?`<button class="flat listen-line" data-clip="${idx}">Listen to ${esc(x.role.toLowerCase())}</button>`:\'\'}', "", 1);
// The player's script is kept in TypeScript (browser/equity-toolkit-player/app.ts) and served as
// /equity-toolkit-player/app.js by scripts/browser/build.mjs. A new import replaces that source with the player's plain
// script; `npm run typecheck` then lists where it needs its types again before it can be released.
const appSource = join(process.cwd(), "browser/equity-toolkit-player/app.ts");
writeFileSync(appSource, app);

// Icons 10 to 12 are in the player's stylesheet.
let style = readFileSync(join(source, "style.css"), "utf8");
// Icon 10: the "+" and "−" drawn after every expandable heading. They now read "Show" and "Hide".
style = swap(style, 'summary:after{content:"+";font-size:25px;font-weight:430;line-height:1;color:var(--blue)}', 'summary:after{content:"Show";flex:none;font-size:15px;font-weight:650;line-height:1.35;color:var(--blue);text-decoration:underline;text-underline-offset:4px}', 1);
style = swap(style, 'details[open]>summary:after{content:"−"}', 'details[open]>summary:after{content:"Hide"}', 1);
// Icon 11: the magnifying-glass pointer shown over a brief's photograph. It is the ordinary pointer now.
style = swap(style, "cursor:zoom-in}", "cursor:pointer}", 1);
// Icon 12: rules that only placed the drawings removed above.
style = swap(style, "svg{flex:none}", "", 1);
style = swap(style, ".search svg{position:absolute;left:17px;top:calc(50% - 11px)}\n", "", 1);
writeFileSync(join(target, "style.css"), style);
let course = readFileSync(join(source, "course-data.js"), "utf8");
course = course.replaceAll('"media/', `"${base}media/`);
{
  const prefix = "window.COURSE = ";
  if (!course.startsWith(prefix)) throw new Error("The player's course data no longer starts as expected.");
  const data = JSON.parse(course.slice(prefix.length).trim().replace(/;\s*$/, ""));
  let dropped = 0;
  for (const lesson of data.lessons) {
    const kept = lesson.clips.filter(clip => !String(clip.id).startsWith("line-"));
    dropped += lesson.clips.length - kept.length;
    if (!kept.length) throw new Error(`Lesson ${lesson.id} would have no recording left.`);
    lesson.clips = kept;
  }
  if (dropped !== 30) throw new Error(`Expected 30 scenario line recordings, found ${dropped}. The player changed; review this script.`);
  // Owner, 2026-12-22: no standing figures. Each team example loses its figure (picture, description and label) and
  // each line loses the number of the figure that stood beside it. The line keeps its speaker's role and words.
  let characters = 0, casts = 0;
  for (const lesson of data.lessons) for (const block of lesson.blocks) {
    if (block.kind !== "scenario") continue;
    if (block.character) { delete block.character; characters++; }
    for (const line of block.lines ?? []) if ("cast" in line) { delete line.cast; casts++; }
  }
  if (characters !== 13 || casts !== 30) throw new Error(`Expected 13 figures and 30 lines with a figure, found ${characters} and ${casts}. The player changed; review this script.`);
  course = prefix + JSON.stringify(data) + ";\n";
  // Owner, 2026-12-22: the course says "equity professional" where the player says "equity director", and "manager"
  // where it says "division director" (first "senior manager"; the owner then shortened it, so "senior manager" is
  // retired too). Nothing else in a sentence changes. Each rule names how many times it
  // applies, so a later copy of the player cannot add or move a use unnoticed.
  course = swap(course, "Equity director", "Equity professional", 4);
  course = swap(course, "equity director", "equity professional", 12);
  course = swap(course, "Division director", "Manager", 5);
  course = swap(course, "division director", "manager", 2);
  // The recordings made again for those words: each lesson's transcript must be the one that was recorded.
  const worded = JSON.parse(course.slice(prefix.length, -2));
  for (const item of RERECORDED) {
    const clip = worded.lessons[item.lesson - 1].clips.find(candidate => candidate.id === item.clip);
    if (!clip || !clip.src.endsWith(`/media/${item.file}`)) throw new Error(`Lesson ${item.lesson} no longer has the recording ${item.file}.`);
    if (sha256(clip.transcript) !== item.words) throw new Error(`The words of lesson ${item.lesson}'s ${item.clip} changed. Record it again before importing (docs/KELLY-READINGS.md).`);
    clip.seconds = item.seconds;
  }
  course = prefix + JSON.stringify(worded) + ";\n";
}
writeFileSync(join(target, "course-data.js"), course);

let page = readFileSync(join(source, "index.html"), "utf8");
const end = page.indexOf('<script src="app.js"></script>');
if (end < 0) throw new Error("The player's page no longer loads app.js as expected.");
page = page.slice(0, end) + '<script src="app.js"></script>\n</body></html>\n';
// Icon 13 (no icons, owner rule 2026-12-20): the padlock drawing beside "Private" in the header. The word stays. (The
// application's route replaces this badge with a worded link back to Learn; the imported page must be clean as well.)
page = swap(page, '<span class="private"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 118 0v3"/></svg>Private</span>', '<span class="private">Private</span>', 1);
for (const file of ["sans.woff2", "style.css", "logo-3x.webp", "course-data.js", "briefs.js", "readings.js", "topics.js", "app.js"]) page = page.replaceAll(`"${file}"`, `"${base}${file}"`);
page = page.replace(`<link rel="stylesheet" href="${base}style.css">`, `<link rel="stylesheet" href="${base}style.css">\n<link rel="stylesheet" href="/equity-toolkit-additions/additions.css">`)
  .replace(`<script src="${base}app.js">`, `<script src="/equity-toolkit-additions/introductions.js"></script><script src="${base}app.js">`);
if (!page.includes("additions.css") || !page.includes("introductions.js")) throw new Error("The additions were not attached to the page.");
writeFileSync(join(target, "index.html"), page);

// Last check for the no-icons rule: nothing the import wrote may draw a picture, call the removed helper, or carry a
// pictograph, arrow or emoji character. A new icon in a later copy of the player stops the import here.
const pictograph = /[\u2190-\u21ff\u2300-\u23ff\u25a0-\u27bf\u2900-\u297f\u2b00-\u2bff\u{1f000}-\u{1faff}]/u;
for (const file of ["index.html", "app.js", "style.css", "course-data.js", "briefs.js", "readings.js", "topics.js"]) {
  const text = readFileSync(file === "app.js" ? appSource : join(target, file), "utf8");
  for (const mark of ["<svg", "icon(", "${tick}", "${play}", "${expand}", "${searchIcon}", "background-image", "mask-image", "mask:", "url(data:"]) {
    if (text.includes(mark)) throw new Error(`${file} still contains ${mark}. The player may have a new icon; add a step above that removes it.`);
  }
  const found = text.match(pictograph);
  if (found) throw new Error(`${file} contains the character ${found[0]}, which may be used as an icon. Review it and add a step above if it is.`);
}
// Last check for the owner's decisions of 2026-12-22: neither earlier wording in the course, and no figure anywhere.
{
  const text = readFileSync(join(target, "course-data.js"), "utf8");
  for (const file of ["course-data.js", "readings.js", "briefs.js", "topics.js", "index.html"]) {
    const wording = readFileSync(join(target, file), "utf8").match(/(?:equity|division)\s+directors?|senior\s+managers?/i);
    if (wording) throw new Error(`${file} still says "${wording[0]}".`);
  }
  for (const file of ["course-data.js", "app.js"]) {
    const written = file === "app.js" ? readFileSync(appSource, "utf8") : text;
    for (const mark of ["images/C", "/images/cast/", ".cast", '"cast"', '"character"']) if (written.includes(mark)) throw new Error(`${file} still refers to a standing figure (${mark}).`);
  }
}
console.log("Imported", readdirSync(target).length, "entries into", target);
