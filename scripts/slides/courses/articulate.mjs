/**
 * Puts a course that was written in Articulate Rise onto slides. The source is a reading of the course's own blocks
 * (its lessons, in order, each a list of [kind, content]), and the words are taken from it as they stand.
 *
 * Usage: node scripts/slides/courses/articulate.mjs <reading.json> <slug> <id> [--cover=picture] [--out=file] [--items]
 */
import { readFileSync } from "node:fs";
import * as layouts from "../toolkit/layouts.mjs";
import { picks, sentences, set, SlideCourse } from "./course-kit.mjs";

const [source, slug, id] = process.argv.slice(2);
const cover = process.argv.find(entry => entry.startsWith("--cover="))?.slice(8).split(",") ?? ["12"];
const out = process.argv.find(entry => entry.startsWith("--out="))?.slice(6);
const [{ course: name, desc }, ...read] = JSON.parse(readFileSync(source, "utf8"));
const lessons = read.sort((a, b) => a.pos - b.pos), title = name.replace(/^Copy of /, "");
const paragraphs = text => String(text ?? "").split(" ¶ ").map(part => part.replace(/\u00ad/g, "").replace(/\s+/g, " ").trim()).filter(Boolean);
/** A sorting card the source cut off in the middle of a word stops at its last whole word. */
const CUT = /(?:\s(?:receiv\[|and|affectin|disenfranch|f|differ|racial|call|based|under-|regularly))$/;
const card = text => { const words = text.replace(/\u00ad/g, "").replace(/\s+/g, " ").trim(); return CUT.test(words) ? `${words.replace(/\s(?:receiv\[|affectin|disenfranch|f|differ|under-)$/, "")}…` : words; };

/**
 * A passage's own parts: it turns at each label written in capitals ("WHAT WE KNOW: …"), and its sources, written as
 * "name, address ; name, address", become links by their names.
 */
function passage(text) {
  const words = [], links = [];
  for (const part of paragraphs(text)) {
    const at = part.search(/\b(?:SOURCES|Sources?|FOUNDATIONAL READINGS):(?=.*https?:)/);
    let body = at < 0 ? part : part.slice(0, at).trim();
    if (at >= 0) {
      const tail = part.slice(at), list = tail.slice(tail.indexOf(":") + 1), last = [...list.matchAll(/https?:\S+/g)].at(-1), end = last.index + last[0].length;
      const loose = [];
      for (const entry of list.slice(0, end).split(/\s;\s/)) {
        const found = entry.match(/^\s*(.*?),?\s*(https?:\S+?)\.?$/);
        if (!found) throw new Error(`No name and address in: ${entry}`);
        // Books named before the first address are read, not opened.
        const names = found[1].split("; ");
        loose.push(...names.slice(0, -1));
        links.push({ label: names.at(-1), say: names.at(-1), href: found[2] });
      }
      if (loose.length) words.push(`${tail.slice(0, tail.indexOf(":"))}: ${loose.join("; ")}.`);
      const after = list.slice(end).replace(/^\s*[.;]?\s*/, "").trim();
      if (after) body = `${body} ${after}`.trim();
    }
    words.push(...body.split(/(?<=[.”’)])\s+(?=(?:[“‘][^”’]+[”’]|[A-Z][A-Z0-9 ’'(),/&–-]+)(?:—[A-Z][A-Z -]+)?: |[A-Z][A-Z ]{12,}\. )/).filter(Boolean));
  }
  return { words: words, links };
}

const course = new SlideCourse({ id, slug, title, summary: fitting(desc.join(" "), 290) });
function fitting(text, most) { let kept = ""; for (const next of sentences(text)) { if (`${kept} ${next}`.length > most) break; kept = `${kept} ${next}`.trim(); } return kept; }
const expected = [title, ...desc], taken = new Set();
/** Each slide has its own name, so a learner can tell them apart in Contents. */
const own = (words, lesson) => { words = words.length > 104 ? `${words.slice(0, 104).replace(/[\s,;:—-]+\S*$/, "")}` : words; let entry = words, n = 2; if (taken.has(entry)) entry = `Lesson ${lesson}: ${words}`; while (taken.has(entry)) entry = `Lesson ${lesson}: ${words} (${n++})`; taken.add(entry); return entry.slice(0, 118); };

course.lesson("Welcome");
course.cover([title, ...desc], picks(desc.join(" "), { most: 1, room: 26 }), "", [...cover, "12", "leaflet"]);
if (lessons.length > 1) course.menu(lessons.length > 5 ? "The lessons" : "In this course", lessons.map((l, i) => `Lesson ${i + 1}: ${l.lesson}`), lessons.map((l, i) => [`${i + 1}. ${short(l.lesson)}`, course.idOf(i + 2, 1)]));

/** A lesson's name on a button, which holds 80 letters: a longer one is called by its words before the colon. */
function short(words) { return words.length > 70 ? words.split(":")[0] : words; }
/** A titled passage: its words, then its sources on a slide of their own. */
function told(heading, text, n) {
  const { words, links } = passage(text);
  course.prose(own(heading, n), words.length ? words : [heading], { words: 85 });
  if (links.length) course.links(own(`${heading}: sources`, n), [], links);
  expected.push(heading, ...words, ...links.map(entry => entry.label));
}

lessons.forEach((l, i) => {
  const n = i + 1, items = l.items.filter(([kind]) => !/^(image|divider)\//.test(kind));
  course.lesson(l.lesson);
  course.opener(own(l.lesson, n), [l.lesson], lessons.length > 1 ? `Lesson ${n} of ${lessons.length}` : "Lesson", [], undefined);
  expected.push(l.lesson);
  let heading = l.lesson;
  for (let k = 0; k < items.length; k++) {
    const [kind, value] = items[k], list = value ?? [];
    if (kind === "text/heading paragraph") for (const entry of list) {
      heading = entry.heading ?? heading;
      told(heading, entry.paragraph, n);
    }
    else if (kind === "text/paragraph" || kind === "text/b") for (const entry of list) {
      const words = paragraphs(entry.paragraph), follows = items[k + 1];
      expected.push(...words);
      if (follows?.[0] === "list/numbered" && kind === "text/paragraph") {
        const points = follows[1].map(point => paragraphs(point.paragraph).join(" "));
        course.points(own(k < 3 ? `Lesson ${n}: what you will learn` : `${heading}: the points`, n), points, words);
        expected.push(...points);
        k++;
      } else if (kind === "text/b") course.statement(own(`${heading}: key idea`, n), words, picks(words.join(" "), { most: 1, room: 30 }));
      else course.prose(own(k >= items.length - 3 ? `Lesson ${n}: closing` : heading, n), words);
    }
    else if (kind === "list/numbered") { const points = list.map(point => paragraphs(point.paragraph).join(" ")); course.points(own(`${heading}: the points`, n), points); expected.push(...points); }
    else if (kind === "interactive/accordion" || kind === "interactive/tabs") for (const entry of list) told(entry.title, entry.description, n);
    else if (kind === "interactive/process") {
      const [intro, end, ...steps] = list;
      course.prose(own(intro.title, n), paragraphs(intro.description));
      steps.forEach((step, s) => { course.prose(own(/^step \d/i.test(step.title) ? step.title : `Step ${s + 1}: ${step.title}`, n), paragraphs(step.description)); expected.push(step.title, ...paragraphs(step.description)); });
      course.prose(own(end.title, n), paragraphs(end.description));
      expected.push(intro.title, ...paragraphs(intro.description), end.title, ...paragraphs(end.description));
    }
    else if (kind === "interactive/timeline") for (let from = 0; from < list.length; from += 3) {
      const some = list.slice(from, from + 3), when = entry => entry.date;
      course.parts(own(`${heading}: ${when(some[0])}${some.length > 1 ? ` to ${when(some.at(-1))}` : ""}`, n), some.map(entry => `${entry.date}: ${entry.title}. ${paragraphs(entry.description).join(" ")}`), some.map(entry => [entry.date, `${entry.title}. ${paragraphs(entry.description).join(" ")}`]));
      expected.push(...some.flatMap(entry => [entry.title, ...paragraphs(entry.description)]));
    }
    else if (kind === "interactive/flashcard") for (let from = 0; from < list.length; from += list.length === 5 ? 3 : 4) {
      const some = list.slice(from, from + (list.length === 5 ? 3 : 4)), front = some.map(entry => paragraphs(entry.front.description).join(" ")), back = some.map(entry => paragraphs(entry.back.description).join(" "));
      course.slide(own(`${heading}: cards${from ? ", part 2" : ""}`, n), some.map((_, c) => `${front[c]}: ${back[c]}`), [
        (d, s) => layouts.flipCards(d, { ...s, on_screen: ["", "Turn each card to read it."], practice: { items: set(front), feedback: set(back) } }),
      ]);
      expected.push(...front, ...back);
    }
    else if (kind === "interactive/sorting") {
      const piles = list.piles ?? value.piles, cards = value.cards ?? list;
      course.slide(own(`${heading}: your turn`, n), [...cards.map(entry => card(entry.title)), `Groups: ${piles.map(pile => pile[1]).join("; ")}`], (d, s) => layouts.sorting(d, { ...s, on_screen: ["", "Choose a group for each one."], practice: { items: set(cards.map(entry => card(entry.title))), categories: set(piles.map(pile => pile[1])), feedback: set(cards.map(entry => piles.find(pile => pile[0] === entry.pileId)[1])) } }));
      const sorted = piles.map(pile => [pile[1], cards.filter(entry => entry.pileId === pile[0]).map(entry => card(entry.title))]).filter(([, some]) => some.length);
      if (sorted.some(([, some]) => some.length > 2) || sorted.flat(2).join(" ").split(" ").length > 62) for (const [group, some] of sorted) course.points(own(`How they sort: ${group}`, n), some, [group]);
      else course.parts(own(`${heading}: how they sort`, n), sorted.map(([group, some]) => `${group}: ${some.join("\n\n")}`), sorted);
      expected.push(...cards.map(entry => card(entry.title)));
    }
    else if (kind === "knowledgeCheck/multiple choice") list.forEach(q => {
      const options = q.answers.map(answer => ({ text: answer.title, fits: answer.correct === true, feedback: answer.feedback ?? (answer.correct ? q.feedbackCorrect : q.feedbackIncorrect) ?? q.feedback }));
      course.quiz(own(`Lesson ${n}: check your understanding`, n), [], q.title, options);
      expected.push(q.title, ...options.flatMap(option => [option.text, option.feedback]));
    });
    else if (kind === "multimedia/audio" || kind === "multimedia/video") for (const entry of list) {
      const spoken = entry.media.audio?.transcript ?? entry.media.video?.avatarSettings?.audio?.transcript;
      const words = kind.endsWith("audio") ? spoken.split(/\s(?=\d\. )/) : [spoken];
      if (words.length > 1) course.points(own(`${heading}: in short`, n), words); else course.prose(own(`${heading}: introduction`, n), words);
      expected.push(...words);
    }
    else throw new Error(`Lesson ${n}: nothing here draws ${kind}`);
  }
  if (lessons.length > 1) { const next = lessons[i + 1]; course.menu(own(next ? `Lesson ${n} finished` : "You’ve reached the end", n), [next ? `Next: ${next.lesson}` : "Return to the list of lessons"], [[next ? `Next: ${short(next.lesson)}` : "Return to the list of lessons", next ? course.idOf(i + 3, 1) : course.idOf(1, 2)], next ? ["The list of lessons", course.idOf(1, 2)] : ["Return to the first slide", course.idOf(1, 1)]]); }
});
course.finish({ minutes: Math.max(5, Math.round(expected.join(" ").split(/\s+/).length / 200 / 5) * 5), expected, out });
