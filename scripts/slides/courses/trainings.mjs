/**
 * Puts a training that was written as pages onto slides: every scene, its check and reflection, the workplace practice
 * for all eleven roles with every choice, what happens and the coaching, the action plan and the sources. The words are
 * read from data/trainings/built/, so none is retyped. A slide holds one idea, or two (lesson-kit.mjs): a scene's full
 * wording is behind "Learn more", a situation is told over as many slides as it needs, and the course ends with Resources.
 *
 * A role's spoken introduction is left out: the page leaves it out too (app/trainings/[id]/page.tsx, 2026-12-20).
 *
 * Cultural Humility was finished before this pattern: its slides' titles, lines, photographs and recordings are kept, from
 * outlines/cultural-humility-finished.json. Its page of player instructions is left out, since it counts slides aloud.
 *
 * Usage: node scripts/slides/courses/trainings.mjs psychological-safety|assertive-communication|cultural-humility [--items]
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { stableShuffle } from "../../../lib/trainings/order.ts";
import { JOB_FAMILIES } from "../../../lib/workforce/matrix.ts";
import { sentences } from "./course-kit.mjs";
import { LessonCourse } from "./lesson-kit.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const id = process.argv[2];
let t = JSON.parse(readFileSync(join(root, `data/trainings/built/${id}.json`), "utf8"));
const COURSES = {
  "psychological-safety": { id: "psychsafety", heads: [[0.105, 0.2, 0.26, 0.4], [0.365, 0.495, 0.215, 0.42], [0.505, 0.595, 0.25, 0.41], [0.69, 0.8, 0.295, 0.49]] },
  "assertive-communication": { id: "assertivetalk", heads: [[0.195, 0.39, 0.02, 0.39], [0.765, 0.99, 0.02, 0.48]] },
  "cultural-humility": { id: "cceod3re97fw", heads: [[0.495, 0.71, 0.14, 0.43], [0.77, 0.95, 0.15, 0.37]], finished: "cultural-humility-finished.json" },
};
const own = COURSES[id];
if (!own) throw new Error(`Name one of: ${Object.keys(COURSES).join(", ")}`);
const finished = own.finished ? JSON.parse(readFileSync(join(root, "scripts/slides/courses/outlines", own.finished), "utf8")) : { slides: [], files: [], reworded: [] };
// Where the finished course says a sentence better than the page does, its wording stands.
const better = new Map(finished.reworded), reword = value => (typeof value === "string" ? better.get(value) ?? value : Array.isArray(value) ? value.map(reword) : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, reword(entry)])) : value);
t = reword(t);
/** The page's own labels (components/branching-simulation.tsx). */
const STYLE = { "affirm-extend": "What worked", "compare-coach": "Another way", "normalize-reframe": "A common reaction", "reflective-prompt": "Reflect", "feed-forward": "Next time", "another-perspective": "See another perspective" };
const LEVEL = { foundational: "Foundational", intermediate: "Intermediate", advanced: "Advanced" };
const SHORT = { "all-staff": "All staff", "admin-support": "Administrative support", "data-research": "Data and research", "eligibility-public": "Eligibility and public service", "enterprise-services": "Enterprise services", executive: "Executive leadership", "finance-contracts": "Finance and contracts", "licensing-integrity": "Licensing and integrity", managers: "Managers", "policy-program": "Policy and program", supervisors: "Supervisors" };
const family = version => (version === "all-staff" ? "All staff" : JOB_FAMILIES.find(entry => entry.id === version).title);
const CHOOSE = "Choose a version connected to your responsibilities, or explore how the same ideas apply in another role. The all-staff version provides a shared starting point.";
const strong = text => ({ style: "body", runs: [{ text, strong: true }] });
const plain = text => ({ style: "body", runs: [{ text }] });
const led = (lead, text) => ({ style: "body", runs: [{ text: `${lead} `, strong: true }, { text }] });
const listed = list => list.map(text => ({ style: "list", runs: [{ text }] }));

const said = sentences(t.summary);
let summary = "";
for (const next of said) { if (`${summary} ${next}`.length > 290) break; summary = `${summary} ${next}`.trim(); }
const course = new LessonCourse({ id: own.id, slug: id, title: t.title, summary });
course.aim = {};
const hero = { id: "pichero01", src: t.hero.src.replace(".png", ".upscaled-4k.webp"), alt: t.hero.alt, heads: own.heads, shape: 1.5, width: 3840, height: 2560 };
const expected = [t.title, t.subtitle, t.summary, ...t.objectives, CHOOSE];

const letters = text => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
finished.slides.forEach((slide, i) => { if (slide.picture) Object.assign(slide.picture, { id: `pickept${String(i + 1).padStart(2, "0")}`, kept: slide.picture.focus, heads: [], shape: slide.picture.width / slide.picture.height }); if (slide.voice) slide.voice.checked = true; });
const keptBy = test => finished.slides.find(test), keptTitle = title => keptBy(slide => slide.title === title);
/** Gives the slide just made what the finished course had for it: its photograph, and its recording with the words it speaks. */
const keep = slide => {
  if (!slide) return;
  const spec = course.last.slides.at(-1);
  if (slide.picture && spec.pictures) spec.pictures = [slide.picture];
  if (slide.voice) Object.assign(spec, { voice: slide.voice, say: slide.say });
};

