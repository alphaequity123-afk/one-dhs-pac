/**
 * The 16 leadership style courses, each its own short slide course (program owner, December 23, 2026), narrated in the
 * owner's voice with the program's music at the opening, the start of each main part and the close. Every course answers two questions: how the
 * style can advance equity, and where it can get in the way.
 *
 * - The learner chooses a role first. The example in "Your turn" is the one for that role, and every other role's
 *   example is a button away. There is no score and no knowledge check: one "what would you do?" with coaching, then a
 *   commitment the learner chooses.
 * - One or two ideas stand on a slide. Every word of the style's page in the leadership guide is behind "Learn more" or
 *   an "Open" button, so nothing is lost (`finish` stops when a word of it is nowhere).
 * - The style's recorded conversation is kept whole, as an extra slide to listen to.
 * - Learners see no slide numbers or counts (lib/slides/unnumbered.ts); titles here carry none.
 *
 * The words are in data/leadership-courses/<style>.json. The recordings are in public/learning-media/leadership-courses,
 * listed in data/leadership-courses/voice.json with the words each one says: a recording is used only while its words
 * are still the slide's words.
 *
 * Usage: node scripts/slides/courses/leadership-course.mjs <style>|all
 *        node scripts/slides/courses/leadership-course.mjs all --jobs <file>   (the words to record, for the voice)
 */
import { ROLE_PICTURES } from "../toolkit/role-photos.mjs";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CAPTION_LINE, splitSentences, wrapWords } from "../../../lib/slides/captions.ts";
import * as c from "../toolkit/compose.mjs";
import { W, X } from "../toolkit/compose.mjs";
import { box, STAGE } from "../toolkit/kit.mjs";
import { altFor, set } from "./course-kit.mjs";
import { LessonCourse } from "./lesson-kit.mjs";
import { FINDER_QUESTIONS } from "../../../lib/leadership/style-finder.ts";
import { STYLES } from "./outlines/leadership-styles.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const json = path => JSON.parse(readFileSync(join(root, path), "utf8"));
/** The guide's words, with the words the program does not use put plainly ("pilot" is a trial run). */
const plainly = text => text.replace(/\bpilots\b/g, "trial runs").replace(/\bpilot\b/g, "trial run").replace(/\bscenarios\b/g, "situations").replace(/\bscenario\b/g, "situation");
const cleaned = value => (typeof value === "string" ? plainly(value) : Array.isArray(value) ? value.map(cleaned) : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, cleaned(v)])) : value);
const guide = cleaned(json("lib/leadership/styles/guide.json")), podcasts = json("lib/leadership/style-podcasts.json");
const voices = existsSync(join(root, "data/leadership-courses/voice.json")) ? json("data/leadership-courses/voice.json") : {};
const sha = text => createHash("sha256").update(text).digest("hex").slice(0, 16);

/** The roles, as Equity in Practice and the role-version courses name them. "All staff" is for anyone. */
export const ROLES = [
  ["all-staff", "All staff"], ["admin-support", "Administrative support"], ["data-research", "Data and research"],
  ["eligibility-public", "Eligibility and public service"], ["enterprise-services", "Enterprise services"],
  ["executive", "Executive leadership"], ["finance-contracts", "Finance and contracts"],
  ["licensing-integrity", "Licensing and integrity"], ["managers", "Managers"], ["policy-program", "Policy and program"],
  ["supervisors", "Supervisors"],
].map(([id, label]) => ({ id, label, picture: ROLE_PICTURES[id] }));

/** The two groups of style courses (program owner, December 2026). Start here opens the collection. */
export const GROUPS = {
  equity: { title: "Lead for equity", line: "Styles that share power and remove barriers: the core to start with.", styles: ["transformative", "inclusive", "servant", "coaching", "shared", "empowering", "ethical", "transformational", "adaptive-situational"] },
  care: { title: "Use with care", line: "Styles that fit some moments, but can shut people out.", styles: ["participative", "directive", "transactional", "procedural", "charismatic", "authoritarian", "laissez-faire"] },
};
export const START = "start-here";

