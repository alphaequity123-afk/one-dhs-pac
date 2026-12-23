/**
 * Puts the nine lessons on the National CLAS Standards onto slides: every section of the lesson text, its key points,
 * example, practice, job aid and reflection. The words are read from data/clas-curriculum/, so none is retyped.
 * The lesson videos and discussions stay on the lesson pages.
 *
 * Usage: node scripts/slides/courses/clas.mjs [--items]
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as layouts from "../toolkit/layouts.mjs";
import { picks, sentences, set, SlideCourse } from "./course-kit.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const json = path => JSON.parse(readFileSync(join(root, path), "utf8"));
const { title, modules, standards } = json("data/clas-curriculum/curriculum.json"), practice = json("data/clas-curriculum/practice.json").modules;
/** The sources each lesson page lists (app/learn/clas/curriculum/[lesson]/page.tsx). */
const SOURCES = [...readFileSync(join(root, "app/learn/clas/curriculum/[lesson]/page.tsx"), "utf8").matchAll(/^\s+\["(https:[^"]+)", "([^"]+)"\],$/gm)].map(([, href, label]) => ({ href, label, say: label }));
if (SOURCES.length !== 3) throw new Error("The lesson page's sources have moved.");

/** The course's own first sentences, as many as a course list has room for. */
const SUMMARY = sentences(modules[0].sections[0].paragraphs.join(" ")).reduce((said, next) => (`${said} ${next}`.length > 280 || said.endsWith("\u0000") ? `${said.replace("\u0000", "")}\u0000` : `${said} ${next}`.trim()), "").replace("\u0000", "");
const course = new SlideCourse({ id: "classtandards", slug: "clas-standards", title: "National CLAS Standards", summary: SUMMARY });
const expected = [];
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
    course.prose(s.title, s.paragraphs.map(String), { pictures: look });
    expected.push(s.title, ...s.paragraphs.map(String));
    const key = p.keyPoints.find(entry => entry.chapter === s.title);
    if (key) { course.points(`Key points: ${s.title}`, key.points); expected.push(...key.points); }
  }
  for (const key of p.keyPoints) if (!m.sections.some(s => s.title === key.chapter)) throw new Error(`No section for the key points of ${key.chapter}`);
  course.prose(m.example.title, [m.example.situation], { pictures: look });
  course.prose(`Part ${i + 1}: Work through the example`, [m.example.response, m.example.reason]);
  expected.push(m.example.title, m.example.situation, m.example.response, m.example.reason);
  quiz(`Part ${i + 1}: Practice with guidance`, [], m.practice);
  p.decisions.forEach((d, k) => { course.prose(`Part ${i + 1}, decision ${k + 1}`, [d.scenario]); quiz(`Part ${i + 1}, decision ${k + 1}: your choice`, d.scenario, d); });
  const { ordering } = p, names = ["First", "Second", "Third", "Fourth"].slice(0, ordering.steps.length);
  course.slide(`Part ${i + 1}: What would you check first?`, [ordering.scenario, ordering.prompt, ...ordering.steps], (d, s) => layouts.sorting(d, { ...s, on_screen: ["", set(`${ordering.scenario} ${ordering.prompt}`)], practice: { items: set(ordering.steps), categories: names, feedback: ordering.steps.map((_, k) => names[ordering.correctOrder.indexOf(k)]) } }));
  course.prose(`Part ${i + 1}: The order, and why`, [ordering.feedback]);
  expected.push(ordering.scenario, ordering.prompt, ...ordering.steps, ordering.feedback);
  course.jobAid(p.jobAid, expected, `Part ${i + 1} job aid`);
  course.statement(`Part ${i + 1}: Bring it into your work`, m.practice.reflection, picks(m.practice.reflection, { most: 2, room: 34 }));
  expected.push(m.practice.reflection);
  const next = modules[i + 1];
  if (!next) recall(i + 1);
  course.menu(next ? `Part ${i + 1} finished` : "You’ve reached the end", [next ? `Next: ${next.title}` : "Return to the nine lessons"], [[next ? `Next: ${next.title}` : "Return to the nine lessons", next ? course.idOf(i + 3, 1) : course.idOf(1, 2)], ...(next ? [["The nine lessons", course.idOf(1, 2)]] : [["Return to the first slide", course.idOf(1, 1)]])]);
  if (!next) { course.links("Sources and further guidance", ["Use the current procedures applicable to your role and program when taking action."], SOURCES); expected.push(...SOURCES.map(s => s.label)); }
});
const words = expected.join(" ").split(/\s+/).length;
course.finish({ minutes: Math.round(words / 200 / 5) * 5, expected });
