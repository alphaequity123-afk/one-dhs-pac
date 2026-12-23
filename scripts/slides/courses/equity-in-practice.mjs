/**
 * Puts the One DSD course "Equity in Practice" onto slides, in the look of the Toolkit slide course.
 *
 * The words are read from lib/elearning/equity-in-practice.ts, so none is retyped. Left out on purpose: the page's
 * note about answers staying in the browser. The pictures are the Toolkit course's own.
 *
 * Usage: node scripts/slides/courses/equity-in-practice.mjs
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { EQUITY_IN_PRACTICE_COURSE as C } from "../../../lib/elearning/equity-in-practice.ts";
import { splitSentences, spreadByCharacters, wrapWords } from "../../../lib/slides/captions.ts";
import { automaticOrder, panelsOpenedBy } from "../../../lib/slides/reading-order.ts";
import { checkSlideFile } from "../../../lib/slides/schema.ts";
import goalFile from "../../../data/equity-toolkit/equity-goals.json" with { type: "json" };
import * as c from "../toolkit/compose.mjs";
import { X, W } from "../toolkit/compose.mjs";
import { box, Draw, typeset } from "../toolkit/kit.mjs";
import * as layouts from "../toolkit/layouts.mjs";
import { OPENERS } from "../toolkit/lessons.mjs";
import { PHOTOS, viewOf } from "../toolkit/photos.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const out = join(root, "docs/slide-courses/equity-in-practice.slides.json");
/**
 * Kelly's recordings, one for each slide, with where each piece of the script starts in it. A recording is used only
 * while its slide's words are the words she read: an edited slide waits for a new recording rather than playing old words.
 */
const kellyFile = join(root, "data/slide-courses/equity-in-practice-kelly.json");
const kelly = existsSync(kellyFile) ? JSON.parse(readFileSync(kellyFile, "utf8")) : {};
const sha256 = text => createHash("sha256").update(text).digest("hex");
const ms = seconds => Math.round(seconds * 1000) / 1000;
/**
 * Captions for one piece of a recording: each sentence in as few cues as hold it in two lines, its words shared
 * evenly between them, so no cue is a lone word on screen for a moment. Timing is spread by characters inside the
 * piece, whose start and length come from the recording itself.
 */
function captionsFor(text, seconds) {
  const cues = [];
  for (const sentence of splitSentences(text)) {
    const words = sentence.split(" ");
    for (let count = 1; ; count++) {
      const target = sentence.length / count, groups = [[]];
      let used = 0;
      for (const word of words) {
        if (groups.length < count && used + word.length / 2 > target * groups.length && groups.at(-1).length) groups.push([]);
        groups.at(-1).push(word);
        used += word.length + 1;
      }
      const lines = groups.map(group => wrapWords(group.join(" ")));
      if (lines.every(entry => entry.length <= 2)) { cues.push(...lines.map(entry => entry.join("\n"))); break; }
    }
  }
  const starts = spreadByCharacters(cues.map(cue => cue.length), seconds);
  return cues.map((cue, i) => ({ start: starts[i], end: i + 1 < starts.length ? starts[i + 1] : ms(seconds), text: cue }));
}
const set = v => (typeof v === "string" ? typeset(v) : Array.isArray(v) ? v.map(set) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, e]) => [k, set(e)])) : v);
const course = set(C), [foundation, ...goalModules] = course.modules;
const goals = set(goalFile.goals);
const topic = title => { const t = foundation.topics.find(entry => entry.title === set(title)); if (!t) throw new Error(`no topic "${title}"`); return t; };
const link = (label, href, style = "body") => ({ style, runs: [{ text: label, href, strong: true }] });

// ---------------------------------------------------------------------------------------------------------------
// Slides: each is { title, say, draw(d, s, picture), pictures? }. The slide carries a few words; `say` is the course's
// own wording in full, which the player shows under "Slide text" and which is the script to record.