/** The lessons, so a button can lead to one that is not drawn yet. */
const others = t.simulations.slice(1), PRACTICE = t.segments.length + 2, ALL = PRACTICE + 1, END = ALL + 1, MORE = END + 1;
const lessonOf = version => (version === "all-staff" ? ALL : MORE + 1 + others.findIndex(sim => sim.version === version));

/** The decisions in the order they are met, each second chance after the decision that leads to it. */
function inOrder(sim) {
  const by = Object.fromEntries(sim.decisions.map(d => [d.id, d])), order = [];
  for (let now = sim.start; now && now !== "end" && !order.includes(now);) {
    order.push(now);
    const nexts = [...new Set(by[now].choices.map(choice => choice.next))].filter(next => next !== "end");
    const again = nexts.filter(next => by[next].recovery), on = nexts.filter(next => !by[next].recovery);
    for (const next of again) if (!order.includes(next)) order.push(next);
    for (const next of again) for (const choice of by[next].choices) if (choice.next !== "end" && !by[choice.next].recovery && !on.includes(choice.next)) on.push(choice.next);
    if (on.length > 1) throw new Error(`${sim.version}: ${now} leads on to ${on.join(" and ")}`);
    now = on[0];
  }
  if (order.length !== sim.decisions.length) throw new Error(`${sim.version}: some decisions are never met`);
  return order.map(entry => by[entry]);
}

/** Whole items, two to a slide, one above the other. */
const pairs = (title, items, { extra, as = "over", pictures } = {}) => {
  const total = Math.ceil(items.length / 2);
  for (let i = 0; i < total; i++) { const some = items.slice(i * 2, i * 2 + 2); course.idea(total > 1 ? `${title} (${i + 1} of ${total})` : title, { say: some, lines: some, as: some.length > 1 ? as : "photo", pictures, extra }); }
};
const scene = (entry, pictures) => {
  const before = keptBy(slide => letters(slide.say) === letters(entry.narration));
  if (before) {
    const photo = before.picture ? "photo" : undefined;
    course.idea(before.title, { say: entry.narration, lines: before.lines.filter(words => words !== t.title), as: photo, parts: [{ texts: [entry.narration] }] });
    keep(before);
    expected.push(...before.lines, entry.narration);
    return;
  }
  if (own.finished) throw new Error(`The finished course has no slide for: ${entry.on_screen[0]}`);
  const [title, ...points] = entry.on_screen;
  course.idea(title === t.title ? `Welcome to ${title}` : title, { say: entry.narration, lines: points.length ? points : [title], parts: [{ texts: [entry.narration] }], pictures });
  expected.push(...entry.on_screen, entry.narration);
};

course.lesson("Start");
course.coverWith(hero, [t.title, t.subtitle, t.summary], [t.subtitle]);
if (own.finished) {
  keep(keptTitle(t.title));
  const about = keptTitle("About this course"), aims = keptTitle("What you will practice");
  course.idea(about.title, { say: about.say, lines: [about.lines[0], about.lines.at(-1)], as: "photo", parts: [{ texts: about.say.split("\n\n") }] });
  keep(about);
  course.idea(aims.title, { say: aims.say, lines: t.objectives.slice(0, 2), as: "over", parts: [{ texts: t.objectives }] });
  keep(aims);
} else pairs("What you will practice", t.objectives);
course.aim.MENU = course.next();
course.menu("Course menu", [...t.segments.map((s, i) => `${i + 1}. ${s.title}`), "Practice for your role", "Your action plan"], [...t.segments.map((s, i) => [`${i + 1}. ${s.title}`, course.idOf(i + 2, 1)]), ["Practice for your role", course.idOf(PRACTICE, 1)], ["Your action plan", course.idOf(END, 1)]]);
keep(keptTitle("Course menu"));

t.segments.forEach((segment, i) => {
  course.lesson(`${i + 1}. ${segment.title}`);
  for (const entry of segment.scenes) scene(entry);
  const { check } = segment, options = stableShuffle(check.options, check.prompt);
  course.decision(`Check: ${segment.title}`, check.prompt, options.map(option => ({ text: option.text, next: "next", panels: [{ paragraphs: [led("You chose:", option.text), ...option.feedback.map(f => plain(f.text))] }] })));
  keep(keptTitle(`Check: ${segment.title}`));
  expected.push(segment.title, check.prompt, ...check.options.flatMap(option => [option.text, ...option.feedback.map(f => f.text)]));
  const asked = keptTitle(`Reflect: ${segment.title}`);
  // A recording that reads every question stays with every question.
  if (asked?.voice) { course.idea(asked.title, { say: asked.say, lines: segment.reflection, as: "over" }); keep(asked); expected.push(...segment.reflection); }
  else if (segment.reflection.length) { pairs(`Reflect: ${segment.title}`, segment.reflection); expected.push(...segment.reflection); }
});

