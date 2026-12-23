/**
 * Gives a finished slide course the ending every course has (program owner, December 23, 2026): a Resources button, and a
 * Resources page of working links and files that starts with the DHS Equity Analysis Toolkit. For the courses that have
 * a builder of their own or were finished in the slide builder; nothing else on their slides changes.
 *
 * It also takes away the play button of a panel that has no recording: the panel's words are on the panel.
 * Running it again replaces the two slides it made.
 *
 * Usage: node scripts/slides/courses/resources-page.mjs equity-analysis-toolkit|equity-in-practice|cultural-humility
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runChecks } from "../../../lib/slides/checks.ts";
import { checkSlideFile } from "../../../lib/slides/schema.ts";
import { Draw } from "../toolkit/kit.mjs";
import { LessonCourse } from "./lesson-kit.mjs";

const TOOLKIT = { label: "DHS Equity Analysis Toolkit", note: "Work through who a decision affects and how.", href: "/learn/equity-toolkit" };
/** `after`: the slide the ending follows. `first`: the slide "start again" leads to. */
const COURSES = {
  "equity-analysis-toolkit": { after: "Planning Sheet (PDF)", rows: files => [
    { ...TOOLKIT, note: "Open the Toolkit and start an analysis." },
    { label: "Equity Analysis Planning Sheet", note: "Fill it in as you plan.", files: [["Word", files(".docx")], ["PDF", files(".pdf")]] },
    { label: "A worked example", note: "See one analysis from start to finish.", href: "/learn/equity-toolkit/practice#worked-example" },
    { label: "The six ADSA goals", note: "Connect your analysis to a goal.", href: "/learn/equity-toolkit/goals" },
  ] },
  "equity-in-practice": { after: "Sources and further reading", rows: () => [
    TOOLKIT,
    { label: "The six ADSA goals", note: "Add your action to a goal.", href: "/learn/equity-toolkit/goals" },
    { label: "DHS Equity Policy (PDF)", note: "The policy this course rests on.", href: "https://mn.gov/dhs/assets/equity-policy_tcm1053-646921.pdf" },
  ] },
  "cultural-humility": { after: "Sources and guides", rows: files => [
    TOOLKIT,
    { label: "Facilitator guide", note: "Lead a conversation about this course.", files: [["Word", files("facilitator-guide.docx")]] },
    { label: "Full transcript", note: "Every word, with every role’s practice.", files: [["Word", files("transcript.docx")]] },
  ] },
};
const slug = process.argv[2], own = COURSES[slug];
if (!own) throw new Error(`Name one of: ${Object.keys(COURSES).join(", ")}`);
const path = join(dirname(fileURLToPath(import.meta.url)), `../../../docs/slide-courses/${slug}.slides.json`), file = JSON.parse(readFileSync(path, "utf8")), { course } = file;
for (const section of course.sections) section.slides = section.slides.filter(slide => !/^l90s/.test(slide.id));
const kit = new LessonCourse({ id: course.id, slug, title: course.title, summary: course.summary });
const download = ends => { const found = course.downloads.find(entry => course.media.find(item => item.id === entry.media)?.src?.endsWith(ends)); if (!found) throw new Error(`No download that ends in ${ends}`); return found.id; };
kit.lesson("Resources");
kit.menu("You’ve reached the end", "You’ve reached the end. Open the Resources, or start again.", [["Resources", "l90s02sl"], ["Return to the first slide", course.sections[0].slides[0].id]]);
kit.resources("Resources", own.rows(download));
let number = Math.max(...course.sections.flatMap(section => section.slides.map(slide => slide.number)));
const made = kit.last.slides.map((spec, i) => {
  const d = new Draw(90, i + 1);
  spec.draws[0](d, { title: spec.title });
  return { id: d.id, number: ++number, title: spec.title, design: d.design, background: d.background, objects: d.objects, panels: [], narration: { script: spec.say } };
});
const section = course.sections.find(entry => entry.slides.some(slide => slide.title === own.after));
section.slides.splice(section.slides.findIndex(slide => slide.title === own.after) + 1, 0, ...made);
course.nextNumber = number + 1;
let quiet = 0;
for (const slide of course.sections.flatMap(entry => entry.slides)) for (const panel of slide.panels ?? []) if (panel.narration && !panel.narration.media) { delete panel.narration; quiet++; }
const checked = checkSlideFile(file);
if (!checked.ok) throw new Error(checked.problems.slice(0, 20).join("\n"));
writeFileSync(path, `${JSON.stringify(file, null, 1)}\n`);
console.log(`${course.title}: ${course.sections.reduce((sum, entry) => sum + entry.slides.length, 0)} slides, Resources after "${own.after}"; ${quiet} panels without a recording lost their play button; ${runChecks(course).filter(item => item.stops).length} items stop publishing.`);
