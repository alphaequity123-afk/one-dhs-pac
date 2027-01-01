import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as clas } from "@/app/learn/clas/course/route";
import { GET as empathy } from "@/app/learn/ethnocultural-empathy/route";
import { GET as humility } from "@/app/learn/cultural-humility/route";
import { GET as toolkitCourse } from "@/app/learn/equity-toolkit/course/route";
import { GET as toolkit } from "@/app/learn/equity-toolkit/route";
import { mp3Seconds } from "./helpers/mp3";

/** The owner's narrated slide courses (2026-12-22), on One DSD and One DHS alike (lib/courses/slides.ts). */
afterEach(() => vi.unstubAllEnvs());

const COURSES = [
  { id: "cultural-humility", lessons: 6, get: humility, title: "Cultural Humility" },
  { id: "equity-analysis-toolkit", lessons: 14, get: toolkitCourse, title: "DHS Equity Analysis Toolkit" },
];
const assetPath = (url: string) => "public" + url.split("?")[0];
const source = (id: string) => readFileSync(`public/slide-courses/${id}/course.js`, "utf8");
const strings = (value: unknown, key: string): string[] =>
  Array.isArray(value) ? value.flatMap(v => strings(v, key))
    : value && typeof value === "object" ? Object.entries(value).flatMap(([k, v]) => k === key && typeof v === "string" ? [v] : strings(v, key)) : [];

/** The width in a JPEG's own header. */
function jpegWidth(path: string) {
  const b = readFileSync(path);
  for (let i = 2; i < b.length;) {
    if (b[i + 1] >= 0xc0 && b[i + 1] <= 0xc3) return b.readUInt16BE(i + 7);
    i += 2 + b.readUInt16BE(i + 2);
  }
  return 0;
}

const UNITS = [["dsd", "One DSD", "One DHS"], ["dhs", "One DHS", "One DSD"]];

async function namesItsApplication(get: () => Promise<Response>, title: string, unit: string, name: string, other: string) {
  vi.stubEnv("PAC_UNIT", unit);
  const response = await get(), html = await response.text();
  expect(html).toContain(`<b id="hsite">${name}</b><span>People, Access and Culture</span>`);
  expect(html).toContain(`<title>${title} · ${name} People, Access and Culture</title>`);
  expect(html).not.toContain(other);
  expect(html).not.toContain("{{");
  expect(html).toContain('<a href="/ask">Ask</a><a href="/learn">Learn</a>');
  expect(response.headers.get("content-security-policy")).toContain("script-src 'self';");
  expect(html).not.toMatch(/<script(?! src=)/);
  for (const [, file] of html.matchAll(/(?:src|href)="(\/slide-courses\/[^"]+)"/g)) expect(existsSync("public" + file), file).toBe(true);
}

describe.each(COURSES)("the $title slides", ({ id, lessons, get, title }) => {
  const course = JSON.parse(source(id).split("\n")[0].replace(/^window\.COURSE=/, "").replace(/;$/, ""));

  it("has every lesson, and every recording, picture and download it names", () => {
    expect(course.title).toBe(title);
    expect(course.lessons).toHaveLength(lessons);
    const files = [...strings(course, "file"), ...strings(course, "photo"), ...strings(course, "href")];
    expect(files.length).toBeGreaterThan(lessons);
    for (const file of files) {
      expect(file.startsWith(`/slide-courses/${id}/`), file).toBe(true);
      expect(existsSync(assetPath(file)), file).toBe(true);
    }
  });

  it("keeps every picture in 4K", () => {
    for (const photo of new Set(strings(course, "photo"))) expect(jpegWidth("public" + photo), photo).toBeGreaterThanOrEqual(3840);
  });

  it("has narration as long as its captions say, with the words beside it", () => {
    const walk = (v: any): any[] => Array.isArray(v) ? v.flatMap(walk) : v && typeof v === "object" ? (v.file && v.cues ? [v] : Object.values(v).flatMap(walk)) : [];
    const recordings = walk(course);
    if (id === "equity-analysis-toolkit") {
      // Retain the Rise narration for every introduction and the closing on a new slide import.
      expect(recordings).toHaveLength(15);
      for (const { file } of recordings) {
        const revision = createHash("sha256").update(readFileSync(assetPath(file))).digest("hex").slice(0, 12);
        expect(file.endsWith("?v=" + revision), file).toBe(true);
      }
    }
    expect(recordings.length).toBeGreaterThanOrEqual(lessons);
    for (const r of recordings) {
      expect(Math.abs(mp3Seconds(assetPath(r.file)) - r.dur), r.file).toBeLessThan(1);
      expect(r.cues.length, r.file).toBeGreaterThan(0);
      expect(r.cues.at(-1).e, r.file).toBeLessThanOrEqual(r.dur + 0.5);
    }
  });

  it("uses the owner's wording", () => {
    expect(source(id)).not.toMatch(/senior manager|division director|equity director/i);
    expect(source(id)).not.toMatch(/\bAI\b|One DSD|One DHS/);
  });

  it.each(UNITS)("names %s in its own header and links back to it", (unit, name, other) => namesItsApplication(get, title, unit, name, other));
});