const lessons = [];
let lesson;
const startLesson = title => { lesson = { title, slides: [] }; lessons.push(lesson); };
const slide = (title, say, draw, pictures) => lesson.slides.push({ title: set(title), say: set(say).join("\n\n"), draw, pictures });
const idOf = (l, s) => `l${String(l).padStart(2, "0")}s${String(s).padStart(2, "0")}sl`;
const FILLS = ["navy", "blue", "light", "white"];

const beside = (title, say, items, pictures, options = {}) => slide(title, say, (d, s, p) => c.besidePhoto(d, s, p, set(items), { ladder: [48, 44, 40, 36, 32], alt: altFor(p, 1280 - (options.w ?? 576), 608), ...options }), pictures);
const halves = (title, say, parts) => slide(title, say, (d, s) => c.sideBySide(d, set(parts), c.open(d, s, { design: "two-halves" }), { ladder: [56, 52, 48, 44, 40, 36, 32, 30] }));
const bands = (title, say, rows) => slide(title, say, (d, s) => c.stacked(d, set(rows), c.open(d, s), { ladder: [48, 44, 40, 36, 32, 30, 28] }));
const thought = (title, say, lines) => slide(title, say, (d, s) => c.statement(d, { ...s, on_screen: set(lines) }, { sizes: [120, 112, 104, 96, 88, 80, 72, 64, 56] }));
const quiz = (title, say, prompt, items, feedback, best) => slide(title, say, (d, s) => layouts.question(d, { ...s, practice: set({ prompt, items, feedback, best_choice: best }) }));
const goOn = (title, say, words, buttons) => slide(title, say, (d, s) => c.menu(d, s, buttons.map(b => b[0]), buttons.map(b => b[1]), { lead: [words], cols: 1 }));
const opener = (title, say, label, lines, pictures) => slide(title, say, (d, s, p) => layouts.lessonTitle(d, { ...s, on_screen: [label, ...lines] }, 1, p, p.opens), pictures);
const objectives = (say, items, pictures, w, title = "What you’ll be able to do") => slide(title, say, (d, s, p) => c.goals(d, { ...s, on_screen: set(items) }, p, { w, alt: altFor(p, w, 608) }), pictures);
const full = f => `${f.title}. ${f.body}`;

const altFor = (p, w, h) => {
  const view = viewOf(p, w, h);
  if (view.shown >= 0.9) return undefined;
  return ["A meeting room.", "A person at work.", "Two people at work together.", "Three people at work together."][view.people] ?? "People at work together.";
};
const pic = (...names) => names.map(name => ({ ...PHOTOS[name], opens: OPENERS[Number(name)] }));
const ANY = Object.keys(PHOTOS);
const OUTLINE = idOf(1, 5);

// ----- Lesson 1: the foundation module ----------------------------------------------------------------------------
startLesson(foundation.label);
const minutes = course.modules.reduce((n, m) => n + m.minutes, 0);
slide(course.title, [course.title, course.eyebrow, `About ${minutes} minutes across ${course.modules.length} lessons · Start with the foundation module · Voluntary learning`, course.summary], (d, s, p) => {
  Object.assign(d, { design: "title", background: "navy" });
  c.photo(d, box(0, 0, 1280, 456), p, { alt: p.opens ?? p.alt, name: "Cover picture" });
  d.title(box(X, 496, W, 100));
  d.text("Who it is for", box(X, 624, W, 44), "For all DSD staff · Voluntary learning", { size: 32, role: "subtitle" });
}, pic("08", "12", "03", "07"));
beside("What this course covers", [course.summary], ["The DHS Equity Policy", "How our work connects", "The Equity Analysis Toolkit", "Six ADSA equity goals"], pic("map", "three talk", "01"), { style: "list" });
beside("Put this learning to use", [course.putToUse], ["Complete the foundation module", "Then choose three goal modules with your supervisor"], pic("calendar", "planner", "notebook"), { side: "right" });
halves("What you’ll practice", course.practice, [{ fill: "navy", head: "Foundation", items: ["One practice case", "Two policy checks"] }, { fill: "light", head: "Each goal", items: ["One check", "One five-minute action"] }]);
slide("Course outline", course.modules.flatMap(m => [`${m.label}: ${m.title} (${m.minutes} minutes)`, m.summary]), (d, s) => c.menu(d, s,
  ["Foundation", "1. Disparities", "2. Engagement", "3. Hiring", "4. Learning", "5. Contracts", "6. Communication"],
  course.modules.map((m, i) => (i ? idOf(i + 1, 1) : idOf(1, 6))), { cols: 2 }));