/** Words every style course says the same way, recorded once. */
export const SHARED = {
  welcome: "Hello, and welcome. I'm the Equity and Inclusion Operations Consultant here at DHS, working in the Disability Services Division.",
  role: "Before we begin, choose the role closest to your work. The example later in this course will fit it. If you lead without a title, or your role is not listed, choose All staff.",
  example: "Now it's your turn. Open the example for the role you chose. You can also choose another role, to see how the same ideas apply there.",
  end: "You've reached the end. You can hear two colleagues talk about this style, open the Resources, or start again from the beginning.",
};
const ROLE_LINE = "Choose the role closest to your work. If you lead without a title, or your role is not listed, choose All staff.";
/** Choices set large, with room between them. */
const ROOMY = { sizes: [34, 32, 30, 28, 26, 24], spread: 56 };
const ORDINAL = ["A first step", "A second step", "A third step", "A fourth step", "A fifth step"];

/** The words of each recording a course uses: its id, and what it says, one paragraph a line. */
export function pieces(slug, words) {
  if (slug === START) {
    const said = (key, ...paragraphs) => ({ id: `${START}/${key}`, text: paragraphs.filter(Boolean).join("\n") });
    return [{ id: "shared/welcome", text: SHARED.welcome }, said("cover", SHARED.welcome, words.cover),
      ...["objectives", "why", "effect", "questions", "groups", "finder", "answers", "tomorrow"].map(key => said(key, words[key].say)),
      said("commit", words.commitSay), said("closing", words.closing), said("end", words.end)];
  }
  const course = `${slug}/`, said = (key, ...paragraphs) => ({ id: course + key, text: paragraphs.filter(Boolean).join("\n") });
  return [
    { id: "shared/welcome", text: SHARED.welcome }, { id: "shared/role", text: SHARED.role }, { id: "shared/example", text: SHARED.example }, { id: "shared/end", text: SHARED.end },
    said("cover", SHARED.welcome, `In this short course, we'll look at ${words.short}, how it can advance equity, and where it can get in the way. ${words.hook}`),
    said("objectives", words.objectives.say),
    ...["brief", "notice", "staff", "helps", "fallsShort", "advances", "getsInWay", "whatToDo", "clas"].map(key => said(key, words[key].say)),
    ...ROLES.map(role => said(`example-${role.id}`, words.scenarios[role.id].situation)),
    said("tomorrow", words.tomorrow.say), said("commit", words.commitSay), said("closing", words.closing),
  ];
}

/** Captions in balanced cues of at most two lines, timed by where each recorded chunk of words starts and ends. */
function captionsOf(chunks) {
  const cues = [];
  for (const { text, start, end } of chunks) {
    const sentences = splitSentences(text), total = sentences.reduce((n, s) => n + s.length, 0);
    let at = start;
    for (const sentence of sentences) {
      // Whole caption lines, two to a cue, each shown for its share of the sentence's time.
      const span = (end - start) * sentence.length / total, lines = wrapWords(sentence, CAPTION_LINE);
      const length = lines.reduce((n, line) => n + line.length, 0);
      let from = at;
      for (let k = 0; k < lines.length; k += 2) {
        const two = lines.slice(k, k + 2), to = from + span * two.reduce((n, line) => n + line.length, 0) / length;
        cues.push({ start: Math.round(from * 1000) / 1000, end: Math.round(to * 1000) / 1000, text: two.join("\n") });
        from = to;
      }
      at += span;
    }
  }
  return cues;
}

/** The recording of a piece, while its words are the ones recorded. */
function voiceOf(piece) {
  const made = voices[piece.id];
  // The mixer (scripts/storyline/leadership_export.py) adds the name of its mix to the words before it fingerprints
  // them, so a recording's fingerprint is of the words and that name. Without this the builder took every recording
  // for one whose words had changed, and built the courses silent.
  const MIX = "audio-standard-2026-12-24-parts";
  if (!made || ![sha(piece.text), sha(piece.text + MIX)].includes(made.sha) || !existsSync(join(root, "public", made.src))) return undefined;
  return { src: made.src, cues: captionsOf(made.chunks) };
}