const roles = extra => [...t.simulations].filter(sim => !extra || sim.version !== "all-staff").map(sim => [SHORT[sim.version], course.idOf(lessonOf(sim.version), 1)]);
course.lesson("Practice for your role");
course.chooser("Practice for your role", CHOOSE, roles());

const practice = sim => {
  const name = `${SHORT[sim.version]} practice`, lesson = lessonOf(sim.version), extra = true;
  course.lesson(`Practice: ${family(sim.version)}`);
  // A decision's address is known once the slides before it are made, so the buttons name it by this until then.
  const order = inOrder(sim), key = part => `${sim.version}:${part}`, at = Object.fromEntries(order.map(d => [d.id, key(d.id)])), done = key("done"), cast = sim.cast.map(who => who.label).join("; ");
  course.idea(`${name}: ${sim.title}`, { say: ["Your role.", sim.learner_role], lines: [sentences(sim.learner_role)[0]], as: "photo", extra, parts: [{ title: "Your role", texts: [sim.learner_role] }, { title: "Background", texts: [sim.background] }, { title: "In this example", texts: [cast] }] });
  keep(keptTitle(`${name}: ${sim.title}`));
  let met = 0, again = 0;
  const names = Object.fromEntries(order.map(d => [d.id, d.recovery ? `adjust your approach ${++again}` : `situation ${++met}`]));
  for (const d of order) {
    course.aim[key(d.id)] = course.next();
    course.told(`${name}: ${names[d.id]}`, d.setup, { extra, first: d.recovery ? "An opportunity to adjust your approach" : undefined });
    course.decision(`${name}: ${d.recovery ? `${names[d.id]}, decision` : names[d.id].replace("situation", "decision")}`, d.prompt, stableShuffle(d.choices, d.id).map(choice => ({
      text: choice.text, next: choice.next === "end" ? done : at[choice.next], onward: choice.next === "end" ? "See what you practiced" : `Continue: ${names[choice.next]}`,
      panels: [{ name: "what happens", paragraphs: [led("You chose:", choice.text), plain(choice.consequence)] }, { name: "coaching", paragraphs: choice.feedback.map(f => led(`${STYLE[f.style] ?? "Coaching"}.`, f.text)) }],
    })), { extra });
    expected.push(...sentences(d.setup), d.prompt, ...d.choices.flatMap(choice => [choice.text, choice.consequence, ...choice.feedback.map(f => f.text)]));
  }
  course.aim[key("done")] = course.next();
  pairs(`${name}: what you practiced`, sim.practiced, { extra });
  pairs(`${name}: apply this in your work`, sim.this_week, { extra });
  course.menu(`${name}: what next`, ["See another path", "Choose another role", "Go to your action plan"], [["See another path", at[order[0].id]], ["Choose another role", course.idOf(PRACTICE, 1)], ["Go to your action plan", course.idOf(END, 1)]], undefined, { extra });
  expected.push(sim.title, sim.learner_role, sim.background, ...sim.cast.map(who => who.label), ...sim.practiced, ...sim.this_week);
};
practice(t.simulations[0]);

course.lesson("Action plan and closing");
pairs("Your action plan", t.action_plan);
scene(t.closing);
for (const [i, file] of finished.files.entries()) course.file(`download${i + 1}x`, file.title, file.src, file.type, file.bytes);
const rows = [
  { label: "DHS Equity Analysis Toolkit", note: "Work through who a decision affects and how.", href: "/learn/equity-toolkit" },
  ...(finished.files.length ? [
    { label: "Facilitator guide", note: "Lead a conversation about this course.", files: [["Word", "download1x"]] },
    { label: "Full transcript", note: "Every word, with every role’s practice.", files: [["Word", "download2x"]] },
  ] : [
    { label: "Facilitator guide", note: "Lead a conversation about this training.", href: `/trainings/${id}/facilitator` },
    { label: "Transcript", note: "Every word of the training.", href: `/trainings/${id}/transcript` },
  ]),
  ...t.sources.map(s => ({ label: s.title, note: "A source of this training.", href: `/r/${s.slug}` })),
];
course.aim.RESOURCES = course.next(1);
course.menu("You’ve reached the end", "You’ve reached the end. Open the Resources, or go back to the course menu.", [["Resources", "RESOURCES"], ["Return to the course menu", "MENU"]]);
// Two of the Psychological Safety sources have names of two lines.
course.resources("Resources", rows, { size: id === "psychological-safety" ? 3 : 4 });
expected.push(...t.action_plan, ...t.sources.map(s => s.title));

course.lesson("More practice");
course.chooser("Practice for another role", "The same ideas, in the work of another role. Choose a role to begin.", roles(true), { extra: true });
others.forEach(practice);

course.finish({ minutes: t.minutes, expected });