opener("Policy, connections and the Toolkit", [foundation.title, `${foundation.minutes} minutes`, foundation.summary], foundation.label, [`${foundation.minutes} minutes`], pic("12", "03", "07", "08"));
objectives(["What you’ll be able to do", ...foundation.objectives], ["Explain what the Equity Policy asks of you", "Trace equity direction from DHS to DSD", "Choose a full analysis or a scan", "Use the six steps on a real decision"], pic("04", "02", "09"), 480);

const chairTopic = topic("Pull up a chair"), chair = chairTopic.paragraphs;
thought("Pull up a chair", [chair[0]], ["Pull up a chair.", "A few minutes before you start."]);
beside("The daily reality", [chair[1]], ["34 staff interviews", "“Equity can feel like an extra assignment”"], pic("03b", "listening", "05c", "01b"), { ladder: [52, 48, 44] });
thought("A fair question", [chair[1]], ["Is this actually my job?", "Full caseloads. Tight deadlines. Shifting guidelines."]);
halves("The plain truth", [chair[2]], [{ fill: "navy", head: "Your part", items: ["An equity lens is part of everyday work"] }, { fill: "light", head: "DHS’s part", items: ["Tools and training"] }]);
thought("No special title needed", [chair[3]], ["Who does this help?", "Who might hit a roadblock? How will we check?"]);
bands("In short", chairTopic.points, ["Part of everyone’s daily work", "DHS (IID) → ADSA → DSD", "One foundation, then three goals"].map((words, i) => ({ fill: FILLS[i], words, bold: true })));

const how = topic("How this course works");
halves("How this course works", [how.intro], [{ fill: "navy", head: "Everyone", items: ["Takes the foundation module first"] }, { fill: "light", head: "Then", items: ["You and your supervisor pick three goals"] }]);
bands("Your pathway", how.cards.flatMap(card => [card.title, card.body]), [["Foundation", "Policy, connections, Toolkit"], ["Goals 1 to 3", "Disparities, engagement, hiring"], ["Goals 4 to 6", "Learning, contracts, communication"], ["For you", "Foundation, then your three goals"]].map(([head, words], i) => ({ fill: FILLS[i], head, words })));
beside("Decisions you make every week", how.after, ["Agreements, letters, rates, data, hiring", "The other goals still apply"], pic("notebook", "writing", "planner", "07"));

const why = topic("Why the DHS Equity Policy exists");
beside("Why the policy exists", [why.title, why.paragraphs[0]], ["It applies to every DHS employee", "Partners take it on through agreements"], pic("documents", "page", "reading", "02"), { side: "right" });
slide("What the policy sets out", [why.paragraphs[1]], (d, s, p) => c.besidePhoto(d, s, p, ["Equity committees", "Workforce and contracts", "Community engagement", "CLAS Standards", link(why.links[0].label, why.links[0].href)], { fill: "light", alt: altFor(p, 704, 608), ladder: [40, 36, 32] }), pic("three laptop", "leaflet", "12"));
bands("Part of daily work", [why.paragraphs[2], ...why.points], [{ fill: "navy", words: "Not a side assignment", bold: true }, { fill: "light", words: "DHS provides the toolkit, education and training" }]);
const pc1 = topic("Policy check 1");
quiz(pc1.title, [pc1.statement], "The Toolkit only applies to new statewide legislation and formal rule changes.", ["True", "False"], [full(pc1.wrong), full(pc1.right)], 2);