class LeadershipCourse extends LessonCourse {
  /** The role chooser: each button keeps the role for "Your turn", then goes on. */
  roles(title, say, voice) {
    return this.slide(title, say, (d, s) => {
      const top = c.open(d, s), rows = Math.ceil(ROLES.length / 2), first = top + 120, gap = 12;
      const h = Math.min(72, Math.floor((STAGE.h - first - 28 - gap * (rows - 1)) / rows));
      d.text("What to do", box(X, top + 24, W, 84), set(ROLE_LINE), { size: 30 });
      ROLES.forEach((role, i) => d.button(`Choose ${role.label}`, box(X + (i % 2) * 588, first + Math.floor(i / 2) * (h + gap), 564, h), role.label,
        [{ do: "set-value", value: "learnerrole", to: role.id }, { do: "go-to", slide: "next" }], i ? "secondary" : "primary"));
    }, { voice });
  }
  /** "Your turn": the example for the role chosen first, or All staff's, and the way to every other role's. */
  yourTurn(title, line, say, voice) {
    return this.slide(title, say, (d, s) => {
      const top = c.open(d, s, { background: "navy" });
      d.words("Statement", { x: X, y: top + 48, w: W, h: STAGE.h - top - 48 - 196 }, set([line]), { on: "navy", ladder: [60, 56, 52, 48, 44, 40], valign: "middle", align: "center", role: "body" });
      const open = [...ROLES.slice(1).map(role => ({ onlyIf: { all: [{ value: "learnerrole", is: "equal", to: role.id }] }, then: [{ do: "go-to", slide: `EX${role.id}` }] })), { then: [{ do: "go-to", slide: "EXall-staff" }] }];
      d.button("Open your example", box(STAGE.w / 2 - 452, STAGE.h - 148, 432, 76), "Open your example", [], "primary").when = open;
      d.button("Choose another role", box(STAGE.w / 2 + 20, STAGE.h - 148, 432, 76), "Choose another role", [{ do: "go-to", slide: "ROLEMENU" }], "secondary");
    }, { voice });
  }
  /** A moment at work: the words beside a photograph, wide enough to read at a comfortable size. */
  moment(title, text, voice, picture) {
    return this.slide(title, text, [760, 840].map(w => (d, s, p) => c.besidePhoto(d, s, p, set([text]), { w, fill: "light", ladder: [40, 38, 36, 34, 32, 30], alt: altFor(p, STAGE.w - w, STAGE.h - 96) })),
      { pictures: this.photos([picture]), voice, extra: true });
  }
  /** Every role's example, a button each. */
  roleMenu(title, line) {
    return this.slide(title, [line, ...ROLES.map(role => role.label)], (d, s) => {
      const top = c.open(d, s, { background: "light" }), rows = Math.ceil(ROLES.length / 2), first = top + 120, gap = 12;
      const h = Math.min(72, Math.floor((STAGE.h - first - 28 - gap * (rows - 1)) / rows));
      d.text("What to do", box(X, top + 24, W, 84), set(line), { size: 30 });
      ROLES.forEach((role, i) => d.button(`Example for ${role.label}`, box(X + (i % 2) * 588, first + Math.floor(i / 2) * (h + gap), 564, h), role.label,
        [{ do: "set-value", value: "learnerrole", to: role.id }, { do: "go-to", slide: `EX${role.id}` }], "secondary"));
    }, { extra: true });
  }
}

const plain = text => ({ style: "body", runs: [{ text: set(text) }] });
const led = (lead, text) => ({ style: "body", runs: [{ text: `${set(lead)} `, strong: true }, { text: set(text) }] });

