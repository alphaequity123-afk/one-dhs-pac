import { readFileSync, statSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import tour from "../data/program-walkthrough-v2.json";
import goals from "../data/equity-toolkit/equity-goals.json";
import { ProgramWalkthrough } from "../components/program-walkthrough";
import { chapterAt } from "../lib/media/player";

const base = "public" + tour.media;
const captions = readFileSync(base + "/captions.vtt", "utf8").replaceAll("\r", "");
const transcript = readFileSync(base + "/transcript.txt", "utf8");
const clock = (time: string) => time.split(":").reduce((s,a)=>s*60+Number(a),0);
const plain = (copy: string) => copy.replace(/[^a-z0-9]/gi,"").toLowerCase();

it("keeps all ten chapters, the two speakers and all six goals accessible", () => {
  const html = renderToStaticMarkup(<ProgramWalkthrough />);
  expect(html).toContain(tour.media + "/video.mp4");
  expect(html).toContain("Show larger captions below");
  expect(html).toContain("guide=reminders");
  expect(html).toContain("#equity-work-plan");
  expect(html).toContain("#find-a-style");
  expect(html).toContain("#podcast-equity-toolkit");
  expect(html).toContain("/practice/disability/communication");
  expect(html).toContain("/practice/disability/funding");
  expect(html).not.toMatch(/avatar|digital twin|four-minute|autoPlay/i);
  expect(tour.chapters).toHaveLength(10);
  expect(tour.durationSeconds).toBeGreaterThan(400);
  expect(tour.chapters[0].start).toBe(0);
  expect(tour.chapters[0].narration).toContain("Pull up a chair");
  for (const goal of goals.goals) {
    expect(tour.chapters[1].kelly).toContain(goal.title);
    expect(html).toContain("#" + goal.id);
  }
  for (const [i,c] of tour.chapters.entries()) {
    expect(chapterAt(tour.chapters, c.start)).toBe(i);
    expect(transcript).toContain(c.narration);
    expect(transcript).toContain(c.kelly);
    for (const link of c.links) expect(transcript).toContain(link.href);
    expect(html).toContain('id="walkthrough-chapter-'+(i+1)+'"');
    expect(c.links[0].href).toMatch(/^\/(?!\/)/);
  }
});

it("pairs every recorded line with nonoverlapping speaker cues inside its chapter", () => {
  const lines: string[][] = tour.chapters.map(() => []);
  let prev=0;
  for (const block of captions.trim().split("\n\n").slice(1)) {
    const [,time,voice] = block.split("\n");
    const [from,to]=time.split(" --> ").map(clock);
    expect(from).toBeGreaterThanOrEqual(prev);
    expect(to).toBeGreaterThan(from);
    expect(to).toBeLessThan(tour.durationSeconds);
    const i=chapterAt(tour.chapters,from);
    expect(to).toBeLessThan(tour.chapters[i+1]?.start ?? tour.durationSeconds);
    expect(voice).toMatch(/^<v (Kelly|Gary Banks)>.+<\/v>$/);
    lines[i].push(voice.replace(/<[^>]*>/g,""));
    prev=to;
  }
  for (const [i,c] of tour.chapters.entries())
    expect(plain(lines[i].join(" "))).toEqual(plain(c.narration+c.kelly));
  expect(statSync(base+"/video.mp4").size).toBeGreaterThan(1000000);
});