const connect = topic("How equity connects across DHS");
bands(connect.title, [connect.intro, ...connect.cards.flatMap(card => [card.title, card.body])], [["DHS", "Sets policy and requirements"], ["IID", "Keeps the Equity Outcome Map on track"], ["ADSA", "Turns outcomes into six goals"], ["DSD", "Puts the goals to work every week"]].map(([head, words], i) => ({ fill: FILLS[i], head, words })));

const barriers = topic("Naming the real barriers");
bands(barriers.title, [barriers.intro, ...barriers.cards.flatMap(card => [card.title, card.body])], [["Extra work", "Another form on a full day"], ["Who decides?", "Is it mine to flag?"], ["Missing data", "Hard to break down"], ["Workload", "Deadlines push decisions out"]].map(([head, words], i) => ({ fill: FILLS[i], head, words })));
thought("Not busywork", barriers.after, ["Not busywork.", "A quick, shared check before decisions lock in."]);

const rules = topic("Three rules before you write");
bands(rules.title, rules.paragraphs.slice(0, 3), [["Rule one", "One clear sentence, and the lock-in date"], ["Rule two", "Full analysis or equity scan?"], ["Rule three", "Start while choices are open"]].map(([head, words], i) => ({ fill: FILLS[i], head, words })));
halves("Which one do you need?", [rules.paragraphs[3]], [{ fill: "navy", head: "Full analysis", items: ["Major policies, new systems, payment formulas, standards"] }, { fill: "light", head: "Equity scan", items: ["Routine procedures, forms, short memos", [link(rules.links[0].label, rules.links[0].href)]] }]);

const steps = topic("The six core steps");
const firstStep = lesson.slides.length + 2;
slide(steps.title, [steps.intro], (d, s) => c.menu(d, s, steps.tabs.map(t => t.label), steps.tabs.map((_, i) => idOf(1, firstStep + i)), { cols: 2 }));
const ASKS = [["What are we trying to improve?", "Does it make life fairer?"], ["What do stories and numbers show?", "Who is left out?"], ["Did affected people help shape it?", "Is Tribal consultation needed?"], ["Who gains?", "Who gets extra hurdles?"], ["What is the rollout plan?", "Who can approve or change it?"], ["How will we check it works?", "How will we report back?"]];
steps.tabs.forEach((tab, i) => slide(tab.label, [tab.heading, ...tab.body], (d, s) => {
  const top = c.open(d, s, { design: "two-halves", room: c.marksRoom(6) });
  c.marks(d, top, { count: 6, now: [i], done: Array.from({ length: i }, (_, k) => k), numbered: true, says: `Step ${i + 1} of 6.` });
  c.thoughts(d, ASKS[i].map((words, k) => ({ fill: k ? "light" : "navy", words })), top, { ladder: [72, 64, 56, 52, 48] });
}));

const one = topic("Practice, part 1: reading the evidence");
beside("Practice: reading the evidence", [one.title, one.situation[0]], ["Two lead agencies", "How soon do services start?"], pic("05", "figures", "05b"), { ladder: [52, 48, 44] });
halves("Within 90 days", one.situation.slice(1, 3), [{ fill: "navy", head: "75%", items: ["Metro agency: 36 of 48 people have providers"] }, { fill: "light", head: "50%", items: ["Greater Minnesota agency: 24 of 48"] }]);
thought("The gap", [one.situation[3]], ["A 25-point gap.", "Numbers for practice. Look at data and engagement."]);
quiz("Your choice, part 1", [one.prompt, ...one.options.map(o => o.text)], "What should the team do first?",
  ["Retrain Greater Minnesota case managers on data entry", "Find the root cause with families and staff", "Require an 80% start rate within 60 days"],
  one.options.map(o => full(o.correct ? one.right : one.wrong)), 2);
