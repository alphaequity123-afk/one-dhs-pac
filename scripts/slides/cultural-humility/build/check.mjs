// Opens the course as the slide builder does and runs its Check panel rules.
import { readFileSync } from "node:fs";
const repo = "/home/user/ch-slides";
const { openCourse } = await import(`${repo}/lib/slides/draft.ts`);
const { runChecks, checkCounts, packageBytes } = await import(`${repo}/lib/slides/checks.ts`);
const file = process.argv[2];
const opened = openCourse(JSON.parse(readFileSync(file, "utf8")));
if (!opened.ok) { console.log("DOES NOT OPEN:", opened.problems.length, "problems"); for (const p of opened.problems.slice(0, 40)) console.log("  ", p); process.exit(1); }
const items = runChecks(opened.course);
const counts = checkCounts(items);
const byKind = {};
for (const i of items) byKind[i.kind] = (byKind[i.kind] || 0) + 1;
console.log("opens: yes; items that stop publishing:", counts.stops, "; advice:", counts.advice, "; package bytes:", packageBytes(opened.course));
console.log(byKind);
const show = process.argv[3];
for (const i of items) if (i.stops || (show && (show === "all" || i.kind === show))) console.log(`  [${i.kind}] ${i.where}: ${i.words}`);
