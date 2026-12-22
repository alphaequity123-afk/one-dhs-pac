// Brings the owner's narrated slide courses into the application (owner, 2026-12-22: the courses built for Articulate
// Rise 360, added to One DSD and One DHS as the DHS Equity Analysis Toolkit was). Words, narration, pictures, captions
// and activities are copied as they are; only the addresses of a course's own files change, and the name in the header
// is taken from the page, so one copy serves both applications (lib/courses/slides.ts).
//
// Usage: node scripts/courses/import-slides.mjs <folder that holds humility/ and toolkit/>
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const from = process.argv[2];
if (!from) throw new Error("Name the folder that holds the finished courses.");
const out = join(dirname(fileURLToPath(import.meta.url)), "../../public/slide-courses");
const COURSES = { humility: "cultural-humility", toolkit: "equity-analysis-toolkit" };

const read = path => readFileSync(path, "utf8").replace(/\r\n/g, "\n");
const only = (values, what) => {
  if (new Set(values).size !== 1) throw new Error(`The courses no longer share one ${what}.`);
  return values[0];
};
/** Replaces text that must be there exactly once, so a changed player stops the import instead of slipping through. */
const swap = (text, find, put) => {
  if (text.split(find).length !== 2) throw new Error(`Expected once: ${find}`);
  return text.replace(find, () => put);
};

mkdirSync(out, { recursive: true });
for (const file of ["player.js", "player.css"]) writeFileSync(join(out, file), only(Object.keys(COURSES).map(c => read(join(from, c, file))), file));
cpSync(join(from, "humility", "assets"), join(out, "assets"), { recursive: true });

for (const [source, id] of Object.entries(COURSES)) {
  const base = `/slide-courses/${id}/`, folder = join(out, id);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  const course = JSON.parse(read(join(from, source, "course.js")).replace(/^window\.COURSE=/, "").replace(/;\s*$/, ""));
  delete course.site;
  delete course.siteFromAddress;
  const placed = JSON.stringify(course, (key, value) =>
    typeof value === "string" && /^(?:file|photo|href)$/.test(key) && /^(?:narration|photos|files)\//.test(value) ? base + value : value);
  writeFileSync(join(folder, "course.js"), `window.COURSE=${placed};\nwindow.COURSE.site=document.getElementById("hsite").textContent;\n`);
  for (const part of ["narration", "photos", "files"]) {
    if (placed.includes(`${base}${part}/`)) cpSync(join(from, source, part), join(folder, part), { recursive: true });
  }
  let page = read(join(from, source, "index.html"));
  page = swap(page, '<link rel="stylesheet" href="player.css">', '<link rel="stylesheet" href="/slide-courses/player.css">\n  <link rel="stylesheet" href="/slide-courses/shell.css">');
  page = swap(page, 'src="assets/dhs-logo-color.png"', 'src="/slide-courses/assets/dhs-logo-color.png"');
  page = swap(page, '<b id="hsite">One DSD</b>', '<b id="hsite">{{unit}}</b>');
  page = swap(page, '<button id="menuBtn"', '{{links}}\n      <button id="menuBtn"');
  page = swap(page, '<ol id="menuList"></ol>', '<ol id="menuList"></ol>{{menu-links}}');
  page = swap(page, '<script src="course.js"></script>', `<script src="${base}course.js"></script>`);
  page = swap(page, '<script src="player.js"></script>', '<script src="/slide-courses/player.js"></script>\n  <script src="/slide-courses/shell.js"></script>');
  writeFileSync(join(folder, "page.html"), page);
  console.log(`${course.title}: ${course.lessons.length} lessons`);
}