export function build(slug, { jobs } = {}) {
  const style = guide.styles.find(entry => entry.slug === slug), plan = STYLES[slug], podcast = podcasts[slug];
  const words = json(`data/leadership-courses/${slug}.json`), { look, swot, impact } = style;
  // Pieces by id: "<style>/<key>" for this course's own words, "shared/<key>" for words every course says.
  const said = Object.fromEntries(pieces(slug, words).map(piece => [piece.id, piece]));
  if (jobs) return Object.values(said);
  const voice = key => voiceOf(said[`${slug}/${key}`]);
  const helpPoints = impact.points.filter(point => point.tone === "help"), riskPoints = impact.points.filter(point => point.tone === "risk");
  const point = p => ({ title: p.title, texts: p.text });
  // A button names its step. A step whose name is too long for a button is named by its place, and its name heads what it opens.
  const labelled = items => {
    const short = items.every(item => item.label && item.label.length <= 75);
    return items.map((item, i) => (short ? [item.label, [{ texts: [item.text] }]] : [ORDINAL[i], [{ texts: [item.label ? `${item.label}.` : "", item.text].filter(Boolean) }]]));
  };
  const expected = [style.summary, style.staff, style.opener, ...look.paragraphs, look.behaviors_intro, ...look.behaviors.flatMap(b => [b.label, b.text]), ...Object.values(swot).flat(),
    ...impact.intro, ...impact.points.flatMap(p => [p.title, ...p.text]), impact.what_to_do_intro, ...impact.what_to_do.flatMap(d => [d.label, d.text]), ...podcast.turns.map(turn => turn.text)].filter(Boolean);

  const course = new LeadershipCourse({ id: plan.id, slug: `leadership-${slug}`, title: style.name, summary: style.summary });
  course.values = [{ id: "learnerrole", name: "Role", type: "text", start: "" }];
  course.photoTurn = [...slug].reduce((sum, letter) => sum * 7 + letter.charCodeAt(0), 0) % 50;

  course.lesson("Welcome");
  course.cover(said[`${slug}/cover`].text.split("\n"), style.summary, "", plan.pictures, voice("cover"));
  course.roles("Your role", SHARED.role, voiceOf(said["shared/role"]));
  course.idea("What you'll do", { say: words.objectives.say, lines: words.objectives.see, as: "over", voice: voice("objectives") });

  course.lesson("What it looks like");
  course.idea(words.brief.title, { say: words.brief.say, lines: words.brief.see, as: "photo", pictures: plan.pictures.slice(1), voice: voice("brief"),
    parts: [{ title: "At a glance", texts: [style.summary] }, { title: "Why it matters", texts: [style.opener] }, { title: "In more depth", texts: look.paragraphs }] });
  course.idea(words.notice.title, { say: words.notice.say, lines: words.notice.see, voice: voice("notice"),
    parts: [{ title: "What you might notice", texts: [look.behaviors_intro, ...look.behaviors.map(b => (b.label ? `${b.label}. ${b.text}` : b.text))].filter(Boolean) }] });
  course.idea(words.staff.title, { say: words.staff.say, lines: words.staff.see, voice: voice("staff"), parts: [{ title: "What it means for staff", texts: [style.staff] }] });
  course.idea(words.helps.title, { say: words.helps.say, lines: words.helps.see, voice: voice("helps"),
    parts: [{ title: "Where it helps", texts: swot.helps }, { title: "When to use it on purpose", texts: swot.on_purpose }].filter(part => part.texts.length) });
  course.idea(words.fallsShort.title, { say: words.fallsShort.say, lines: words.fallsShort.see, voice: voice("fallsShort"),
    parts: [{ title: "Where it falls short", texts: swot.falls_short }, { title: "What it puts at risk", texts: swot.at_risk }].filter(part => part.texts.length) });

  course.lesson("Equity");
  course.idea(words.advances.title, { say: words.advances.say, lines: words.advances.see, voice: voice("advances"),
    parts: [{ title: "Equity, access and inclusion", texts: impact.intro }, ...helpPoints.map(point)] });
  course.idea(words.getsInWay.title, { say: words.getsInWay.say, lines: words.getsInWay.see, voice: voice("getsInWay"), parts: riskPoints.map(point) });
  course.explore(words.whatToDo.title, words.whatToDo.line, [...(impact.what_to_do_intro ? [["Where to begin", [{ texts: [impact.what_to_do_intro] }]]] : []), ...labelled(impact.what_to_do)], words.whatToDo.say);
  {
    const slide = course.last.slides.at(-1);
    slide.voice = voice("whatToDo");
  }
  course.idea(words.clas.title, { say: words.clas.say, lines: words.clas.see, as: words.clas.see.length > 1 ? "pair" : "big", voice: voice("clas") });

  course.lesson("Your turn");
  course.yourTurn("Your turn", "One moment at work, from your role. What would you do?", SHARED.example, voiceOf(said["shared/example"]));
  const tomorrow = course.next();
  course.idea(words.tomorrow.title, { say: words.tomorrow.say, lines: words.tomorrow.see, as: "big", voice: voice("tomorrow") });
  const closing = course.next(1);
  course.decision("Your commitment", "Choose one thing you will do this week.", words.commitments.map(text => ({
    text, next: closing, onward: "Continue",
    panels: [{ name: "Your commitment", paragraphs: [led("You chose:", text), plain("Put it where you will see it this week. Then notice what changes, for your team and for the people you serve.")] }],
  })), ROOMY);
  {
    const slide = course.last.slides.at(-1);
    slide.say = set([words.commitSay, "Choose one thing you will do this week.", ...words.commitments]).join("\n\n");
    slide.voice = voice("commit");
  }
  course.idea("Thank you", { say: words.closing, lines: [`Thank you for exploring ${words.short}.`], as: "photo", pictures: plan.pictures, voice: voice("closing") });
  course.menu("You’ve reached the end", SHARED.end, [["Hear it in conversation", "CONVERSATION"], ["Resources", "RESOURCES"], ["Return to the first slide", course.idOf(1, 1)]], undefined);
  {
    const slide = course.last.slides.at(-1);
    slide.voice = voiceOf(said["shared/end"]);
  }

  const related = style.related.slice(0, 2).map(other => guide.styles.find(entry => entry.slug === other)).filter(Boolean);
  const RESOURCES = resources(course, [
    { label: `${style.name}: the full page`, note: "Everything in this course on one page.", href: `/learn/leadership/styles/${slug}` },
    { label: "The National CLAS Standards", note: "What culturally and linguistically appropriate services ask of leaders.", href: "/learn/clas" },
    ...related.map(other => ({ label: other.name, note: "Often compared with this style.", href: `/learn/leadership/styles/${other.slug}` })),
  ]);

  course.lesson("Examples for every role");
  const ROLEMENU = course.next();
  course.roleMenu("Examples for every role", "Choose a role to see how the same ideas apply there.");
  const aims = { RESOURCES, ROLEMENU };
  for (const role of ROLES) {
    const example = words.scenarios[role.id];
    aims[`EX${role.id}`] = course.next();
    course.moment(`${role.label}: a moment at work`, example.situation, voice(`example-${role.id}`), role.picture);
    course.decision(`${role.label}: what would you do`, example.question, example.options.map(option => ({
      text: option.text, next: tomorrow, onward: "Continue",
      panels: [{ name: option.verdict, paragraphs: [led("You chose:", option.text), plain(option.feedback)] }],
    })), { extra: true, ...ROOMY });
    course.menu(`${role.label}: what next`, "Go on with the course, or see how the same moment looks in another role.", [["Go on with the course", tomorrow], ["See another role’s example", "ROLEMENU"], ["Try this example again", aims[`EX${role.id}`]]], undefined, { extra: true });
  }
  course.lesson("Listen");
  aims.CONVERSATION = course.next();
  course.idea("Hear it in conversation", { say: podcast.turns.map(turn => `${turn.speaker}: ${turn.text}`), lines: [`Two colleagues talk about ${words.short}.`], as: "photo", extra: true,
    voice: { src: podcast.src, cues: readVtt(podcast.captions) } });
  course.aim = aims;
  const main = course.lessons.flatMap(lesson => lesson.slides).filter(slide => !slide.extra && slide.voice);
  const seconds = main.reduce((sum, slide) => sum + (voices[Object.keys(voices).find(id => voices[id].src === slide.voice.src)]?.seconds ?? 0), 0);
  const minutes = Math.max(15, Math.round(seconds / 60 + 6));
  return course.finish({ minutes, expected });
}