const two = topic("Practice, part 2: benefits, burdens and continuity");
halves("Practice: a proposed fix", [two.title, ...two.situation], [{ fill: "navy", head: "What they found", items: ["Too few rural care workers", "Records lost in handoffs"] }, { fill: "light", head: "Proposed", items: ["Online-only matching site", "Cases close after 90 days"] }]);
quiz("Your choice, part 2", [two.prompt, ...two.options.map(o => o.text)], "What is the biggest equity problem?",
  ["Efficiency is worth any hurdle for families", "It adds hurdles and penalizes people for a shortage", "An online list will solve the staffing shortage"],
  two.options.map(o => `${(o.correct ? two.right : two.wrong).title}.`), 2);
bands("What a good check catches", [full(two.wrong), full(two.right)], ["Phone and paper options", "Better case handoffs", "No one loses approved support"].map((words, i) => ({ fill: FILLS[i], words, bold: true })));
const pc2 = topic("Policy check 2");
quiz(pc2.title, [pc2.statement], "Under a tight deadline, a team can decide first and complete the analysis afterward.", ["True", "False"], [full(pc2.wrong), full(pc2.right)], 2);

const res = topic("Resources and your next step"), [tools, next] = res.columns;
bands("Policy and tools", [res.title, tools.heading, ...tools.links.map(l => `${l.label}: ${l.note}`)], tools.links.map((l, i) => ({ fill: i % 2 ? "white" : "light", words: [link(l.label, l.href)] })));
slide("Your next steps", [next.heading, ...next.items], (d, s) => c.yourTurn(d, { ...s, on_screen: ["Pick three goals with your supervisor", "Complete those goal modules", "Ask the DSD equity team for coaching"] }));
thought("Foundation complete", res.closing, ["Thank you.", "My door is always open."]);
const done0 = "You’ve finished this lesson. Next, take the goal modules your team chose for its Three-Goal Work Plan, or continue in order.";
goOn("What comes next", [done0], "Take your team’s three goals.", [[`Next: Goal 1, ${goalModules[0].title}`, idOf(2, 1)], ["Course outline", OUTLINE]]);

