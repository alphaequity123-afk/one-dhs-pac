/**
 * Puts a community brief onto slides: its recorded introduction, its story, its practice, and every chapter of its
 * reading. The words come from the brief's own files, so none is retyped here:
 *   data/brief-introductions.json                      the introduction and its recording's words
 *   public/equity-toolkit-additions/introductions.js   the story
 *   components/black-minnesotans-topics.json           the African American brief's four topics and guide
 *   components/brief-cases.json                        the practice of a brief that has no topics of its own
 *   public/equity-analysis/readings.js                 the chapters
 *
 * The briefs are read aloud only by the owner's own recordings (AGENTS.md), so a slide with no recording has its words
 * as text and no voice.
 *
 * Usage: node scripts/slides/courses/community-brief.mjs african-american|khmer [--items]
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { picks, sentences, SlideCourse } from "./course-kit.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const read = path => readFileSync(join(root, path), "utf8");
const json = path => JSON.parse(read(path));
/** A page script's `window.NAME = …` values. */
const pageData = path => { const context = { window: {} }; vm.runInNewContext(read(path), context); return context.window; };

const slug = process.argv[2];
/** The lessons: chapter headings from the brief, grouped as they stand in it. A lesson's name is made of its chapters' own. */
const COURSES = {
  "african-american": {
    id: "blackminnesota", pictures: ["notes", "06b", "06", "12b", "listening"],
    lessons: [
      ["Origins, geography and migration", ["A Note on This Guide", "Origins and the Founding of a People", "The Geography of African America", "The Great Migration — Foundational Demographic Event"]],
      ["Family", ["Family"]],
      ["Minnesota and African American history", ["Minnesota and African American History", "The Heart of the People"]],
      ["Core concepts", ["Core Concepts"]],
      ["Religion", ["Religion"]],
      ["Greetings and naming", ["Greetings", "Naming Conventions"]],
      ["Dates of significance and education", ["Dates of Significance", "Education"]],
      ["Etiquette, communication and other considerations", ["Etiquette", "Communication", "Other Considerations"]],
      ["Health, the Black LGBTQ community, and hair", ["Health and Healthcare", "The Black LGBTQ Community", "Black Hair, Beauty, and Bodies"]],
      ["Music, sports, literature and art", ["Music — The Cultural Heartbeat", "Sports", "Literature and Letters", "Art and Visual Culture"]],
      ["Civil rights, business and healthcare encounters", ["The Civil Rights Movement and Beyond", "Business and Work", "Healthcare Encounters"]],
      ["Diaspora, population and resources", ["Diaspora and Adjacent", "Population Statistics", "Recommended Resources"]],
      ["How it hits DHS gates", ["How it hits DHS gates — the 40%"]],
    ],
  },
  khmer: {
    id: "khmerminnesota", pictures: ["writing", "12b", "04b", "06c", "going over"],
    lessons: [
      ["Origins, geography and the camps", ["A Note on This Guide", "Origins and the Founding of a People", "The Geography of the Khmer World", "Khmer Rouge, 1975–1979, and the Camps — Foundational Event"]],
      ["Family, Minnesota history and core concepts", ["Family", "Minnesota and Cambodian History", "Khmer — the heart of a people", "Core Concepts"]],
      ["Religion, greetings, names and dates", ["Religion and Healing", "Greetings", "Naming Conventions", "Dates of Significance"]],
      ["Education, etiquette and communication", ["Education", "Etiquette", "Language and Communication", "Other Considerations"]],
      ["Health, LGBTQ, hair, dress and body", ["Health", "LGBTQ", "Hair, Dress, and Body"]],
      ["Music, sports, literature and art", ["Music", "Sports", "Literature", "Art"]],
      ["Conflict, work and encounters", ["Conflict, War, and the State", "Work, Markets, and Government", "Health-care and Human-service Encounters", "Adjacent Peoples — Do Not Mash"]],
      ["Counts, doors and sources", ["Counts, Dated", "Doors and Sources"]],
      ["How it hits DHS gates", ["How it hits DHS gates — the 40%"]],
    ],
  },
};
const plan = COURSES[slug];
if (!plan) throw new Error(`Usage: community-brief.mjs ${Object.keys(COURSES).join("|")}`);

const intro = json("data/brief-introductions.json");
const introduction = (intro.introductions ?? intro.briefs ?? intro)[slug];
const { BRIEF_STORIES } = pageData("public/equity-toolkit-additions/introductions.js");
const { READINGS } = pageData("public/equity-analysis/readings.js");
const { BRIEFS } = pageData("public/equity-analysis/briefs.js");
const card = BRIEFS.find(brief => brief.slug === slug), story = [...BRIEF_STORIES[slug]], person = json("components/brief-cases.json")[slug];
const chapters = READINGS[slug].map(({ heading, body }) => {
  const parts = [{ title: null, texts: [] }];
  for (const block of body.split(/\n{2,}/).map(text => text.trim()).filter(Boolean)) {
    const sub = /^###\s+(.+)$/.exec(block);
    if (sub) parts.push({ title: sub[1], texts: [] }); else parts.at(-1).texts.push(block.replace(/\s*\n\s*/g, " "));
  }
  return { heading, parts: parts.filter(part => part.texts.length) };
});
const expected = [...introduction.transcript, ...story, person.words, person.action, person.alternative, person.reason, ...card.questions];
for (const chapter of chapters) expected.push(chapter.heading, ...chapter.parts.flatMap(part => [part.title, ...part.texts]).filter(Boolean));
const grouped = plan.lessons.flatMap(([, names]) => names), all = chapters.map(chapter => chapter.heading);
if (grouped.length !== all.length || all.some((name, i) => name !== grouped[i])) throw new Error(`The lessons do not hold every chapter in order. Chapters: ${all.join(" | ")}`);

