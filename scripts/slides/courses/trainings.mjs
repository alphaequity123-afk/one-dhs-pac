/**
 * Puts a training that was written as pages onto slides: every scene, its check and reflection, the workplace practice
 * for all eleven roles with every choice, what happens and the coaching, the action plan and the sources. The words are
 * read from data/trainings/built/, so none is retyped, and the course is laid out like the Cultural Humility slide course.
 *
 * A role's spoken introduction is left out: the page leaves it out too (app/trainings/[id]/page.tsx, 2026-12-20).
 *
 * Usage: node scripts/slides/courses/trainings.mjs psychological-safety|assertive-communication [--items]
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { stableShuffle } from "../../../lib/trainings/order.ts";
import { JOB_FAMILIES } from "../../../lib/workforce/matrix.ts";
import { sentences, SlideCourse } from "./course-kit.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const id = process.argv[2];
const t = JSON.parse(readFileSync(join(root, `data/trainings/built/${id}.json`), "utf8"));
const COURSES = {
  "psychological-safety": { id: "psychsafety", heads: [[0.105, 0.2, 0.26, 0.4], [0.365, 0.495, 0.215, 0.42], [0.505, 0.595, 0.25, 0.41], [0.69, 0.8, 0.295, 0.49]] },
  "assertive-communication": { id: "assertivetalk", heads: [[0.195, 0.39, 0.02, 0.39], [0.765, 0.99, 0.02, 0.48]] },
};
const own = COURSES[id];
if (!own) throw new Error(`Name one of: ${Object.keys(COURSES).join(", ")}`);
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
const course = new SlideCourse({ id: own.id, slug: id, title: t.title, summary });
const hero = { id: "pichero01", src: t.hero.src.replace(".png", ".upscaled-4k.webp"), alt: t.hero.alt, heads: own.heads, shape: 1.5, width: 3840, height: 2560 };
const expected = [t.title, t.subtitle, t.summary, ...t.objectives, CHOOSE];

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

const scene = (entry, pictures) => {
  const [title, ...points] = entry.on_screen;
  course.recorded(title === t.title ? `Welcome to ${title}` : title, entry.narration, points.length ? points : [entry.on_screen[0]], pictures);
  expected.push(...entry.on_screen, entry.narration);
};

course.lesson("Start");
course.coverWith(hero, [t.title, t.subtitle, t.summary], [t.subtitle]);
course.points("What you will practice", t.objectives);
course.menu("Course menu", [...t.segments.map((s, i) => `${i + 1}. ${s.title}`), "Practice for your role", "Your action plan"], [...t.segments.map((s, i) => [`${i + 1}. ${s.title}`, course.idOf(i + 2, 1)]), ["Practice for your role", course.idOf(PRACTICE, 1)], ["Your action plan", course.idOf(END, 1)]]);

t.segments.forEach((segment, i) => {
  course.lesson(`${i + 1}. ${segment.title}`);
  for (const entry of segment.scenes) scene(entry);
  const { check } = segment, options = stableShuffle(check.options, check.prompt);
  course.decision(`Check: ${segment.title}`, check.prompt, options.map(option => ({ text: option.text, next: "next", panels: [{ paragraphs: [led("You chose:", option.text), ...option.feedback.map(f => plain(f.text))] }] })));
  expected.push(segment.title, check.prompt, ...check.options.flatMap(option => [option.text, ...option.feedback.map(f => f.text)]));
  if (segment.reflection.length) { course.reading(`Reflect: ${segment.title}`, segment.reflection, listed(segment.reflection), { ladder: [44, 40, 36, 34, 32, 30, 28] }); expected.push(...segment.reflection); }
});

const roles = extra => [...t.simulations].filter(sim => !extra || sim.version !== "all-staff").map(sim => [SHORT[sim.version], course.idOf(lessonOf(sim.version), 1)]);
course.lesson("Practice for your role");
course.chooser("Practice for your role", CHOOSE, roles());

const practice = sim => {
  const name = `${SHORT[sim.version]} practice`, lesson = lessonOf(sim.version), extra = true;
  course.lesson(`Practice: ${family(sim.version)}`);
  const order = inOrder(sim), at = Object.fromEntries(order.map((d, k) => [d.id, course.idOf(lesson, 3 + k * 2)])), done = course.idOf(lesson, 3 + order.length * 2);
  course.reading(`${name}: ${sim.title}`, ["Your role.", sim.learner_role], [strong(`${LEVEL[sim.level]} · ${family(sim.version)}`), led("Your role.", sim.learner_role)], { extra });
  course.reading(`${name}: background`, [sim.background, `In this example: ${sim.cast.map(who => who.label).join("; ")}`], [plain(sim.background), led("In this example:", sim.cast.map(who => who.label).join("; "))], { extra });
  let met = 0, again = 0;
  const names = Object.fromEntries(order.map(d => [d.id, d.recovery ? `adjust your approach ${++again}` : `situation ${++met}`]));
  for (const d of order) {
    course.reading(`${name}: ${names[d.id]}`, d.setup, [...(d.recovery ? [strong("An opportunity to adjust your approach")] : []), plain(d.setup)], { extra });
    course.decision(`${name}: ${d.recovery ? `${names[d.id]}, decision` : names[d.id].replace("situation", "decision")}`, d.prompt, stableShuffle(d.choices, d.id).map(choice => ({
      text: choice.text, next: choice.next === "end" ? done : at[choice.next], onward: choice.next === "end" ? "See what you practiced" : `Continue: ${names[choice.next]}`,
      panels: [{ name: "what happens", paragraphs: [led("You chose:", choice.text), plain(choice.consequence)] }, { name: "coaching", paragraphs: choice.feedback.map(f => led(`${STYLE[f.style] ?? "Coaching"}.`, f.text)) }],
    })), { extra });
    expected.push(d.setup, d.prompt, ...d.choices.flatMap(choice => [choice.text, choice.consequence, ...choice.feedback.map(f => f.text)]));
  }
  course.reading(`${name}: what you practiced`, sim.practiced, listed(sim.practiced), { extra });
  course.reading(`${name}: apply this in your work`, sim.this_week, listed(sim.this_week), { extra });
  course.menu(`${name}: what next`, ["See another path", "Choose another role", "Go to your action plan"], [["See another path", at[order[0].id]], ["Choose another role", course.idOf(PRACTICE, 1)], ["Go to your action plan", course.idOf(END, 1)]], undefined, { extra });
  expected.push(sim.title, sim.learner_role, sim.background, ...sim.cast.map(who => who.label), ...sim.practiced, ...sim.this_week);
};
practice(t.simulations[0]);

course.lesson("Action plan and closing");
course.points("Your action plan", t.action_plan);
scene(t.closing);
course.links("Sources and guides", ["Each title opens the reading in a new tab."], [...t.sources.map(s => ({ href: `/r/${s.slug}`, label: s.title, say: s.title })), { href: `/trainings/${id}/facilitator`, label: "Facilitator guide", say: "Facilitator guide" }, { href: `/trainings/${id}/transcript`, label: "Transcript", say: "Transcript" }]);
expected.push(...t.action_plan, ...t.sources.map(s => s.title));

course.lesson("More practice");
course.chooser("Practice for another role", "The same ideas, in the work of another role. Choose a role to begin.", roles(true), { extra: true });
others.forEach(practice);

course.finish({ minutes: t.minutes, expected });