// ----- Lessons 2 to 7: one for each goal ------------------------------------------------------------------------
const GOAL_PICTURES = [
  [pic("05", "03", "02"), pic("03b", "05c", "figures", "01b"), pic("04b", "front desk", "documents", "07b")],
  [pic("06", "08", "12"), pic("06b", "12b", "06c", "04b"), pic("06c", "talking", "listening", "07b")],
  [pic("07", "12", "03"), pic("10b", "hallway", "explaining", "14b"), pic("10c", "card", "08b", "writing")],
  [pic("09", "10", "04"), pic("05b", "09b", "calendar", "10b"), pic("09b", "notebook", "explaining", "05b")],
  [pic("11", "02", "04"), pic("11b", "one page", "documents", "08b"), pic("08b", "two pages", "report", "11b")],
  [pic("13", "09", "10"), pic("13b", "leaflets", "front desk", "reading"), pic("leaflet", "leaflets", "13b", "copier")],
];
/** The few words for each goal's slides. */
const SHORT = [
  { asks: ["Find the barrier.", "Then act with those who can."], example: ["An application asks for the same papers twice", "Compare the burden on each person"], questions: ["Who is affected, and who is missing?", "What rule or practice causes it?", "What would reduce the burden?"], desk: ["A rate change under review", "Can rural and metro providers keep going?"], steps: ["Break data down by region and community", "Work with rate and fiscal staff"], myth: "Showing that a disparity exists is enough to meet the policy.", action: "Check one report: who is missing?" },
  { asks: ["Partner early.", "Share influence, and report back."], example: ["Before changing guidance, ask its users", "What should they influence, and what support helps?"], questions: ["Who can influence this now?", "What barriers keep people out?", "How will they learn what changed?"], desk: ["A policy change is coming", "Hear from lived experience and Tribal Nations first"], steps: ["Engage while options are open; report back"], myth: "A 10-day comment period on a finished draft is authentic engagement.", action: "Write two questions for people affected." },
  { asks: ["Look at the whole staff journey.", "From hiring to staying."], example: ["Look at one job requirement", "Essential skill, or an unfair barrier?"], questions: ["Which requirements are essential?", "Who gets support to advance?", "What would show a change helps?"], desk: ["Your unit reviews onboarding", "Advancement and exit interviews too"], steps: ["Define an equitable workplace", "See how shared work affects who stays"], myth: "Equity in hiring begins and ends with diverse interview panels.", action: "Add the Policy and Toolkit to week-one onboarding." },
  { asks: ["Build skills.", "Then practice them."], example: ["After learning, protect time to rehearse", "Consult people before choosing"], questions: ["What practice should change?", "Who can get the time and tools?", "How will people try it and get feedback?"], desk: ["Who gets data tools and training?", "And leadership opportunities?"], steps: ["Build skills people use", "Check they apply them"], myth: "One equity webinar a year meets the learning goal.", action: "Block 30 minutes this month to practice an equity scan." },
  { asks: ["Apply equity analysis.", "With those who hold contract authority."], example: ["A short deadline or complex application", "Does it shut out smaller providers?"], questions: ["Who has a real chance to respond?", "Which requirements exclude without need?", "How will commitments be checked?"], desk: ["A grant or vendor contract", "What blocks small and culturally specific providers?"], steps: ["Find requirements that shut providers out", "Work with contract staff"], myth: "Contract managers can apply the Toolkit alone.", action: "Check one notice: can small providers respond in time?" },
  { asks: ["Plain, accessible information.", "People can find it and act on it."], example: ["Test a revised notice with its readers", "Can they find the next step?"], questions: ["Who needs this, and to do what?", "What creates barriers?", "Who fixes what doesn’t work?"], desk: ["Notices, portal screens, appeal letters", "Plain language, screen readers, translation"], steps: ["Test formats with users", "Weigh the risk of missed appeals"], myth: "Meeting contrast rules automatically meets the accessibility goal.", action: "Check one template’s reading level. Cut acronyms." },
];
goalModules.forEach((m, i) => {
  const n = i + 1, lessonNumber = i + 2, goal = goals.find(g => g.number === n), [intro, asks, desk] = GOAL_PICTURES[i], short = SHORT[i];
  const [asked, situation, toolkit, check, action] = m.topics;
  startLesson(`${m.label}: ${m.title}`);
  opener(m.title, [`${m.label}: ${m.title}`, `${m.minutes} minutes`, m.summary], m.label, [`${m.minutes} minutes`], intro);
  objectives(["What you’ll be able to do", ...m.objectives], [`Explain what goal ${n} asks`, "Apply the Toolkit steps", "Take one practical action"], [...(n === 1 ? desk : asks), ...asks, ...desk], 480, `Goal ${n}: what you’ll do`);
  thought(`Goal ${n}: what it asks`, [asked.title, `ADSA goal ${n}: “${goal.summary}”`, goal.focus], short.asks);
  beside(`Goal ${n}: an example`, [goal.example], short.example, asks, { side: "right" });
  bands(`Goal ${n}: questions to ask`, goal.questions, short.questions.map((words, k) => ({ fill: FILLS[k], words, bold: true })));
  beside(`Goal ${n}: at your desk`, [situation.title, ...situation.paragraphs], short.desk, desk);
  bands(`Goal ${n}: Toolkit steps`, [toolkit.title, ...toolkit.paragraphs], [...short.steps.map((words, k) => ({ fill: k ? "blue" : "navy", words, bold: true })), { fill: "light", words: [link(toolkit.links[0].label, toolkit.links[0].href)], h: 136 }]);
  quiz(`Goal ${n}: quick check`, [check.title, check.statement], short.myth, ["True", "False"], [full(check.wrong), full(check.right)], 2);
  slide(`Goal ${n}: your action`, [action.title, ...action.paragraphs], (d, s) => c.sideBySide(d, set([{ fill: "navy", head: "Your action", items: [short.action] }, { fill: "light", head: "Then", items: ["Add it to your Three-Goal Work Plan", [link(action.links[0].label, action.links[0].href)]] }]), c.open(d, s, { design: "two-halves" }), { ladder: [44, 40, 36, 32, 30] }));
  const after = goalModules[i + 1];
  const done = after ? "You’ve finished this lesson. Continue to the next goal, or return to the course overview to choose another." : "You’ve finished the last goal module. Return to the course overview to revisit any lesson.";
  goOn(`Goal ${n} finished`, [done], after ? "Goal finished." : "That was the last goal.", after ? [[`Next: Goal ${n + 1}, ${after.title}`, idOf(lessonNumber + 1, 1)], ["Course outline", OUTLINE]] : [["Course outline", OUTLINE]]);
});
bands("Sources and further reading", course.sources.map(s => s.label), course.sources.map((source, i) => ({ fill: i % 2 ? "white" : "light", words: [link(source.label, source.href)] })));