/** Resources: the Toolkit first, then the planning sheet and the styles guide to keep; then `more`. Returns the first slide's id. */
function resources(course, more) {
  const files = kind => `/downloads/leadership/one-dhs-leadership-styles-guide.${kind}`, sheet = kind => `/equity-toolkit-player/downloads/Equity-Analysis-Planning-Sheet.${kind}`, bytes = path => statSync(join(root, "public", path)).size;
  course.file("sheetwordfile", "Equity Analysis Planning Sheet", sheet("docx"), "application/vnd.openxmlformats-officedocument.wordprocessingml.document", bytes(sheet("docx")));
  course.file("sheetpdffile", "Equity Analysis Planning Sheet", sheet("pdf"), "application/pdf", bytes(sheet("pdf")));
  course.file("guidewordfile", "Leadership styles guide", files("docx"), "application/vnd.openxmlformats-officedocument.wordprocessingml.document", bytes(files("docx")));
  course.file("guidepdffile", "Leadership styles guide", files("pdf"), "application/pdf", bytes(files("pdf")));
  const RESOURCES = course.resources("Resources", [
    { label: "DHS Equity Analysis Toolkit", note: "Work through who a decision affects, and how.", href: "/learn/equity-toolkit" },
    { label: "Equity Analysis Planning Sheet", note: "Plan an equity analysis, step by step.", files: [["Word", "sheetwordfile"], ["PDF", "sheetpdffile"]] },
    { label: "Leadership styles guide", note: "All 16 styles, to keep.", files: [["Word", "guidewordfile"], ["PDF", "guidepdffile"]] },
  ], { size: 3 });
  course.resources("More resources", more, { size: 4 });
  return RESOURCES;
}

