/**
 * The leadership collection as slide courses (program owner, December 23, 2026): a short opening course, and one course for
 * each of the 16 styles, in two groups, "Lead for equity" and "Use with care".
 *
 * Every course asks the same two questions: how does this style advance equity, and where can it get in the way? The
 * program owner narrates. Each course asks for the person's role, shows an example from their job family and one from the
 * CLAS Standards, lets them try one decision with no score, and ends with a personal commitment and the Resources.
 *
 * The script and the new examples are in outlines/leadership-voice-*.mjs. Every word of the style's page in the guide is
 * behind a "Learn more" or an "Open" button, and the style's recorded conversation can be heard whole, as an extra.
 *
 * A recording plays where its file is in public/learning-media/leadership-voice/. Where there is none, the slide has the
 * script as its text and stays silent. docs/slide-courses/leadership-narration.json lists every recording and its words.
 *
 * Usage: node --experimental-strip-types scripts/slides/courses/leadership-style.mjs servant   (or "start-here", or "all")
 */
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { momentFor } from "../../../lib/leadership/in-the-moment.ts";
import { FINDER_QUESTIONS } from "../../../lib/leadership/style-finder.ts";
import * as c from "../toolkit/compose.mjs";
import { RIGHT, X } from "../toolkit/compose.mjs";
import { box, setHeight, STAGE } from "../toolkit/kit.mjs";
import * as layouts from "../toolkit/layouts.mjs";
import { sentences, set } from "./course-kit.mjs";
import { altFor, LessonCourse } from "./lesson-kit.mjs";
import { STYLES } from "./outlines/leadership-styles.mjs";
import { ROLES, SAID, SHARED, START } from "./outlines/leadership-voice-0.mjs";
import { EQUITY } from "./outlines/leadership-voice-1.mjs";
import { CARE } from "./outlines/leadership-voice-2.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const json = path => JSON.parse(readFileSync(join(root, path), "utf8"));
const guide = json("lib/leadership/styles/guide.json"), podcasts = json("lib/leadership/style-podcasts.json"), clas = json("data/clas-curriculum/curriculum.json").standards;
const styleOf = slug => guide.styles.find(entry => entry.slug === slug), WORDS = { ...EQUITY, ...CARE };
const cap = text => text[0].toUpperCase() + text.slice(1), curl = text => text.replace(/'/g, "’");
const seconds = stamp => stamp.split(":").reduce((sum, part) => sum * 60 + Number(part), 0);
const cuesOf = path => readFileSync(join(root, "public", path), "utf8").replace(/\r/g, "").split(/\n\n+/).map(block => /(\S+) --> (\S+)[^\n]*\n([\s\S]+)/.exec(block)).filter(Boolean).map(([, start, end, text]) => ({ start: seconds(start), end: seconds(end), text: text.replace(/\n/g, " ").trim() }));
const narration = {};

class LeadershipCourse extends LessonCourse {
  constructor(options) { super(options); this.values = [{ id: "myrolechosen", name: "My role", type: "text", start: "" }]; }
  /** The program owner's words on the slide just made. `shared`: a passage every course uses, recorded once. */
  speak(key, text, { shared = false, note } = {}) {
    const src = `/learning-media/leadership-voice/${shared ? "shared" : this.slug.replace(/^leadership-/, "")}/${key}.mp3`, slide = this.last.slides.at(-1), said = curl(text);
    if (narration[src] && narration[src] !== said) throw new Error(`${src} has two scripts.`);
    narration[src] = said;
    slide.say = said;
    if (existsSync(join(root, "public", src))) slide.voice = { src, ...(existsSync(join(root, "public", src.replace(/mp3$/, "vtt"))) ? { cues: cuesOf(src.replace(/mp3$/, "vtt")) } : {}), ...(note ? { note } : {}) };
    return this;
  }

  /** The person's role: kept for this visit only, and used by `forMyRole`. */
  chooseRole() {
    this.roleSlide = this.next();
    this.slide("Which role is closest to yours?", "", (d, s) => {
      const top = c.open(d, s, { background: "light" }), all = [...ROLES, ["other", "Another role"]], h = 68, gap = 14, first = top + 88;
      d.words("What to do", { x: X, y: top + 24, w: RIGHT - X, h: 52 }, "Choose one. You don’t need a title to lead.", { on: "light", ladder: [32, 30, 28], role: "body" });
      all.forEach(([id, label], i) => d.button(label, box(X + (i % 2) * 572, first + Math.floor(i / 2) * (h + gap), 548, h), label, [{ do: "set-value", value: "myrolechosen", to: id }, { do: "go-to", slide: "next" }], "secondary"));
    });
  }
  /** One example for each job family. The button opens the one for the role chosen at the start. */
  forMyRole(title, line, examples, thing = "example") {
    this.slide(title, "", [600, 680].map(w => (d, s, p) => {
      const top = c.open(d, s, { design: "words-on-navy" }), h = STAGE.h - top;
      d.field("Field", box(0, top, w, h), "navy");
      d.words("Words", { x: X, y: top + 28, w: w - X - 56, h: h - 284 }, [line], { on: "navy", ladder: [44, 40, 38, 36, 34, 32], role: "body" });
      const all = this.layers(d, "All 11 roles", ROLES.map(([, name], i) => ({ texts: [`${name}. ${examples[i]}`] })));
      const own = ROLES.map(([, name], i) => this.layers(d, name, [{ texts: [examples[i]] }]));
      d.button(`Open the ${thing} for my role`, box(X, 720 - 224, w - X - 56, 96), `Open the ${thing} for my role`, [], "primary");
      const is = to => ({ value: "myrolechosen", is: "equal", to });
      const button = d.objects.at(-1);
      button.when = [...ROLES.map(([id], i) => ({ onlyIf: { all: [is(id)] }, then: [{ do: "show-panel", panel: own[i] }] })), { onlyIf: { any: [is(""), is("other")] }, then: [{ do: "show-panel", panel: all }] }];
      d.button("See all 11 roles", box(X, 720 - 108, w - X - 56, 72), "See all 11 roles", [{ do: "show-panel", panel: all }], "secondary");
      c.photo(d, box(w, top, STAGE.w - w, h), p, { alt: altFor(p, STAGE.w - w, h) });
    }), { pictures: this.photos() });
  }
  /** One decision to try. Every choice has its feedback; none is marked right or wrong, because nobody is being judged. */
  tryOne(title, prompt, options) {
    this.slide(title, "", (d, s) => layouts.question(d, { ...s, practice: set({ prompt, items: options.map(o => o.text), feedback: options.map(o => o.feedback) }) }));
  }
  /** Three commitments. Choosing one shows it large, to write down. Nothing is saved. */
  commitment(items) {
    this.slide("My commitment", "", [30, 28, 26].map(size => (d, s) => {
      const top = c.open(d, s, { background: "light" }), room = Math.floor((STAGE.h - top - 100) / items.length);
      d.words("What to do", { x: X, y: top + 24, w: RIGHT - X, h: 52 }, "Choose one for this week. It’s only for you.", { on: "light", ladder: [32, 30, 28], role: "body" });
      items.forEach((text, i) => {
        const y = top + 92 + i * room, words = set(text);
        const panel = d.panel(`My commitment, choice ${i + 1}`, "My commitment", box(16, 120, 1248, 584), () => {
          d.text("Commitment", box(48, 250, 1184, 260), [{ style: "body", runs: [{ text: words, strong: true }] }], { size: [44, 40, 38, 36, 34].find(at => setHeight([{ style: "body", runs: [{ text: words, strong: true }] }], at, 1184) <= 250) ?? 34 });
          d.text("Keep it", box(48, 540, 1184, 110), [set("Write it down and put it where you’ll see it tomorrow. Then tell one person you trust.")], { size: 30 });
        });
        d.field(`Row ${i + 1}`, box(X, y, RIGHT - X, room - 16), "white");
        d.words(`Commitment ${i + 1}`, { x: X + 32, y: y + 24, w: 846, h: room - 64 }, words, { on: "white", ladder: [size], valign: "middle" });
        d.button(`Choose commitment ${i + 1}`, box(RIGHT - 228, y + Math.round((room - 16 - 68) / 2), 200, 68), `Choose ${i + 1}`, [{ do: "show-panel", panel: panel.id }], "primary");
      });
    }));
  }
  /** Names that open whole texts, as `explore`, said by the program owner. */
  open(title, line, items) { this.explore(title, line, items); return this; }
  guideFiles() {
    const files = kind => `/downloads/leadership/one-dhs-leadership-styles-guide.${kind}`, bytes = path => statSync(join(root, "public", path)).size;
    this.file("guidewordfile", "Leadership styles guide", files("docx"), "application/vnd.openxmlformats-officedocument.wordprocessingml.document", bytes(files("docx")));
    this.file("guidepdffile", "Leadership styles guide", files("pdf"), "application/pdf", bytes(files("pdf")));
  }
}
const TOOLKIT = { label: "DHS Equity Analysis Toolkit", note: "Work through who a decision affects and how.", href: "/learn/equity-toolkit" };
const CLAS = { label: "CLAS Standards course", note: "All 15 standards, one at a time.", href: "/learn/slides/clas-standards" };
const GUIDE = { label: "Leadership styles guide", note: "All 16 styles, to keep.", files: [["Word", "guidewordfile"], ["PDF", "guidepdffile"]] };
const MUSIC = "Music plays with the narration.";

export function build(slug) {
  const style = styleOf(slug), podcast = podcasts[slug], plan = STYLES[slug], w = WORDS[slug], said = SAID[slug], moment = momentFor(slug, "dhs"), { look, swot, impact } = style;
  const expected = [style.summary, style.staff, style.opener, ...look.paragraphs, look.behaviors_intro, ...look.behaviors.flatMap(b => [b.label, b.text]), ...Object.values(swot).flat(), ...impact.intro, ...impact.points.flatMap(p => [p.title, ...p.text]), impact.what_to_do_intro, ...impact.what_to_do.flatMap(d => [d.label, d.text]),
    ...sentences(moment.situation), moment.question, ...moment.responses.flatMap(r => [r.text, r.feedback, r.staff, r.service]), moment.reflection, moment.tryThisWeek, ...podcast.turns.map(turn => turn.text), ...w.roles.map(curl), ...w.commits.map(curl)].filter(Boolean);
  const course = new LeadershipCourse({ id: plan.id, slug: `leadership-${slug}`, title: style.name, summary: style.summary });
  course.photoTurn = [...slug].reduce((sum, letter) => sum * 7 + letter.charCodeAt(0), 0) % 50;
  const points = tone => impact.points.filter(point => point.tone === tone).map(point => [point.title, [{ texts: [cap(point.text[0]), ...point.text.slice(1)] }]]);

  course.lesson("Welcome");
  course.cover("", style.summary, "", plan.pictures); course.speak("welcome", SHARED.welcome, { shared: true, note: MUSIC });
  course.idea("Two questions to keep with you", { lines: ["How does it advance equity?", "Where can it get in the way?"], as: "pair", parts: [{ texts: [style.opener] }] });
  course.speak("questions", `This one is about ${said.toLowerCase()}. Keep two questions with you. How does it advance equity? And where can it get in the way? This is for your own awareness. Nothing is scored.`);
  course.chooseRole(); course.speak("role", SHARED.role, { shared: true });

  course.lesson("The style");
  course.idea("What it is", { lines: w.what, parts: [{ texts: [style.summary, ...look.paragraphs] }], as: w.what.length > 1 ? "over" : "photo", pictures: plan.pictures.slice(1) }); course.speak("what", w.whatSay);
  course.open("What you might notice", "Five things to look for. Open each one.", look.behaviors.map(({ label, text }, i) => [label, [{ texts: [...(i || !look.behaviors_intro ? [] : [look.behaviors_intro]), text] }]])); course.speak("notice", SHARED.notice, { shared: true });
  course.idea("What it means for staff", { lines: [style.staff], as: "photo" }); course.speak("staff", w.staffSay);
  course.idea("Where it helps", { lines: w.helps, as: "photo", parts: [{ title: "Where it helps", texts: swot.helps }, { title: "When to use it on purpose", texts: swot.on_purpose }] }); course.speak("helps", w.helpsSay);
  course.idea("Where it falls short", { lines: w.short, as: "big", parts: [{ title: "Where it falls short", texts: swot.falls_short }, { title: "What it puts at risk", texts: swot.at_risk }] }); course.speak("short", w.shortSay);

  course.lesson("Equity");
  const helps = points("help");
  course.idea("How it can advance equity", { lines: [w.equity], as: "big", parts: [{ texts: impact.intro }] }); course.speak("equity", w.equitySay);
  if (helps.length) { course.open("Ways it advances equity", "Open each one.", helps); course.speak("ways", SHARED.ways, { shared: true }); }
  course.idea("Where it can get in the way", { lines: [w.risk], as: "photo" }); course.speak("risk", w.riskSay);
  course.open("What to watch for", "Open each one.", points("risk")); course.speak("harms", SHARED.harms, { shared: true });

  course.lesson("At work");
  course.forMyRole("In work like yours", "What this style can look like in your role", w.roles.map(curl)); course.speak("your-work", SHARED.yourWork, { shared: true });
  const [n, headline, clasSay] = w.clas;
  course.idea(`An example: CLAS Standard ${n}`, { lines: [headline], as: "photo", parts: [{ texts: [`CLAS Standard ${n}: ${clas.find(entry => entry.number === n).focus}.`, curl(clasSay)] }] }); course.speak("clas", clasSay);
  const from = course.last.slides.length;
  course.told("A moment at work", moment.situation);
  course.last.slides.slice(from).forEach((slide, i) => { const keep = course.last.slides; course.last.slides = keep.slice(0, from + i + 1); course.speak(`moment-${i + 1}`, slide.say); course.last.slides = keep; });
  course.tryOne("What would you do?", moment.question, moment.responses.map(r => ({ text: r.text, feedback: r.feedback }))); course.speak("choice", SHARED.choice, { shared: true });
  course.open("How each choice lands", "Open a choice to see what it does for staff and for the people you serve.", moment.responses.map((r, i) => [`The ${["first", "second", "third"][i]} choice`, [{ texts: [r.text, `For staff: ${r.staff}`, `For the people you serve: ${r.service}`] }]])); course.speak("lands", SHARED.lands, { shared: true });

  course.lesson("Take it with you");
  const labels = { directive: ["Explain the reason", "Check who gets told and who gets trusted", "Look back together afterward"], authoritarian: ["Give people a safe way to report", "Get feedback from every side", "Write down the reasons for decisions"] }[slug];
  course.open("What to do", "Three things to do. Open each one.", impact.what_to_do.map((entry, i) => [entry.label.length > 74 ? entry.label.replace(/^Train leaders on the difference between .*/, "Teach real delegation, not abandonment") : entry.label || labels[i], [{ texts: [...(entry.label.length > 74 ? [`${entry.label}.`] : []), ...(i || !impact.what_to_do_intro ? [] : [impact.what_to_do_intro]), entry.text] }]])); course.speak("actions", SHARED.actions, { shared: true });
  course.idea("A question to carry with you", { lines: [moment.reflection], as: "photo" }); course.speak("reflection", `Here's a question to carry with you. ${moment.reflection}`);
  course.idea("Tomorrow", { lines: [w.tomorrow], as: "big" }); course.speak("tomorrow", w.tomorrowSay);
  course.commitment([moment.tryThisWeek, ...w.commits.map(curl)]); course.speak("commit", SHARED.commit, { shared: true });
  course.slide("Listen to a conversation", podcast.turns.map(turn => `${turn.speaker}: ${turn.text}`), [576, 720].map(width => (d, s, p) => c.besidePhoto(d, s, p, set(["Optional", "Two people talk this style through", `About ${podcast.minutes} minutes`]), { w: width, fill: "light", ladder: [44, 40, 36, 34, 32], alt: altFor(p, 1280 - width, 608) })), { pictures: course.photos(["talking"]), voice: { src: podcast.src, cues: cuesOf(podcast.captions) }, extra: true });
  course.menu("Thank you", "", [["Resources", "RESOURCES"], ["Return to the first slide", course.idOf(1, 1)]]); course.speak("close", w.closeSay, { note: MUSIC });
  course.guideFiles();
  const RESOURCES = course.resources("Resources", [TOOLKIT, { label: `${style.name}: the full page`, note: "Everything in this course on one page.", href: `/learn/leadership/styles/${slug}` }, { label: "The leadership collection", note: "The opening course and all 16 styles.", href: "/learn/leadership#collection" }, GUIDE, CLAS, ...style.related.slice(0, 1).map(styleOf).map(other => ({ label: other.name, note: "Often compared with this style.", href: `/learn/slides/leadership-${other.slug}` }))], { size: 3 });
  course.aim = { RESOURCES };
  course.finish({ minutes: 15, expected });
}

export function start() {
  const course = new LeadershipCourse({ id: "stylestarthere", slug: "leadership-start-here", title: "Know your leadership style", summary: "Notice the style you reach for, what it feels like to others, and where it can advance equity." }), t = START.slides;
  course.photoTurn = 11;
  course.lesson("Welcome");
  course.cover("", "Start here: your style, and its effect on others", "", ["three talk", "12"]); course.speak("welcome", START.welcome, { note: MUSIC });
  course.idea("Two questions to keep with you", { lines: t.questions, as: "pair" }); course.speak("questions", t.questionsSay);
  course.chooseRole(); course.speak("role", "First, choose the role closest to yours. You don't need a title to lead. Later on, I'll show you a question for work like yours.");
  course.lesson("Your style");
  course.idea("What a leadership style is", { lines: t.what, as: "over" }); course.speak("what", t.whatSay);
  course.idea("More than one", { lines: t.many, as: "big" }); course.speak("many", t.manySay);
  const finder = [["deadline", "When the deadline moves"], ["mistake", "When someone makes a mistake"], ["unfair", "When a result looks unfair"]];
  const names = slugs => slugs.map(slug => styleOf(slug).name.replace(/ leadership$/, "")).join("; ");
  finder.forEach(([id, title], i) => {
    const q = FINDER_QUESTIONS.find(entry => entry.id === id);
    course.open(title, q.prompt.replace(/ You…$/, " What do you usually do?"), q.options.map(o => [o.text, [{ texts: [o.text, `Styles worth exploring: ${names(o.styles)}.`, ...o.styles.map(slug => styleOf(slug).staff)] }]]));
    if (i) course.speak(`finder-${i + 1}`, `${["", "Here's another one.", "And one more."][i]} ${q.prompt.replace(/ You…$/, " What do you usually do?")}`); else course.speak("finder-1", t.finderSay);
  });
  course.lesson("Your effect on others");
  course.idea("Two sides of the same moment", { lines: t.effect, as: "pair" }); course.speak("effect", t.effectSay);
  const felt = group => Object.keys(group).map(slug => [SAID[slug].replace(/ leadership$/, ""), [{ texts: [styleOf(slug).summary, styleOf(slug).staff] }]]);
  course.open("What it can feel like: Lead for equity", "Open a style.", felt(EQUITY).slice(0, 9)); course.speak("felt-1", t.effectOpen);
  course.open("What it can feel like: Use with care", "Open a style.", felt(CARE)); course.speak("felt-2", "And here is the second group. Read these with the same open mind. Most of us will find ourselves in both.");
  course.forMyRole("A question for your role", "Where your style reaches other people", START_ROLES.map(curl), "question"); course.speak("your-work", "Now bring it into your own work. Open the question for your role, and give it a minute before you move on.");
  course.lesson("The collection");
  course.idea("Two groups of styles", { lines: t.groups, as: "pair", parts: [{ title: "Lead for equity", texts: Object.keys(EQUITY).map(slug => `${styleOf(slug).name}. ${styleOf(slug).summary}`) }, { title: "Use with care", texts: Object.keys(CARE).map(slug => `${styleOf(slug).name}. ${styleOf(slug).summary}`) }] }); course.speak("groups", t.groupsSay);
  course.idea("Styles, not people", { lines: t.person, as: "big" }); course.speak("person", t.personSay);
  course.idea("The CLAS Standards", { lines: [t.clas[1]], as: "photo" }); course.speak("clas", t.clasSay);
  course.idea("A moment at work", { lines: [t.moment], as: "photo" }); course.speak("moment-1", t.momentSay);
  course.tryOne("What would you do?", "What do you do first?", START.choices); course.speak("choice", SHARED.choice, { shared: true });
  course.lesson("Take it with you");
  course.idea("Tomorrow", { lines: [t.tomorrow], as: "big" }); course.speak("tomorrow", t.tomorrowSay);
  course.commitment(START.commits); course.speak("commit", SHARED.commit, { shared: true });
  course.menu("Thank you", "", [["Resources", "RESOURCES"], ["Return to the first slide", course.idOf(1, 1)]]); course.speak("close", t.closeSay, { note: MUSIC });
  course.guideFiles();
  const RESOURCES = course.resources("Resources", [TOOLKIT, { label: "The leadership collection", note: "All 16 styles, in two groups.", href: "/learn/leadership#collection" }, GUIDE, { label: "Find a style to explore", note: "Six everyday situations that point to styles.", href: "/learn/leadership#find-a-style" }, CLAS], { size: 3 });
  course.aim = { RESOURCES };
  course.finish({ minutes: 10, expected: [...START_ROLES.map(curl), ...START.commits, ...finder.flatMap(([id]) => FINDER_QUESTIONS.find(q => q.id === id).options.map(o => o.text))] });
}
const START_ROLES = [
  "When you ask for bad news, how long does it take to reach you, and who brings it?",
  "Which of your units would say you listen, and which would say you don't?",
  "Who on your team gets your time without asking, and who has to ask for it?",
  "When you lead a project without the title, whose advice do you look for first?",
  "When you hold authority over someone in a visit or a review, how do they know they can ask you a question?",
  "When a call is hard, do you get more direct, more quiet or more patient? What does the caller hear?",
  "When you decide what to measure, who else gets a say?",
  "When someone new to our process makes a mistake, do they leave your call knowing what to do next?",
  "When you give advice to leaders, do you also tell them who might be left out?",
  "People watch how you treat the person at the front desk or on the phone. What do they learn from you?",
  "When you choose what gets fixed first, whose problem is at the top, and who told you about it?",
];

const asked = process.argv[2];
for (const slug of asked === "all" ? ["start-here", ...Object.keys(WORDS)] : [asked]) { try { if (slug === "start-here") start(); else build(slug); } catch (error) { console.log(`${slug}: ${error.message}`); process.exitCode = 1; } }
if (asked === "all" && !process.exitCode) writeFileSync(join(root, "docs/slide-courses/leadership-narration.json"), `${JSON.stringify(narration, null, 1)}\n`);
