// Import the owner's DHS Equity Analysis Toolkit player into public/equity-toolkit-player (owner decision, 2026-12-20:
// the player replaces the earlier interactive toolkit at /learn/equity-toolkit).
// Usage: node scripts/toolkit/import-player.mjs <folder holding the player's index.html, scripts, images, media and people>
// The player is kept as written. The only changes are the ones needed to serve it from the app's own address:
// media, image and people paths become absolute, and the hosting provider's injected script is left out.
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const source = process.argv[2];
if (!source) throw new Error("Give the folder that holds the player.");
const target = join(process.cwd(), "public/equity-toolkit-player");
const base = "/equity-toolkit-player/";
rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
for (const folder of ["images", "media", "people"]) cpSync(join(source, folder), join(target, folder), { recursive: true });
for (const file of ["style.css", "sans.woff2", "logo-3x.webp", "briefs.js", "readings.js", "topics.js"]) cpSync(join(source, file), join(target, file));

const count = (text, find) => text.split(find).length - 1;
const swap = (text, find, replacement, expected) => {
  if (count(text, find) !== expected) throw new Error(`Expected ${expected} of ${find}, found ${count(text, find)}. The player changed; review this script.`);
  return text.replaceAll(find, replacement);
};
let app = readFileSync(join(source, "app.js"), "utf8");
app = swap(app, '"images/', `"${base}images/`, 3);
app = swap(app, "'people/", `'${base}people/`, 1);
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
 return \`<section class="introduction" aria-labelledby="introduction-title"><h2 id="introduction-title">An introduction from Gary Banks</h2>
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
writeFileSync(join(target, "app.js"), app);
let course = readFileSync(join(source, "course-data.js"), "utf8");
course = course.replaceAll('"media/', `"${base}media/`);
writeFileSync(join(target, "course-data.js"), course);

let page = readFileSync(join(source, "index.html"), "utf8");
const end = page.indexOf('<script src="app.js"></script>');
if (end < 0) throw new Error("The player's page no longer loads app.js as expected.");
page = page.slice(0, end) + '<script src="app.js"></script>\n</body></html>\n';
for (const file of ["sans.woff2", "style.css", "logo-3x.webp", "course-data.js", "briefs.js", "readings.js", "topics.js", "app.js"]) page = page.replaceAll(`"${file}"`, `"${base}${file}"`);
page = page.replace(`<link rel="stylesheet" href="${base}style.css">`, `<link rel="stylesheet" href="${base}style.css">\n<link rel="stylesheet" href="/equity-toolkit-additions/additions.css">`)
  .replace(`<script src="${base}app.js">`, `<script src="/equity-toolkit-additions/introductions.js"></script><script src="${base}app.js">`);
if (!page.includes("additions.css") || !page.includes("introductions.js")) throw new Error("The additions were not attached to the page.");
writeFileSync(join(target, "index.html"), page);
console.log("Imported", readdirSync(target).length, "entries into", target);