/** Start here: why style matters, the two groups, six questions that point to styles, and the way to every course. */
export function buildStart({ jobs } = {}) {
  const words = json(`data/leadership-courses/${START}.json`);
  const said = Object.fromEntries(pieces(START, words).map(piece => [piece.id, piece]));
  if (jobs) return Object.values(said);
  const voice = key => voiceOf(said[`${START}/${key}`]), styleOf = slug => guide.styles.find(entry => entry.slug === slug);
  const names = slugs => slugs.map(slug => styleOf(slug).name.replace(/ leadership$/, "")).join(" and ");
  const expected = [...FINDER_QUESTIONS.flatMap(q => [q.prompt, ...q.options.map(option => option.text)]), GROUPS.equity.line, GROUPS.care.line,
    ...Object.values(GROUPS).flatMap(group => group.styles.flatMap(slug => [styleOf(slug).name, styleOf(slug).summary]))];
  const course = new LeadershipCourse({ id: "stylestarthere", slug: `leadership-${START}`, title: "Leadership styles: start here", summary: "Know your style and its effect on others." });
  course.photoTurn = 11;

  course.lesson("Welcome");
  course.cover(said[`${START}/cover`].text.split("\n"), "Know your style and its effect on others.", "", ["05c", "06c"], voice("cover"));
  course.idea("What you'll do", { say: words.objectives.say, lines: words.objectives.see, as: "over", voice: voice("objectives") });

  course.lesson("Why style matters");
  course.idea(words.why.title, { say: words.why.say, lines: words.why.see, as: "photo", voice: voice("why") });
  course.idea(words.effect.title, { say: words.effect.say, lines: words.effect.see, as: "pair", voice: voice("effect") });
  course.idea(words.questions.title, { say: words.questions.say, lines: words.questions.see, as: "over", voice: voice("questions") });
  course.idea(words.groups.title, { say: words.groups.say, lines: ["Lead for equity shares power and removes barriers", "Use with care fits some moments, but can shut people out"], as: "pair", voice: voice("groups"),
    parts: Object.values(GROUPS).map(group => ({ title: group.title, texts: [group.line, ...group.styles.map(slug => `${styleOf(slug).name}. ${styleOf(slug).summary}`)] })) });

  course.lesson("Find your style");
  course.idea(words.finder.title, { say: words.finder.say, lines: words.finder.see, as: "big", voice: voice("finder") });
  FINDER_QUESTIONS.forEach((question, n) => course.decision(words.finderTitles[question.id], question.prompt, question.options.map(option => ({
    text: option.text, next: "next", onward: n < FINDER_QUESTIONS.length - 1 ? "Next question" : "Continue",
    panels: [{ name: "", paragraphs: [led("You chose:", option.text), plain(`That leans toward ${names(option.styles)} leadership.`), ...option.styles.map(slug => led(`${styleOf(slug).name}:`, styleOf(slug).summary))] }],
  })), ROOMY));
  course.idea(words.answers.title, { say: words.answers.say, lines: words.answers.see, as: "pair", voice: voice("answers") });

  course.lesson("Choose your next course");
  const rows = slugs => slugs.map(slug => ({ label: styleOf(slug).name, note: styleOf(slug).summary, href: `/learn/slides/leadership-${slug}` }));
  const COURSES = course.resources("Courses to lead for equity", rows(GROUPS.equity.styles.slice(0, 3)), { size: 3 });
  course.resources("More courses to lead for equity", rows(GROUPS.equity.styles.slice(3, 6)), { size: 3 });
  course.resources("Other courses to lead for equity", rows(GROUPS.equity.styles.slice(6)), { size: 3 });
  course.resources("Courses to use with care", rows(GROUPS.care.styles.slice(0, 3)), { size: 3 });
  course.resources("More courses to use with care", rows(GROUPS.care.styles.slice(3, 5)), { size: 3 });
  course.resources("Styles that work against equity", rows(GROUPS.care.styles.slice(5)), { size: 3 });

  course.lesson("Before you go");
  course.idea(words.tomorrow.title, { say: words.tomorrow.say, lines: words.tomorrow.see, as: "big", voice: voice("tomorrow") });
  const closing = course.next(1);
  course.decision("Your commitment", "Choose one thing you will do this week.", words.commitments.map(text => ({
    text, next: closing, onward: "Continue",
    panels: [{ name: "Your commitment", paragraphs: [led("You chose:", text), plain("Put it where you will see it this week. Then notice what changes, for your team and for the people you serve.")] }],
  })), ROOMY);
  Object.assign(course.last.slides.at(-1), { say: set([words.commitSay, "Choose one thing you will do this week.", ...words.commitments]).join("\n\n"), voice: voice("commit") });
  course.idea("Thank you", { say: words.closing, lines: ["Thank you for starting here."], as: "photo", pictures: ["06c"], voice: voice("closing") });
  course.menu("You’ve reached the end", words.end, [["Choose your next course", COURSES], ["Resources", "RESOURCES"], ["Return to the first slide", course.idOf(1, 1)]], undefined);
  course.last.slides.at(-1).voice = voice("end");
  course.aim = { RESOURCES: resources(course, [
    { label: "Leadership styles", note: "All 16 styles, each on its own page.", href: "/learn/leadership/styles" },
    { label: "The National CLAS Standards", note: "What culturally and linguistically appropriate services ask of leaders.", href: "/learn/clas" },
  ]) };
  const seconds = Object.keys(said).reduce((sum, id) => sum + (voices[id]?.seconds ?? 0), 0);
  return course.finish({ minutes: Math.max(15, Math.round(seconds / 60 + 6)), expected });
}