/** A course made in Slide Builder lists its slides in order, with its own names for a photo and a recording. */
describe("the National CLAS Standards slides", () => {
  const id = "national-clas-standards";
  const course = JSON.parse(source(id).split("\n")[0].replace(/^window\.COURSE=/, "").replace(/;$/, ""));
  const photos = strings(course.slides.map((s: any) => s.photo), "src"), sounds = course.slides.flatMap((s: any) => s.audio ? [s.audio] : []);

  it("has every slide, and every recording and picture it names", () => {
    expect(course.title).toBe("National CLAS Standards");
    expect(course.parts).toHaveLength(9);
    expect(course.slides).toHaveLength(41);
    expect(sounds).toHaveLength(41);
    for (const file of [...photos, ...strings(sounds, "src")]) {
      expect(file.startsWith(`/slide-courses/${id}/media/`), file).toBe(true);
      expect(existsSync("public" + file), file).toBe(true);
    }
  });

  it("keeps every picture in 4K", () => {
    for (const photo of new Set(photos)) expect(jpegWidth("public" + photo), photo).toBeGreaterThanOrEqual(3840);
  });

  it("has narration as long as its captions say", () => {
    for (const a of sounds) {
      expect(Math.abs(mp3Seconds("public" + a.src) - a.seconds), a.src).toBeLessThan(1);
      expect(a.cues.at(-1).e, a.src).toBeLessThanOrEqual(a.seconds + 0.5);
    }
  });

  it("uses the owner's wording, and links within the application it is read in", () => {
    expect(source(id)).not.toMatch(/senior manager|division director|equity director/i);
    expect(source(id)).not.toMatch(/\bAI\b|One DSD|One DHS|peopleaccessculture\.com/);
    expect(strings(course.slides.map((s: any) => s.links ?? []), "href")).toContain("/learn/clas/curriculum");
  });

  it.each(UNITS)("names %s in its own header and links back to it", (unit, name, other) => namesItsApplication(clas, "National CLAS Standards", unit, name, other));
});

describe.each(["dsd", "dhs"])("the Toolkit on %s", unit => {
  it("opens the slides for its course and keeps the analysis tool and the cultural briefs", async () => {
    vi.stubEnv("PAC_UNIT", unit);
    const html = await (await toolkit()).text();
    expect(html).toContain('<a id="course-tab" href="/learn/equity-toolkit/course">Course</a>');
    expect(html).toContain('<a id="briefs-tab" href="#briefs">');
    expect(html).toContain('<a id="tool-tab" href="#analysis-1">');
    const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(([, code]) => code.includes("const lesson="))![1];
    const opened = (hash: string) => {
      const replace = vi.fn();
      new Function("location", "document", "addEventListener", script)({ hash, replace }, { documentElement: {} }, () => {});
      return replace.mock.calls[0]?.[0];
    };
    expect(opened("")).toBe("/learn/equity-toolkit/resources");
    expect(opened("#overview")).toBe("/learn/equity-toolkit/course");
    expect(opened("#lesson-6")).toBe("/learn/equity-toolkit/course#lesson-6");
    for (const stays of ["#analysis-3", "#briefs", "#brief/hmong"]) expect(opened(stays), stays).toBeUndefined();
  });
});

/** Ethnocultural Empathy, made in Slide Builder as the CLAS course was. */
describe("the Ethnocultural Empathy slides", () => {
  const id = "ethnocultural-empathy";
  const course = JSON.parse(source(id).split("\n")[0].replace(/^window\.COURSE=/, "").replace(/;$/, ""));
  const photos = strings(course.slides.map((s: any) => s.photo), "src"), sounds = course.slides.flatMap((s: any) => s.audio ? [s.audio] : []);

  it("has every slide, and every recording and picture it names", () => {
    expect(course.title).toBe("Ethnocultural Empathy");
    expect(course.parts).toHaveLength(5);
    expect(course.slides).toHaveLength(26);
    expect(sounds).toHaveLength(26);
    for (const file of [...photos, ...strings(sounds, "src")]) {
      expect(file.startsWith(`/slide-courses/${id}/media/`), file).toBe(true);
      expect(existsSync("public" + file), file).toBe(true);
    }
  });

  it("keeps every picture in 4K", () => {
    for (const photo of new Set(photos)) expect(jpegWidth("public" + photo), photo).toBeGreaterThanOrEqual(3840);
  });

  it("has narration as long as its captions say, with no broken characters", () => {
    for (const a of sounds) {
      expect(Math.abs(mp3Seconds("public" + a.src) - a.seconds), a.src).toBeLessThan(1);
      expect(a.cues.at(-1).e, a.src).toBeLessThanOrEqual(a.seconds + 0.5);
    }
    expect(source(id)).not.toContain("\uFFFD");
  });

  it("uses the owner's wording, scores nobody, and names its source", () => {
    expect(source(id)).not.toMatch(/senior manager|division director|equity director|supervisor/i);
    expect(source(id)).not.toMatch(/\bAI\b|One DSD|One DHS|peopleaccessculture\.com/);
    expect(source(id)).not.toMatch(/your score|unconscious bias/i);
    expect(strings(course.slides.map((s: any) => s.links ?? []), "href")).toContain("https://doi.org/10.1037/0022-0167.50.2.221");
  });

  it.each(UNITS)("names %s in its own header and links back to it", (unit, name, other) => namesItsApplication(empathy, "Ethnocultural Empathy", unit, name, other));
});
