/**
 * Puts the nine lessons on the National CLAS Standards onto slides: every section of the lesson text, its key points,
 * example, practice, job aid and reflection. The words are read from data/clas-curriculum/, so none is retyped.
 * The lesson videos and discussions stay on the lesson pages.
 *
 * A slide holds one idea, or two (lesson-kit.mjs). Each section stands on one slide in its own key points; the section's
 * whole text and the rest of its points are behind "Learn more". A job aid opens part by part. The course ends with Resources.
 *
 * Usage: node scripts/slides/courses/clas.mjs [--items]
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as layouts from "../toolkit/layouts.mjs";
import { picks, sentences, set } from "./course-kit.mjs";
import { LessonCourse } from "./lesson-kit.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const json = path => JSON.parse(readFileSync(join(root, path), "utf8"));
const { title, modules, standards } = json("data/clas-curriculum/curriculum.json"), practice = json("data/clas-curriculum/practice.json").modules;
/** The sources each lesson page lists (app/learn/clas/curriculum/[lesson]/page.tsx). */
const SOURCES = [...readFileSync(join(root, "app/learn/clas/curriculum/[lesson]/page.tsx"), "utf8").matchAll(/^\s+\["(https:[^"]+)", "([^"]+)"\],$/gm)].map(([, href, label]) => ({ href, label, say: label }));
if (SOURCES.length !== 3) throw new Error("The lesson page's sources have moved.");

/** The course's own first sentences, as many as a course list has room for. */
const SUMMARY = sentences(modules[0].sections[0].paragraphs.join(" ")).reduce((said, next) => (`${said} ${next}`.length > 280 || said.endsWith("\u0000") ? `${said.replace("\u0000", "")}\u0000` : `${said} ${next}`.trim()), "").replace("\u0000", "");
const course = new LessonCourse({ id: "classtandards", slug: "clas-standards", title: "National CLAS Standards", summary: SUMMARY });
const expected = [], words = text => text.split(/\s+/).length;
/** The first of these, and the second where the two are short enough to stand together. */
const few = (items, room = 30) => (items[1] && words(items[0]) + words(items[1]) <= room ? items.slice(0, 2) : items.slice(0, 1));
const short = (text, most = 2) => few(picks(text, { most, room: 30 }));
const LOOKS = [["leaflet", "front desk"], ["04b", "12b"], ["talking", "13b"], ["reading", "leaflets"], ["12", "10b"], ["06b", "06c"], ["05", "figures"], ["listening", "07b"], ["13", "09b"]];

course.lesson("Welcome");
course.cover([title, ...modules[0].sections[0].paragraphs], [title], "", ["leaflet", "front desk", "12"]);
expected.push(title);
course.menu("The nine lessons", modules.map((m, i) => `Part ${i + 1}: ${m.title}`), modules.map((m, i) => [`${i + 1}. ${m.title}`, course.idOf(i + 2, 1)]));
for (let i = 0; i < standards.length; i += 5) {
  const some = standards.slice(i, i + 5);
  course.parts(`Standards ${some[0].number} to ${some.at(-1).number}`, some.map(s => `Standard ${s.number}: ${s.focus}. Part ${Number(s.lesson)}.`), some.map(s => [`Standard ${s.number}`, s.focus]));
  expected.push(...some.map(s => s.focus));
}