const course = new SlideCourse({ id: plan.id, slug: `${slug === "khmer" ? "cambodian-khmer" : slug}-minnesotans`, title: card.title, summary: sentences(introduction.transcript[1]).reduce((text, words) => ((text + words).length < 295 ? `${text} ${words}`.trim() : text), "") });

// ----- The introduction, in the owner's own recording, the story and the practice --------------------------------
course.lesson("Welcome");
course.cover(introduction.transcript, sentences(introduction.transcript[0]).slice(-1), "", plan.pictures, `/equity-toolkit-additions/audio/${slug}.mp3`);
const OUTLINE = course.next();
const practiceLessons = slug === "african-american" ? json("components/black-minnesotans-topics.json").topics : null;
const firstChapterLesson = 2 + (practiceLessons ? practiceLessons.length : 0);
const names = [...(practiceLessons ?? []).map(topic => topic.name), ...plan.lessons.map(([name]) => name)];
const half = Math.ceil(names.length / 2), shown = names.length > 9 ? [names.slice(0, half), names.slice(half)] : [names];
shown.forEach((some, k) => course.menu(shown.length > 1 ? `In this brief, part ${k + 1}` : "In this brief", some.join("\n\n"), some.map((name, i) => [name, course.idOf(2 + i + k * half, 1)])));
course.recorded(`Meet ${person.name}`, story, [`“${person.words}”`], plan.pictures.slice(1), `/equity-toolkit-additions/audio/story-${slug}.mp3`);
course.quiz("What would you do first?", [`“${person.words}”`], "What would you do first?", [{ text: person.action, fits: true, feedback: person.reason }, { text: person.alternative, feedback: person.reason }]);
course.parts("Questions to ask", card.questions, card.questions.map((question, i) => [`${i + 1}`, question]));

if (practiceLessons) {
  const { sources, guide, example, topics } = json("components/black-minnesotans-topics.json");
  topics.forEach((topic, t) => {
    course.lesson(topic.name);
    course.opener(topic.title, [topic.name, topic.description, topic.title, topic.intro], topic.name, [topic.description], [plan.pictures[(t + 1) % plan.pictures.length]]);
    course.statement(`${topic.name}: start here`, topic.intro, picks(topic.intro, { most: 2, room: 34 }));
    for (const [title, body] of topic.reading) course.prose(title, [body], { pictures: [plan.pictures[(t + 2) % plan.pictures.length]] });
    course.prose(topic.scene, [topic.situation]);
    course.quiz(`${topic.scene}: your choice`, topic.situation, topic.question, topic.answers.map(([text, feedback], i) => ({ text, feedback, fits: i === topic.best })));
    course.parts(`${topic.name}: try it at work`, ["Choose an action that fits your role.", "With your team", topic.team, "With the people you serve", topic.service, "How to check", topic.followup],
      [["With your team", picks(topic.team, { most: 1 })[0]], ["With the people you serve", picks(topic.service, { most: 1 })[0]], ["How to check", picks(topic.followup, { most: 1 })[0]]]);
    course.statement(`${topic.name}: revisit your first impression`, [topic.reflection, "After you try it", topic.followup], picks(topic.reflection, { most: 2, room: 34 }));
    course.links(`${topic.name}: sources for this topic`, [], topic.references.map(i => ({ label: sources[i][0], href: sources[i][2], note: sources[i][1], say: `${sources[i][0]} · ${sources[i][1]}` })));
    expected.push(topic.name, topic.description, topic.title, topic.intro, ...topic.reading.flat(), topic.scene, topic.situation, topic.question, ...topic.answers.flat(), topic.team, topic.service, topic.reflection, topic.followup, ...topic.references.flatMap(i => sources[i].slice(0, 2)));
    if (t === topics.length - 1) {
      course.prose("Denise’s conversation guide", ["Denise is recording oral histories with her neighbors. She wants her aunt to make introductions and plans to arrange her own ride. Use these questions to explore what support someone wants."]);
      for (const [title, question, tip] of guide) course.statement(title, [question, tip], [question, tip]);
      course.prose("Example handoff · Fictional", [example]);
      expected.push(...guide.flat(), example);
    }
  });
}

// ----- Every chapter of the reading ------------------------------------------------------------------------------
plan.lessons.forEach(([name, headings], l) => {
  if (course.lesson(name) !== firstChapterLesson + l) throw new Error("The menu's lessons are out of step.");
  const own = chapters.filter(chapter => headings.includes(chapter.heading));
  // A lesson that is one chapter opens with that chapter's own first words.
  const single = own.length === 1 && own[0].heading.toLowerCase() === name.toLowerCase() && !own[0].parts[0].title ? own[0].parts.shift() : null;
  course.opener(name, single ? [own[0].heading, ...single.texts] : headings.join("\n\n"), `Part ${l + 1} of ${plan.lessons.length}`, single ? picks(single.texts[0]) : [], [plan.pictures[l % plan.pictures.length]]);
  for (const chapter of own) chapter.parts.forEach((part, i) => {
    const title = !part.title ? chapter.heading : i === 0 ? `${chapter.heading}: ${part.title}` : part.title;
    course.prose(title, part.texts, { pictures: i === 0 ? [plan.pictures[(l + 1) % plan.pictures.length]] : [] });
  });
});
course.menu("You’ve reached the end", "You’ve reached the end. Return to the list of parts, or to the first slide.", [["Return to the list of parts", OUTLINE], ["Return to the first slide", course.idOf(1, 1)]]);

const wordsIn = expected.join(" ").split(/\s+/).length;
course.finish({ minutes: Math.max(10, Math.round(wordsIn / 200 / 5) * 5), expected });
