/**
 * A leadership style as a slide course (program owner, December 23, 2026): one course for each of the 16 styles, with
 * sound and no video, in the pattern of lesson-kit.mjs.
 *
 * The sound is the style's own recorded conversation, cut between speakers so that each slide plays its part of it, with
 * the recording's own captions. Nothing is recorded, generated or changed, and the whole recording stays where it is.
 * What stands on a slide is planned in outlines/leadership-styles.mjs. Every word of the style's page in the guide is
 * behind a "Learn more" button or an "Open" button.
 *
 * Usage: node --experimental-strip-types scripts/slides/courses/leadership-style.mjs servant   (or "all")
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { momentFor } from "../../../lib/leadership/in-the-moment.ts";
import { sentences } from "./course-kit.mjs";
import { LessonCourse } from "./lesson-kit.mjs";
import { STYLES } from "./outlines/leadership-styles.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const json = path => JSON.parse(readFileSync(join(root, path), "utf8"));
const guide = json("lib/leadership/styles/guide.json"), podcasts = json("lib/leadership/style-podcasts.json");
const flat = text => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
const seconds = stamp => stamp.split(":").reduce((sum, part) => sum * 60 + Number(part), 0);
const cap = text => text[0].toUpperCase() + text.slice(1);

/** The recording's captions, and the moment between speakers where each turn ends. */
function timed(podcast) {
  const cues = readFileSync(join(root, "public", podcast.captions), "utf8").replace(/\r/g, "").split(/\n\n+/).map(block => /(\S+) --> (\S+)[^\n]*\n([\s\S]+)/.exec(block)).filter(Boolean)
    .map(([, start, end, text]) => ({ start: seconds(start), end: seconds(end), text: text.replace(/\n/g, " ").trim() }));
  const ends = [];
  let c = 0, said = "";
  for (const { text } of podcast.turns) {
    const want = flat(text);
    said = "";
    while (said.length < want.length && c < cues.length) said += flat(cues[c++].text);
    if (said !== want) throw new Error(`The captions and the transcript of "${podcast.title}" part at: ${text.slice(0, 60)} | ${said.slice(-60)}`);
    ends.push({ cue: c, at: c < cues.length ? (cues[c - 1].end + cues[c].start) / 2 : undefined });
  }
  return { cues, ends };
}

/** One slide's part of the recording, copied without a change to its sound. */
function clip(slug, podcast, { cues, ends }, from, to, n) {
  const start = from ? ends[from - 1].at : 0, stop = ends[to].at, folder = `/learning-media/leadership-styles/${slug}/slides`, src = `${folder}/part-${String(n).padStart(2, "0")}.mp3`;
  mkdirSync(join(root, "public", folder), { recursive: true });
  if (!existsSync(join(root, "public", src)) || process.argv.includes("--cut")) execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", String(start), ...(stop ? ["-to", String(stop)] : []), "-i", join(root, "public", podcast.src), "-c", "copy", "-map_metadata", "-1", "-write_xing", "0", "-id3v2_version", "0", join(root, "public", src)]);
  return { src, cues: cues.slice(from ? ends[from - 1].cue : 0, ends[to].cue).map(cue => ({ start: Math.max(0, Math.round((cue.start - start) * 1000) / 1000), end: Math.round((cue.end - start) * 1000) / 1000, text: cue.text })) };
}