// ---------------------------------------------------------------------------------------------------------------
// Draw them

const failures = [], usedPictures = new Map(), recordings = [], waiting = [];
let number = 0;
const sections = lessons.map((entry, l) => {
  const times = new Map();
  let before;
  const slides = entry.slides.map((spec, i) => {
    let d, error, picture;
    const fresh = () => new Draw(l + 1, i + 1);
    const usable = (spec.pictures ? [...spec.pictures.filter(Boolean), ...pic(...ANY)] : [undefined])
      .filter(p => !p || (p.id !== before && (times.get(p.id) ?? 0) < 2));
    for (picture of usable) {
      d = fresh(); error = undefined;
      try { spec.draw(d, { title: spec.title }, picture); break; } catch (e) { error = e; }
    }
    if (error) failures.push(`lesson ${l + 1} slide ${i + 1} "${spec.title}": ${error.message.split("\n")[0]}`);
    const used = d.objects.find(o => o.kind === "picture")?.media;
    before = used;
    if (used) { times.set(used, (times.get(used) ?? 0) + 1); usedPictures.set(used, picture); }

    const panels = d.panels.map(({ order, ...panel }) => panel);
    const made = { id: d.id, number: ++number, title: spec.title, design: d.design, background: d.background, objects: d.objects, panels, narration: { script: spec.say } };
    const take = kelly[d.id], base = d.id.slice(0, 6);
    if (take && take.sha256 === sha256(spec.say)) {
      Object.assign(made.narration, { media: `${base}au`, captions: `${base}cc` });
      const cues = take.pieces.flatMap(piece => captionsFor(piece.text, piece.seconds).map(cue => ({ start: ms(piece.start + cue.start), end: ms(Math.min(piece.start + cue.end, take.seconds)), text: cue.text })));
      recordings.push({ id: `${base}au`, kind: "audio", src: `/slide-courses/equity-in-practice/kelly/${d.id}.mp3`, type: "audio/mpeg", bytes: take.bytes, seconds: take.seconds },
        { id: `${base}cc`, kind: "captions", type: "text/vtt", bytes: 0, cues });
    } else waiting.push(spec.title);
    const byId = new Map(d.objects.map(o => [o.id, o])), wanted = [];
    for (const id of d.order) wanted.push(id);
    const automatic = automaticOrder(made, id => usedPictures.get(id));
    if (wanted.length !== automatic.length || wanted.some((id, n) => id !== automatic[n])) made.readingOrder = wanted;
    return made;
  });
  return { id: `lesson${String(l + 1).padStart(2, "0")}sec`, title: set(entry.title), slides };
});
if (failures.length) { console.error(`${failures.length} slides cannot be drawn:\n  ${failures.join("\n  ")}`); process.exit(1); }