modules.forEach((m, i) => {
  const p = practice.find(entry => entry.id === m.id), look = LOOKS[i];
  course.lesson(m.title);
  course.opener(m.title, [m.title, p.outcome, m.deliverable, `Part ${i + 1} of ${modules.length} · CLAS standards ${m.standards.join(", ")}`], `Part ${i + 1} of ${modules.length}`, [m.deliverable], look);
  expected.push(m.title, p.outcome, m.deliverable);
  const quiz = (name, said, q) => {
    course.quiz(name, said, q.question, q.options.map(o => ({ text: o.text, feedback: o.feedback, fits: o.correct === true })));
    expected.push(q.question, ...(q.scenario ? [q.scenario] : []), ...q.options.flatMap(o => [o.text, o.feedback]));
  };
  /** As on the pages: a lesson opens with the questions of the part before it, and the last part's own close the course. */
  const recall = part => practice.find(entry => entry.id === modules[part - 1].id).recall.forEach((q, k, all) => quiz(`Recall from part ${part}${all.length > 1 ? `, question ${k + 1}` : ""}`, [], q));
  if (i > 0) recall(i);
  for (const s of m.sections) {
    const paragraphs = s.paragraphs.map(String), key = p.keyPoints.find(entry => entry.chapter === s.title);
    course.idea(s.title, { say: paragraphs, lines: key ? few(key.points) : short(paragraphs[0]), pictures: look, parts: [...(key ? [{ title: "Key points", texts: key.points }] : []), { title: "The whole section", texts: paragraphs }] });
    expected.push(s.title, ...paragraphs, ...(key?.points ?? []));
  }
  for (const key of p.keyPoints) if (!m.sections.some(s => s.title === key.chapter)) throw new Error(`No section for the key points of ${key.chapter}`);
  course.idea(m.example.title, { say: m.example.situation, lines: short(m.example.situation), as: "photo", pictures: look, parts: [{ texts: [m.example.situation] }] });
  course.idea(`Part ${i + 1}: Work through the example`, { say: [m.example.response, m.example.reason], lines: short(m.example.response), parts: [{ texts: [m.example.response, m.example.reason] }] });
  expected.push(m.example.title, m.example.situation, m.example.response, m.example.reason);
  quiz(`Part ${i + 1}: Practice with guidance`, [], m.practice);
  p.decisions.forEach((d, k) => { course.situation(`Part ${i + 1}, decision ${k + 1}`, d.scenario); quiz(`Part ${i + 1}, decision ${k + 1}: your choice`, d.scenario, d); });
  const { ordering } = p, names = ["1st", "2nd", "3rd", "4th"].slice(0, ordering.steps.length);
  course.slide(`Part ${i + 1}: What would you check first?`, [ordering.scenario, ordering.prompt, ...ordering.steps], (d, s) => layouts.sorting(d, { ...s, on_screen: ["", set(`${ordering.scenario} ${ordering.prompt}`)], practice: { items: set(ordering.steps), categories: names, feedback: ordering.steps.map((_, k) => names[ordering.correctOrder.indexOf(k)]) } }));
  course.idea(`Part ${i + 1}: The order, and why`, { say: ordering.feedback, lines: short(ordering.feedback), as: "photo", parts: [{ texts: [ordering.feedback] }] });
  expected.push(ordering.scenario, ordering.prompt, ...ordering.steps, ordering.feedback);
  const { useWhen, sections, remember, askWho } = p.jobAid;
  course.explore(`Part ${i + 1} job aid`, useWhen, [...sections.map(({ heading, items }) => [heading, [{ texts: items }]]), ["Remember", [{ texts: remember }]], ["Who to ask", [{ texts: askWho }]]], [p.jobAid.title, useWhen]);
  expected.push(useWhen, ...sections.flatMap(({ heading, items }) => [heading, ...items]), ...remember, ...askWho);
  course.idea(`Part ${i + 1}: Bring it into your work`, { say: m.practice.reflection, lines: short(m.practice.reflection), as: "photo", parts: [{ texts: [m.practice.reflection] }] });
  expected.push(m.practice.reflection);
  const next = modules[i + 1];
  if (!next) recall(i + 1);
  if (next) course.menu(`Part ${i + 1} finished`, `Next: ${next.title}`, [[`Next: ${next.title}`, course.idOf(i + 3, 1)], ["The nine lessons", course.idOf(1, 2)]]);
});
course.menu("You’ve reached the end", "You’ve reached the end. Open the Resources, or go back to the nine lessons.", [["Resources", "RESOURCES"], ["Return to the nine lessons", course.idOf(1, 2)]]);
course.aim = { RESOURCES: course.resources("Resources", [
  { label: "DHS Equity Analysis Toolkit", note: "Work through who a decision affects and how.", href: "/learn/equity-toolkit" },
  { label: "The nine lessons as pages", note: "The same lessons, with their videos and discussions.", href: "/learn/clas/curriculum" },
  ...SOURCES.map(({ label, href }) => ({ label, note: "Use the current procedures applicable to your role and program when taking action.", href })),
], { size: 3 }) };
expected.push(...SOURCES.map(source => source.label));
course.finish({ minutes: Math.round(words(expected.join(" ")) / 200 / 5) * 5, expected });