export function build(slug) {
  const style = guide.styles.find(entry => entry.slug === slug), podcast = podcasts[slug], plan = STYLES[slug], moment = momentFor(slug, "dhs"), { look, swot, impact } = style;
  const expected = [style.summary, style.staff, style.opener, ...look.paragraphs, look.behaviors_intro, ...look.behaviors.flatMap(b => [b.label, b.text]), ...Object.values(swot).flat(), ...impact.intro, ...impact.points.flatMap(p => [p.title, ...p.text]), impact.what_to_do_intro, ...impact.what_to_do.flatMap(d => [d.label, d.text]),
    ...sentences(moment.situation), moment.question, ...moment.responses.flatMap(r => [r.text, r.feedback, r.staff, r.service]), moment.reflection, moment.tryThisWeek, ...podcast.turns.map(turn => turn.text)].filter(Boolean);
  const course = new LessonCourse({ id: plan.id, slug: `leadership-${slug}`, title: style.name, summary: style.summary });
  const labeled = items => items.map(({ label, text }) => ({ texts: [label ? `${label}. ${text}` : text] }));
  const times = timed(podcast);
  const behind = {
    helps: () => [{ title: "Where it helps", texts: swot.helps }, { title: "When to use it on purpose", texts: swot.on_purpose }],
    short: () => [{ title: "Where it falls short", texts: swot.falls_short }, { title: "What it puts at risk", texts: swot.at_risk }],
    do: () => [{ texts: [impact.what_to_do_intro, ...impact.what_to_do.map(d => (d.label ? `${d.label}. ${d.text}` : d.text))].filter(Boolean) }],
  };

  course.lesson("Listen and look");
  course.cover([style.summary, style.opener], style.summary, "", plan.pictures);
  course.idea("What it means for staff", { say: style.staff, lines: [style.staff], as: "photo", pictures: plan.pictures.slice(1), parts: [{ title: "At a glance", texts: [style.summary] }, { title: "Why it matters", texts: [style.opener] }] });
  let from = 0, part = 0;
  course.photoTurn = [...slug].reduce((sum, letter) => sum * 7 + letter.charCodeAt(0), 0) % 50;
  for (const row of plan.slides) {
    if (row === "?") {
      course.explore("How it affects staff and fair service", "Open each effect.", impact.points.map(point => [point.title, [{ texts: [cap(point.text[0]), ...point.text.slice(1)] }]]), [impact.intro[0]]);
      course.lesson("Your turn");
      course.told("A moment at work", moment.situation);
      course.quiz("Your choice", moment.situation, moment.question, moment.responses.map(r => ({ text: r.text, feedback: r.feedback, fits: r.fit === "strong" })));
      course.explore("How each choice lands", "Open a choice to see what it does for staff and for the people you serve.", moment.responses.map((r, i) => [`The ${["first", "second", "third"][i]} choice`, [{ texts: [r.text, `For staff: ${r.staff}`, `For the people you serve: ${r.service}`] }]]));
      continue;
    }
    const [to, title, lines, more] = row, turns = podcast.turns.slice(from, to + 1);
    course.idea(title, { say: turns.map(turn => `${turn.speaker}: ${turn.text}`), lines: to === podcast.turns.length - 1 ? [moment.reflection] : lines, parts: part === 1 ? [{ texts: look.paragraphs }] : behind[more]?.(), voice: clip(slug, podcast, times, from, to, ++part) });
    if (more === "behaviors") course.explore("Five things to look for", look.behaviors_intro || "Open each one, then think about where you have seen it.", look.behaviors.map(({ label, text }) => [label, [{ texts: [text] }]]));
    from = to + 1;
  }
  if (from !== podcast.turns.length) throw new Error(`${slug}: the slides stop at turn ${from} of ${podcast.turns.length}.`);
  course.idea("Try this week", { say: moment.tryThisWeek, lines: [moment.tryThisWeek], as: "photo" });
  course.menu("You’ve reached the end", "You’ve reached the end. Open the Resources, or start again.", [["Resources", "RESOURCES"], ["Return to the first slide", course.idOf(1, 1)]]);
  const files = kind => `/downloads/leadership/one-dhs-leadership-styles-guide.${kind}`, bytes = path => statSync(join(root, "public", path)).size;
  course.file("guidewordfile", "Leadership styles guide", files("docx"), "application/vnd.openxmlformats-officedocument.wordprocessingml.document", bytes(files("docx")));
  course.file("guidepdffile", "Leadership styles guide", files("pdf"), "application/pdf", bytes(files("pdf")));
  const RESOURCES = course.resources("Resources", [
    { label: "DHS Equity Analysis Toolkit", note: "Work through who a decision affects and how.", href: "/learn/equity-toolkit" },
    { label: `${style.name}: the full page`, note: "Everything in this course on one page.", href: `/learn/leadership/styles/${slug}` },
    { label: "Leadership styles guide", note: "All 16 styles, to keep.", files: [["Word", "guidewordfile"], ["PDF", "guidepdffile"]] },
    ...style.related.slice(0, 1).map(other => guide.styles.find(entry => entry.slug === other)).map(other => ({ label: other.name, note: "Often compared with this style.", href: `/learn/leadership/styles/${other.slug}` })),
  ], { size: 4 });
  course.aim = { RESOURCES };
  course.finish({ minutes: Math.round(podcast.minutes + 10), expected });
}

const asked = process.argv[2];
for (const slug of asked === "all" ? Object.keys(STYLES) : [asked]) { try { build(slug); } catch (error) { console.log(`${slug}: ${error.message}`); process.exitCode = 1; } }
