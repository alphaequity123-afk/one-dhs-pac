import { readFileSync, statSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { ProgramWalkthrough } from "../components/program-walkthrough";
import tour from "../data/program-walkthrough-v3.json";
import earlier from "../data/program-walkthrough-v2.json";
import { chapterAt, formatTime } from "../lib/media/player";
import { finderTasks } from "../lib/task-finder";
import { currentUnit } from "../lib/unit";

const base = "public" + tour.media;
const html = renderToStaticMarkup(<ProgramWalkthrough />).replaceAll("&amp;", "&").replaceAll("&#x27;", "'").replaceAll("&quot;", '"');
const plain = (text: string) => text.replace(/[^A-Za-z0-9]/g, "").toLowerCase();
const clock = (time: string) => time.split(":").reduce((seconds, part) => seconds * 60 + Number(part), 0);

it("opens one continuous, learner-controlled film with an accessible scene list", () => {
  expect(tour.media).toBe("/learning-media/program-tour/v3");
  expect(html.match(/<video\b/g)).toHaveLength(1);
  expect(html).toContain('controls=""');
  expect(html).toContain('playsInline=""');
  expect(html).toContain('poster="' + tour.media + '/poster.jpg"');
  expect(html).toContain(tour.media + "/video.mp4");
  expect(html).toContain('kind="captions"');
  expect(html).toContain("Show larger captions below");
  expect(html).toContain(tour.media + "/captions.vtt");
  expect(html).toContain(tour.media + "/transcript.txt");
  expect(html).toContain(earlier.media + "/video.mp4");
  expect(html).toContain(formatTime(Math.round(tour.durationSeconds)));
  expect(tour.durationSeconds).toBeGreaterThan(90);
  expect(tour.durationSeconds).toBeLessThan(180);
  expect(html).not.toMatch(/avatar|digital twin|autoPlay|four-minute/i);
  expect(html.match(/aria-current="step"/g)).toHaveLength(1);
  expect(tour.chapters).toHaveLength(7);
  expect(tour.chapters[0].start).toBe(0);
  for (const [index, scene] of tour.chapters.entries()) {
    expect(scene.number).toBe(index + 1);
    expect(scene.start).toBeLessThan(tour.chapters[index + 1]?.start ?? tour.durationSeconds);
    expect(chapterAt(tour.chapters, scene.start)).toBe(index);
    expect(html).toContain('aria-label="Play scene ' + scene.number + ', ');
    expect(html).toContain('id="walkthrough-chapter-' + scene.number + '"');
  }
});

it("keeps all three optional decisions available without watching the film or submitting a score", () => {
  const decisions = tour.chapters.filter(scene => scene.choices.length);
  expect(decisions).toHaveLength(3);
  expect(html).not.toMatch(/<form\b|type="submit"|autofocus/i);
  for (const scene of decisions) {
    expect(scene.prompt.trim()).not.toBe("");
    expect(html).toContain(scene.prompt);
    expect(html).toContain('id="tour-decision-' + scene.number + '"');
    expect(scene.choices).toHaveLength(2);
    expect(scene.choices.filter(choice => choice.preferred)).toHaveLength(1);
    expect(new Set(scene.choices.map(choice => choice.feedback)).size).toBe(2);
    for (const choice of scene.choices) {
      expect(html).toContain(choice.label);
      expect(choice.feedback.trim().length).toBeGreaterThan(12);
      expect(html).not.toContain(choice.feedback);
    }
  }
  expect(html.match(/aria-pressed="false" aria-controls="tour-decision-/g)).toHaveLength(6);
});

it("covers the wider site and keeps optional goal videos and the earlier tour's tools in reach", () => {
  expect(tour.chapters[0].narration).toContain("Pull up a chair");
  expect(html).toContain("optional resource for everyone in the Disability Services Division");
  expect(html).toContain("Gary Banks leads the One DSD Team");
  expect(html).toContain("Each section and unit should have a liaison");
  expect(html).toContain('href="/learn/adsa-goals"');
  expect(html).toContain('href="/learn/adsa-goals#resources"');
  for (const task of finderTasks(currentUnit("dsd")))
    expect(task.picks.some(({ href }) => html.includes('href="' + href + '"'))).toBe(true);
  const transcript = readFileSync(base + "/transcript.txt", "utf8");
  expect(html).toContain("guide=reminders");
  expect(html).toContain("#equity-work-plan");
  for (const scene of [...tour.chapters, ...earlier.chapters]) {
    for (const link of scene.links) {
      expect(link.href).toMatch(/^\/(?!\/)/);
      expect(html).toContain('href="' + link.href + '"');
      expect(transcript).toContain(link.href);
    }
  }
});

it("gives the spoken lines in order and only credits speakers who speak in each scene", () => {
  const transcript = readFileSync(base + "/transcript.txt", "utf8");
  expect(tour.chapters.every(scene => scene.narration)).toBe(true);
  expect(tour.chapters.filter(scene => scene.kelly).map(scene => scene.number)).toEqual([3, 5]);
  const written = html.split(/id="walkthrough-chapter-\d+"/).slice(1);
  for (const [i, scene] of tour.chapters.entries()) {
    const text = written[i];
    expect(text.includes("Gary Banks, Equity Consultant")).toBe(Boolean(scene.narration));
    expect(text.includes("Kelly, Instructor")).toBe(Boolean(scene.kelly));
    const lines = [scene.narration, scene.kelly];
    let last = -1;
    for (const line of lines.filter(Boolean)) {
      const at = plain(text).indexOf(plain(line));
      expect(at).toBeGreaterThan(last);
      expect(plain(transcript)).toContain(plain(line));
      last = at;
    }
  }
});

it("publishes the poster and recording alongside timed, named captions for both speakers", () => {
  expect(statSync(base + "/poster.jpg").size).toBeGreaterThan(1000);
  expect(statSync(base + "/video.mp4").size).toBeGreaterThan(1000000);
  const captions = readFileSync(base + "/captions.vtt", "utf8").replaceAll("\r", "");
  expect(captions.trimStart()).toMatch(/^WEBVTT/);
  let previous = 0;
  const lines: Record<string, string[]> = { "Gary Banks": [], Kelly: [] };
  for (const block of captions.trim().split(/\n\n+/).slice(1)) {
    const cue = block.split("\n");
    const index = cue.findIndex(line => line.includes(" --> "));
    expect(index).toBeGreaterThanOrEqual(0);
    const [from, to] = cue[index].split(" --> ").map(clock);
    expect(from).toBeGreaterThanOrEqual(previous);
    expect(to).toBeGreaterThan(from);
    expect(to).toBeLessThanOrEqual(tour.durationSeconds + .01);
    const scene = chapterAt(tour.chapters, from);
    expect(to + 1).toBeLessThan(tour.chapters[scene + 1]?.start ?? tour.durationSeconds);
    const voice = cue.slice(index + 1).join(" ");
    const speaker = /^<v (Kelly|Gary Banks)>/.exec(voice)?.[1];
    expect(speaker).toBeDefined();
    lines[speaker!].push(voice.replace(/<[^>]+>/g, ""));
    previous = to;
  }
  expect(plain(lines.Kelly.join(" "))).toBe(plain(tour.chapters.map(scene => scene.kelly).join(" ")));
  expect(plain(lines["Gary Banks"].join(" "))).toBe(plain(tour.chapters.map(scene => scene.narration).join(" ")));
});
