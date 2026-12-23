/**
 * A community brief as a slide course in the pattern of lesson-kit.mjs: the owner's recorded introduction and story, then
 * parts that each hold a work situation, a few ideas, a short practice and something to try, then a Resources page.
 * What stands on a slide is planned in outlines/<brief>.mjs. Every word of the brief is behind a "Learn more" button.
 *
 * The briefs are read aloud only by the owner's own recordings (AGENTS.md): the introduction and the story have theirs.
 *
 * Usage: node scripts/slides/courses/brief-course.mjs african-american [--items]
 */
import { readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { picks, sentences } from "./course-kit.mjs";
import { LessonCourse } from "./lesson-kit.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const read = path => readFileSync(join(root, path), "utf8"), json = path => JSON.parse(read(path));
const pageData = path => { const context = { window: {} }; vm.runInNewContext(read(path), context); return context.window; };
const slug = process.argv[2];
const plan = await import(`./outlines/${slug}.mjs`);

const intros = json("data/brief-introductions.json"), introduction = (intros.introductions ?? intros.briefs ?? intros)[slug];
const card = pageData("public/equity-analysis/briefs.js").BRIEFS.find(brief => brief.slug === slug);
const story = [...pageData("public/equity-toolkit-additions/introductions.js").BRIEF_STORIES[slug]], person = json("components/brief-cases.json")[slug];
const topical = slug === "african-american" ? json("components/black-minnesotans-topics.json") : { topics: [], sources: [], guide: [] };

/** The brief's own text by "Chapter" (its first words) and "Chapter|Section". */
const brief = new Map(), left = new Set(), expected = [...introduction.transcript, ...story, person.words, person.action, person.alternative, person.reason, ...card.questions];
for (const { heading, body } of pageData("public/equity-analysis/readings.js").READINGS[slug]) {
  let key = heading, title = heading;
  for (const block of body.split(/\n{2,}/).map(text => text.trim()).filter(Boolean)) {
    const sub = /^###\s+(.+)$/.exec(block);
    if (sub) { key = `${heading}|${sub[1]}`; title = sub[1]; continue; }
    if (!brief.has(key)) { brief.set(key, { title, texts: [] }); left.add(key); }
    brief.get(key).texts.push(block.replace(/\s*\n\s*/g, " "));
    expected.push(brief.get(key).texts.at(-1));
  }
}
const take = keys => [keys].flat().map(key => { if (!left.delete(key)) throw new Error(`"${key}" is ${brief.has(key) ? "used twice" : "not in the brief"}.`); return brief.get(key); });
const flat = text => text.replace(/[“”"]/g, "\"").replace(/[‘’']/g, "'").replace(/\s+/g, " ").trim().toLowerCase();
const all = flat([...brief.values()].flatMap(part => part.texts).join(" ")), condensed = [];
/** The brief's own sentences for a slide: the build stops where one is not in it word for word. */
const own = (lines, title) => { for (const line of lines) if (!all.includes(flat(line))) throw new Error(`"${title}" says words that are not in the brief: ${line}`); return lines; };

const course = new LessonCourse({ id: plan.course.id, slug: plan.course.slug, title: card.title, summary: sentences(introduction.transcript[1]).reduce((text, words) => ((text + words).length < 295 ? `${text} ${words}`.trim() : text), "") });
const pictures = plan.course.pictures;
// Named pictures, slide by slide, and the community whose people every picture must show (course-kit.mjs checks it).
Object.assign(course, { shots: plan.shots, community: plan.course.community });
// Each course meets the photographs in an order of its own.
if (slug !== "african-american") course.photoTurn = [...slug].reduce((sum, letter) => sum * 7 + letter.charCodeAt(0), 0) % 50;
const draw = (slide, more = slide.more ? take(slide.more) : undefined) => {
  if (slide.explore) return course.explore(slide.title, slide.explore, slide.items.map(([label, keys]) => [label, take(keys)]));
  for (const line of slide.see) if (!all.includes(flat(line))) condensed.push([slide.title, line]);
  return course.idea(slide.title, { lines: slide.see, say: slide.say ? own(slide.say, slide.title) : own(slide.see, slide.title), parts: more, as: slide.as, pictures: slide.pictures });
};
const question = (scene, situation, ask, answers) => { course.situation(scene, situation); course.quiz(`${scene}: your choice`, situation, ask, answers); };

// ----- Welcome -------------------------------------------------------------------------------------------------------
course.lesson("Welcome");
course.cover(introduction.transcript, sentences(introduction.transcript[0]).slice(-1), "", plan.shots ? [] : pictures, `/equity-toolkit-additions/audio/${slug}.mp3`);
course.recorded(`Meet ${person.name}`, story, [`“${person.words}”`], pictures.slice(1), `/equity-toolkit-additions/audio/story-${slug}.mp3`);
course.quiz("What would you do first?", [`“${person.words}”`], "What would you do first?", [{ text: person.action, fits: true, feedback: person.reason }, { text: person.alternative, feedback: person.reason }]);
course.parts("Two questions to carry with you", card.questions, card.questions.map((question, i) => [`${i + 1}`, question]));
for (const slide of plan.welcome) draw(slide);
const MENU = course.next(), names = [...plan.parts.map(part => part.name), plan.close.name];
if (!plan.bare) course.menu("Choose where to start", [...names, "Resources"].join("\n\n"), [...names.map((name, i) => [name, course.idOf(2 + i, 1)]), ["Resources", "RESOURCES"]]);

// ----- The parts -----------------------------------------------------------------------------------------------------
for (const [i, part] of plan.parts.entries()) {
  course.lesson(part.name);
  const topic = topical.topics[part.topic], picture = plan.shots ? [] : [pictures[(i + 1) % pictures.length]];
  if (topic) {
    course.opener(topic.title, [topic.name, topic.description, topic.title, topic.intro], topic.name, [topic.description], picture);
    course.idea(`${topic.name}: start here`, { say: topic.intro, lines: picks(topic.intro, { most: 1 }), as: "big", parts: [{ texts: [topic.intro] }] });
    for (const [title, body] of topic.reading) {
      const see = part.see?.[title];
      for (const line of see ?? []) if (!flat(body).includes(flat(line))) throw new Error(`"${title}" shows words that are not in its reading: ${line}`);
      course.idea(title, { say: body, lines: see ?? picks(body, { most: 2, room: 26 }), parts: [{ texts: [body] }] });
    }
    expected.push(topic.name, topic.description, topic.title, topic.intro, ...topic.reading.flat(), topic.scene, topic.situation, topic.question, ...topic.answers.flat(), topic.team, topic.service, topic.reflection, topic.followup);
  } else course.opener(part.opener.title, [part.name, part.opener.line], part.name, [part.opener.line], picture);
  for (const slide of part.slides) {
    if (slide.quiz) question(slide.scene, slide.situation, slide.question, slide.answers);
    else if (slide.guide) {
      course.explore("Five questions to ask", "Denise’s conversation guide. Open each question.", topical.guide.map(([title, ask, tip]) => [title, [{ texts: [ask, tip] }]]), "Denise is recording oral histories with her neighbors. She wants her aunt to make introductions and plans to arrange her own ride. Use these questions to explore what support someone wants.");
      course.idea("An example handoff", { say: topical.example, lines: plan.handoff, as: "photo", parts: [{ texts: [topical.example] }] });
      expected.push(...topical.guide.flat(), topical.example);
    } else draw(slide);
  }
  if (topic) {
    question(topic.scene, topic.situation, topic.question, topic.answers.map(([text, feedback], n) => ({ text, feedback, fits: n === topic.best })));
    course.idea(`${topic.name}: try it at work`, { say: ["With your team", topic.team, "With the people you serve", topic.service, "How to check", topic.followup], as: "over",
      lines: part.act, parts: [{ title: "With your team", texts: [topic.team] }, { title: "With the people you serve", texts: [topic.service] }, { title: "How to check", texts: [topic.followup] }] });
    course.idea(`${topic.name}: before you move on`, { say: topic.reflection, lines: picks(topic.reflection, { most: 1 }), as: "photo", parts: [{ texts: [topic.reflection] }] });
  }
}

// ----- The close -----------------------------------------------------------------------------------------------------
course.lesson(plan.close.name);
for (const slide of plan.close.slides) draw(slide);
if (plan.reading) course.explore("Read further", plan.readLine ?? "Always defer to the people in front of you over the page in front of you.", plan.reading.map(([label, key]) => [label, take(key)]));
course.menu("You’ve reached the end", `You’ve reached the end. Open the Resources, or go back to the ${plan.bare ? "first slide" : "list of parts"}.`, [["Resources", "RESOURCES"], plan.bare ? ["Return to the first slide", course.idOf(1, 1)] : ["Return to the list of parts", MENU]]);
const word = "/equity-toolkit-player/downloads/Equity-Analysis-Planning-Sheet.docx", pdf = word.replace(".docx", ".pdf"), bytes = path => statSync(join(root, "public", path)).size;
if (!plan.bare) course.file("planningword", "Equity Analysis Planning Sheet", word, "application/vnd.openxmlformats-officedocument.wordprocessingml.document", bytes(word));
if (!plan.bare) course.file("planningpdf1", "Equity Analysis Planning Sheet", pdf, "application/pdf", bytes(pdf));
const RESOURCES = course.resources("Resources", [
  { label: "DHS Equity Analysis Toolkit", note: "Work through who a decision affects and how.", href: "/learn/equity-toolkit" },
  ...(plan.bare ? [] : [{ label: "Equity Analysis Planning Sheet", note: "Fill it in as you plan.", files: [["Word", "planningword"], ["PDF", "planningpdf1"]] }]),
  { label: plan.bare ? card.title : `${card.title}: the full brief`, note: plan.bare ? "This page in the application." : "Every chapter of this brief on one page.", href: `/learn/equity-toolkit#brief/${slug}` },
  ...(plan.next ?? []).map(([label, note, to]) => ({ label, note, href: `/learn/equity-toolkit#brief/${to}` })),
  ...topical.sources.map(([label, note, href]) => ({ label, note, href })),
], { size: 4 });
expected.push(...topical.sources.flatMap(source => source.slice(0, 2)));

// The Resources page is known now: the buttons that lead to it get its address when the slides are drawn.
course.aim = { RESOURCES };
if (left.size) throw new Error(`Parts of the brief that no slide holds:\n  ${[...left].join("\n  ")}`);
course.finish({ minutes: plan.course.minutes, expected });
if (condensed.length) console.log(`  Slides whose few words shorten the brief's (its own are behind them):\n${condensed.map(([title, line]) => `   - ${title}: ${line}`).join("\n")}`);