const media = [...usedPictures.values()].map(({ id, src, width, height, alt }) => ({ id, kind: "picture", src, type: "image/webp", bytes: statSync(join(root, "public", src)).size, width, height, alt }));
const coverMedia = sections[0].slides[0].objects.find(o => o.kind === "picture");
const file = { format: "slide-course", version: 1, course: {
  id: "equityinpractice", slug: "equity-in-practice", title: course.title, summary: course.summary,
  minutes: course.modules.reduce((n, m) => n + m.minutes, 0), language: "en", cover: { media: coverMedia.media, alt: coverMedia.alt ?? media.find(x => x.id === coverMedia.media).alt },
  look: "dhs-1", resume: "offer", nextNumber: number + 1, values: [], sections, downloads: [], media: [...media, ...recordings],
} };
const checked = checkSlideFile(file);
if (!checked.ok) { console.error(`${checked.problems.length} problems:\n  ${checked.problems.slice(0, 30).join("\n  ")}`); process.exit(1); }
writeFileSync(out, `${JSON.stringify(file, null, 1)}\n`);
console.log(`Kelly's narration: ${recordings.length / 2} of ${number} slides${waiting.length ? `; waiting for a recording: ${waiting.slice(0, 5).join("; ")}${waiting.length > 5 ? " …" : ""}` : ""}.`);
console.log(`${number} slides in ${sections.length} lessons (${sections.map(s => s.slides.length).join(", ")}); ${media.length} pictures.`);

// Every word the page course shows must be on a slide or in its text.
const tidy = text => text.replace(/\u00a0/g, " ").replace(/\s+/g, " ").toLowerCase();
const said = tidy(sections.flatMap(section => section.slides.flatMap(s => [s.title, s.narration.script, JSON.stringify(s.objects.map(o => o.paragraphs ?? []).flat().map(p => p.runs.map(r => r.text).join(""))), ...s.objects.flatMap(o => (o.kind === "question" ? o.question.choices.map(choice => JSON.stringify(choice.feedback)) : []))])).join(" "));
const shown = [];
const walk = (v, k) => { if (typeof v === "string") { if (!["id", "kind", "href", "basePath", "answer", "note"].includes(k)) shown.push(v); } else if (Array.isArray(v)) v.forEach(e => walk(e, k)); else if (v && typeof v === "object") Object.entries(v).forEach(([key, e]) => walk(e, key)); };
walk({ ...course, note: undefined });
const missing = shown.filter(text => !said.includes(tidy(text)));
console.log(`${shown.length - missing.length} of ${shown.length} pieces of text kept word for word.`);
for (const text of missing) console.log("  MISSING:", text.slice(0, 160));

// How many words stand on each slide, its title aside. Practice questions are counted apart.
const words = v => (typeof v === "string" ? v.split(/\s+/).filter(w => /[A-Za-z0-9]/.test(w)).length : 0);
const onSlide = o => (o.paragraphs ?? []).reduce((n, p) => n + p.runs.reduce((m, r) => m + words(r.text), 0), 0) + words(o.label);
const counts = [], quizzes = [];
for (const s of sections.flatMap(section => section.slides)) {
  const q = s.objects.find(o => o.kind === "question");
  if (q) quizzes.push(words(q.question.prompt) + q.question.choices.reduce((n, choice) => n + words(choice.text), 0));
  else counts.push({ n: s.objects.filter(o => o.reading !== "skip").reduce((sum, o) => sum + onSlide(o), 0), title: s.title, buttons: s.objects.some(o => o.kind === "button") });
}
const sorted = counts.map(x => x.n).sort((x, y) => x - y);
console.log(`Words on a slide: middle ${sorted[sorted.length >> 1]}, most ${sorted.at(-1)}; over 30: ${counts.filter(x => x.n > 30).map(x => `${x.title} (${x.n}${x.buttons ? ", buttons" : ""})`).join("; ") || "none"}. Practice questions: ${Math.min(...quizzes)} to ${Math.max(...quizzes)}.`);
