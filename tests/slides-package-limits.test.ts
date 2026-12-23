/**
 * Two things a published slide package must hold to, whatever the course says:
 * - a learner's saved progress fits what a SCORM 1.2 learning system has to keep (4,096 characters of
 *   cmi.suspend_data), so slide numbers have an upper bound in the format (lib/slides/schema.ts);
 * - imsmanifest.xml is XML a learning system can read, so a title's characters that XML does not allow are left out
 *   (scripts/courses/package/manifest.ts).
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { checkSlideFile, MOST_SLIDE_NUMBER, type SlideCourseFile } from "../lib/slides/schema";
import { slideCoursePackages } from "../scripts/courses/export";
import { escapeXml, manifest } from "../scripts/courses/package/manifest";
import { readSlideFile } from "../scripts/slides/page";
import { loadPlayer } from "./slides-player-scripts";

type Progress = { at: string; viewed: Set<string>; marks: Set<string>; places: Map<string, number> };
type Saving = { PACKED_LIMIT: number; packProgress(progress: Progress, index: { numbers: Map<string, number>; markable: string[] }, limit?: number): string };

const FIXTURE = "tests/fixtures/slides/example.slides.json";
const FILES = join(process.cwd(), "tests/fixtures/slides/files");
const work = mkdtempSync(join(tmpdir(), "slide-limits-"));
afterAll(() => rmSync(work, { recursive: true, force: true }));

const example = (): SlideCourseFile => structuredClone(readSlideFile(FIXTURE));

describe("slide numbers and a learner's saved progress", () => {
  const saving = loadPlayer<Saving>(["PACKED_LIMIT", "packProgress"]);

  it("keeps the saved text within what a learning system must hold, for the largest numbers the format allows", () => {
    expect(MOST_SLIDE_NUMBER).toBe(9_999);
    expect(saving.PACKED_LIMIT).toBe(4096);
    // Every number given out and every slide viewed, then only the first and the last.
    const every = new Map(Array.from({ length: MOST_SLIDE_NUMBER }, (_, n) => [`slide${n + 1}`, n + 1] as [string, number]));
    for (const viewed of [new Set(every.keys()), new Set(["slide1", `slide${MOST_SLIDE_NUMBER}`])]) {
      const text = saving.packProgress({ at: "slide1", viewed, marks: new Set(), places: new Map() }, { numbers: every, markable: [] });
      expect(text.length).toBeLessThanOrEqual(1_684);
      expect(text.length).toBeLessThan(saving.PACKED_LIMIT / 2);
    }
    // The number the review used: without the bound, two viewed slides are more than a learning system must keep.
    const loose = new Map([["a", 1], ["b", 30_000]]);
    expect(saving.packProgress({ at: "a", viewed: new Set(["a", "b"]), marks: new Set(), places: new Map() }, { numbers: loose, markable: [] }).length).toBeGreaterThan(saving.PACKED_LIMIT);
  });

  it("does not fit the format with a slide number or a next number past the bound, and says so", () => {
    const within = example();
    within.course.sections[0].slides[0].number = MOST_SLIDE_NUMBER;
    within.course.nextNumber = MOST_SLIDE_NUMBER + 1;
    expect(checkSlideFile(within).ok).toBe(true);

    for (const number of [10_000, 30_000, 200_000_000, 2 ** 53]) {
      const past = example();
      past.course.sections[0].slides[0].number = number;
      past.course.nextNumber = number + 1;
      const checked = checkSlideFile(past);
      if (checked.ok) throw new Error(`${number} was taken`);
      expect(checked.problems.join("\n"), String(number)).toContain("A slide number is at most 9,999, so that a learner's saved progress fits in every learning system.");
      expect(checked.problems.join("\n"), String(number)).toContain("A course gives out at most 9,999 slide numbers, so its next number is at most 10,000.");
    }
  });
});

describe("a title with characters XML does not allow", () => {
  /** A form feed, a start-of-heading mark, a null, a character that is never a character, and half of a pair. */
  const BAD = ["\u000c", "\u0001", "\u0000", "\ufffe", "\uffff", "\u001f", "\ud800", "\udc00"];

  it("keeps what XML allows and leaves out the rest", () => {
    expect(escapeXml(`a${BAD.join("b")}c`)).toBe("abbbbbbbc");
    expect(escapeXml("tab\there\nnew line\r\nand <b> & \"quotes\" 'too'")).toBe("tab\there\nnew line\r\nand &lt;b&gt; &amp; &quot;quotes&quot; &#39;too&#39;");
    // Letters of every script and characters made of a pair stay whole.
    expect(escapeXml("Planning a meeting: 計画 🗓 \u{1f9d1}\u200d\u{1f4bb} é")).toBe("Planning a meeting: 計画 🗓 \u{1f9d1}\u200d\u{1f4bb} é");
    // The two halves side by side are a whole character, and stay.
    expect(escapeXml("a\ud800\udc00b")).toBe("a\u{10000}b");
    expect(manifest({ id: "x", title: `One${BAD.join("-")} title`, files: [] })).toContain("<title>One------- title</title>");
  });

  it("still gives a manifest a learning system can read (xmllint)", async () => {
    for (const bad of BAD) {
      const file = example();
      file.course.title = `Planning${bad} a meeting`;
      expect(checkSlideFile(file).ok).toBe(true);
      const made = await slideCoursePackages(file, { media: [FILES], env: {} as NodeJS.ProcessEnv });
      const xml = new TextDecoder("utf-8", { fatal: true }).decode(made.scorm.find(entry => entry.name === "imsmanifest.xml")!.data);
      expect(xml).toContain("<title>Planning a meeting</title>");
      expect(xml).not.toMatch(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/);
      expect(xml.isWellFormed()).toBe(true);
      if (!existsSync("/usr/bin/xmllint")) continue;
      const dir = mkdtempSync(join(work, "xml-"));
      for (const { name, data } of made.scorm.filter(entry => /\.(xsd|xml)$/.test(entry.name))) writeFileSync(join(dir, name), data);
      expect(() => execFileSync("xmllint", ["--nonet", "--noout", "--schema", "adlcp_rootv1p2.xsd", "imsmanifest.xml"], { cwd: dir, stdio: "pipe" }), JSON.stringify(bad)).not.toThrow();
    }
  });
});