function readVtt(src) {
  const stamp = text => text.split(":").reduce((sum, part) => sum * 60 + Number(part), 0);
  return readFileSync(join(root, "public", src), "utf8").replace(/\r/g, "").split(/\n\n+/).map(block => /(\S+) --> (\S+)[^\n]*\n([\s\S]+)/.exec(block)).filter(Boolean)
    .map(([, start, end, text]) => ({ start: stamp(start), end: stamp(end), text: text.trim() }));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const asked = process.argv[2], at = process.argv.indexOf("--jobs");
  const slugs = asked === "all" ? [START, ...Object.keys(STYLES).filter(slug => existsSync(join(root, `data/leadership-courses/${slug}.json`)))] : [asked];
  const make = (slug, options) => (slug === START ? buildStart(options) : build(slug, options));
  if (at > 0) {
    const all = new Map();
    for (const slug of slugs) for (const piece of make(slug, { jobs: true })) all.set(piece.id, { ...piece, sha: sha(piece.text) });
    writeFileSync(process.argv[at + 1], `${JSON.stringify([...all.values()], null, 1)}\n`);
    console.log(`${all.size} pieces to record for ${slugs.length} courses.`);
  } else for (const slug of slugs) { try { make(slug); } catch (error) { console.log(`${slug}: ${error.message}`); process.exitCode = 1; } }
}
