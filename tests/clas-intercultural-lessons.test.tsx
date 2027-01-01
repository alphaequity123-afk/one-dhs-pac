import { renderToStaticMarkup } from "react-dom/server";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import ClasLesson, { generateStaticParams as clasParams } from "@/app/learn/clas/curriculum/[lesson]/page";
import ClasJobAid from "@/app/learn/clas/curriculum/[lesson]/job-aid/page";
import ClasOverview from "@/app/learn/clas/curriculum/page";
import ClasCollection from "@/app/learn/clas/collection/page";
import InterculturalLesson, { generateStaticParams as interculturalParams } from "@/app/learn/intercultural/curriculum/[lesson]/page";
import InterculturalOverview from "@/app/learn/intercultural/curriculum/page";
import { CLAS, cuesFor, jobAidIds, practiceFor } from "@/lib/clas-curriculum/data";
import { lessonQuestion } from "@/lib/clas-curriculum/curriculum";
import { communitiesFor, INTERCULTURAL, lessonMedia, resourcesFor, transcriptFor } from "@/lib/intercultural-curriculum/data";
import { dsdZoneRewrites, suppliedByOriginal } from "@/lib/dsd-zone";
import { namesWorkingGroup } from "@/lib/kb/working-group-wording";
import clasApproved from "@/data/clas-curriculum/approved-media.json";
import interculturalApproved from "@/data/intercultural-curriculum/approved-media.json";
import cueFile from "@/data/clas-curriculum/cues.json";
import originalFiles from "@/data/media/original-files.json";
import protectedRecordings from "@/data/editorial/protected-recorded-resources.json";

/**
 * Step 9 of docs/ONE-CODEBASE-PLAN.md: the nine CLAS lessons with their job aids, the seven intercultural lessons, the
 * two curriculum overviews and the CLAS collection, moved from the original One DSD application on 2026-12-21. Each
 * lesson plays its approved recording with captions and a transcript; the transcripts are the protected recorded
 * words; every link answers; the owner's rules hold.
 */
afterEach(() => vi.unstubAllEnvs());

type Unit = "dhs" | "dsd";
const params = (lesson: string) => ({ params: Promise.resolve({ lesson }) });
const html = async (page: ReactElement | Promise<ReactElement>) => renderToStaticMarkup(await page);
const words = (text: string) => text.replace(/\s+/g, " ").trim();
const decode = (text: string) => text.replace(/&amp;/g, "&").replace(/&quot;/g, "\"").replace(/&#x27;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const textOf = (markup: string) => decode(markup.replace(/<[^>]+>/g, " "));
const hrefs = (markup: string) => [...markup.matchAll(/href="([^"]+)"/g)].map(match => decode(match[1]));
const sources = (markup: string) => [...markup.matchAll(/<(?:source|track|audio)[^>]*\ssrc="([^"]+)"/g)].map(match => decode(match[1]));

/** Every page the step moves, with its address, rendered for one site. */
async function pages(unit: Unit): Promise<Array<[string, string]>> {
  vi.stubEnv("PAC_UNIT", unit);
  const out: Array<[string, string]> = [];
  out.push(["/learn/clas/curriculum", await html(ClasOverview())]);
  out.push(["/learn/clas/collection", await html(ClasCollection())]);
  for (const { lesson } of clasParams()) {
    out.push([`/learn/clas/curriculum/${lesson}`, await html(ClasLesson(params(lesson)))]);
    out.push([`/learn/clas/curriculum/${lesson}/job-aid`, await html(ClasJobAid(params(lesson)))]);
  }
  out.push(["/learn/intercultural/curriculum", await html(InterculturalOverview())]);
  for (const { lesson } of interculturalParams()) out.push([`/learn/intercultural/curriculum/${lesson}`, await html(InterculturalLesson(params(lesson)))]);
  return out;
}

/** The protected recorded transcripts, as the import file holds them (data/editorial/protected-recorded-resources.json). */
function protectedTranscripts(): Map<string, string> {
  const wanted = new Set(protectedRecordings.entries.map(entry => entry.legacyId));
  const found = new Map<string, string>();
  for (const line of gunzipSync(readFileSync("data/kb/source/one-dsd-export.jsonl.gz")).toString("utf8").split("\n")) {
    if (!line.includes("\"id\":\"curriculum-")) continue;
    const record = JSON.parse(line) as { id: string; href: string; text: string };
    if (wanted.has(record.id)) found.set(record.id, record.text);
  }
  return found;
}

/** Whether this application has a page or handler for the path (app/ folders, dynamic segments included). */
function appAnswers(path: string): boolean {
  const walk = (dir: string, segments: string[]): boolean => {
    if (!segments.length) return ["page.tsx", "route.ts"].some(file => existsSync(join(dir, file)));
    const entries = readdirSync(dir).filter(name => statSync(join(dir, name)).isDirectory());
    for (const name of entries) {
      if (name.startsWith("(") && walk(join(dir, name), segments)) return true;
      if (name === segments[0] && walk(join(dir, name), segments.slice(1))) return true;
      if (/^\[\[?\.\.\..+\]\]?$/.test(name)) return true; // catch-all, optional too (the old-address routes, step 4)
      if (/^\[[^.\]]+\]$/.test(name) && walk(join(dir, name), segments.slice(1))) return true;
    }
    return false;
  };
  const clean = path.split(/[?#]/)[0];
  return walk("app", clean.split("/").filter(Boolean)) || existsSync(join("public", clean));
}
const sentFirst = new Set(dsdZoneRewrites("https://original.invalid").beforeFiles.map(rule => rule.source));

describe("CLAS and intercultural lessons (plan step 9)", () => {
  it("holds the nine CLAS lessons and job aids, the fifteen standards and the seven intercultural lessons", () => {
    expect(CLAS.modules.map(module => module.id)).toEqual(["01", "02", "03", "04", "05", "06", "07", "08", "09"]);
    expect(CLAS.standards).toHaveLength(15);
    expect(jobAidIds()).toHaveLength(9);
    for (const module of CLAS.modules) {
      expect(practiceFor(module.id)?.keyPoints.length, module.id).toBeGreaterThan(0);
      expect(lessonQuestion(module), module.id).not.toBeNull();
    }
    expect(INTERCULTURAL.modules.map(module => module.id)).toEqual(["01", "02", "03", "04", "05", "06", "07"]);
    expect(communitiesFor()).toHaveLength(32);
    expect(INTERCULTURAL.modules.map(module => communitiesFor(module.id).length)).toEqual([3,3,13,6,3,4,0]);
    expect(INTERCULTURAL.modules.map(module => resourcesFor(module.id).length)).toEqual([3, 3, 3, 1, 3, 2, 3]);
    for (const module of INTERCULTURAL.modules) expect(lessonMedia(module.id), module.id).toBeDefined();
  });

  it("plays only the approved recordings, and builds each transcript from its approved caption file", () => {
    const approved = new Map([...clasApproved.files, ...interculturalApproved.files].map(file => [file.path.replace(/^public/, ""), file.sha256]));
    const bucket = new Map((originalFiles.files as Array<[string, number, string]>).map(([address, , sha]) => ["/" + address, sha]));
    const cues = (cueFile as unknown as { lessons: Record<string, { sources: Array<{ source: string; sha256: string }> }> }).lessons;
    for (const module of CLAS.modules) {
      const folder = `/learning/clas-curriculum/${module.id}/`;
      expect([module.video, module.captions]).toEqual([folder + "lesson.mp4", folder + "captions.vtt"]);
      for (const file of ["lesson.mp4", "captions.vtt", "poster.png", "transcript.txt"]) expect(approved.has(folder + file), folder + file).toBe(true);
      expect(module.walkthrough?.audio).toBe(folder + "walkthrough.mp3");
      for (const file of ["walkthrough.mp3", "walkthrough.vtt", "walkthrough.txt"]) expect(bucket.has(folder + file), folder + file).toBe(true);
      const [video, discussion] = cues[module.id].sources;
      expect(video).toEqual({ source: module.captions, sha256: approved.get(module.captions) });
      expect(discussion).toEqual({ source: module.walkthrough?.captions, sha256: bucket.get(module.walkthrough!.captions!) });
    }
    for (const module of INTERCULTURAL.modules) {
      const media = lessonMedia(module.id)!;
      for (const address of [media.video, media.captions, media.poster]) expect(approved.has(address), address).toBe(true);
    }
  });

  it("shows the protected recorded words of all sixteen lessons, unchanged", () => {
    const transcripts = protectedTranscripts();
    const bound = protectedRecordings.entries.filter(entry => /^\/learn\/(clas|intercultural)\/curriculum\/\d\d$/.test(entry.legacyHref));
    expect(bound).toHaveLength(16);
    for (const module of CLAS.modules) {
      const recorded = words(transcripts.get(`curriculum-clas-curriculum-${module.id}`) ?? "");
      expect(recorded.length, module.id).toBeGreaterThan(4000);
      // The transcript file opens with the lesson title; the captions hold every spoken word after it.
      expect(words(`${module.title} ${cuesFor(module.id).video.map(cue => cue.text).join(" ")}`), module.id).toBe(recorded);
    }
    for (const module of INTERCULTURAL.modules) {
      const recorded = words(transcripts.get(`curriculum-intercultural-curriculum-${module.id}`) ?? "");
      expect(words(`${module.title} ${transcriptFor(module.id).map(section => section.text).join(" ")}`), module.id).toBe(recorded);
    }
  });

  for (const unit of ["dsd", "dhs"] as const) {
    it(`renders every moved page on ${unit} with its recordings, captions and transcripts`, async () => {
      const rendered = new Map(await pages(unit));
      expect(rendered.size).toBe(2 + 18 + 1 + 7);
      for (const module of CLAS.modules) {
        const page = rendered.get(`/learn/clas/curriculum/${module.id}`)!;
        expect(page).toContain(`<h1>${module.title.replace(/'/g, "&#x27;")}</h1>`);
        expect(sources(page)).toEqual(expect.arrayContaining([module.video, module.captions]));
        // One DSD archived optional discussions. The instructional media stays in both units.
        if (unit === "dsd") {
          expect(sources(page)).not.toContain(module.walkthrough!.audio);
          expect(page).not.toContain('aria-label="Podcast"');
        } else {
          expect(sources(page)).toContain(module.walkthrough!.audio);
        }
        expect(page).toContain(`poster="/learning/clas-curriculum/${module.id}/poster.png"`);
        const text = words(textOf(page));
        const cues = cuesFor(module.id);
        for (const cue of [...cues.video, ...(unit === "dhs" ? cues.walkthrough : [])]) expect(text, `${module.id}: ${cue.text}`).toContain(words(decode(cue.text)));
        for (const section of module.sections) expect(text).toContain(words(section.title));
        expect(page).toContain(`href="/learn/clas/curriculum/${module.id}/job-aid"`);
        expect(textOf(page)).toContain("Guidance for this question");
        const aid = rendered.get(`/learn/clas/curriculum/${module.id}/job-aid`)!;
        for (const section of practiceFor(module.id)!.jobAid!.sections) expect(textOf(aid)).toContain(section.heading);
      }
      for (const module of INTERCULTURAL.modules) {
        const page = rendered.get(`/learn/intercultural/curriculum/${module.id}`)!;
        const media = lessonMedia(module.id)!;
        expect(sources(page)).toEqual(expect.arrayContaining([media.video, media.captions]));
        const text = words(textOf(page));
        for (const section of transcriptFor(module.id)) expect(text).toContain(words(section.text));
        for (const resource of resourcesFor(module.id)) expect(hrefs(page)).toContain(resource.href);
      }
      expect(hrefs(rendered.get("/learn/intercultural/curriculum")!).filter(href => href.startsWith("/minnesota-communities/"))).toHaveLength(32);
      const overview = rendered.get("/learn/clas/curriculum")!;
      expect(overview.includes('aria-label="Podcast"')).toBe(unit === "dhs");
      for (const standard of CLAS.standards) expect(textOf(overview)).toContain(standard.focus);
      expect(hrefs(overview).filter(href => /^\/learn\/clas\/curriculum\/\d\d\/job-aid$/.test(href))).toHaveLength(9);
    });

    it(`keeps every link on ${unit} answering, from this application or from the fallback`, async () => {
      for (const [page, markup] of await pages(unit)) {
        for (const href of hrefs(markup)) {
          if (/^(https?:|mailto:|#)/.test(href)) continue;
          const path = href.split(/[?#]/)[0];
          expect(appAnswers(path) || suppliedByOriginal(path) || sentFirst.has(path), `${page} links to ${href}`).toBe(true);
        }
      }
    });

    it(`follows the owner's wording rules on ${unit}`, async () => {
      const BANNED: Array<[RegExp, string]> = [
        [/digital twin/i, "digital twin"], [/\bpilot/i, "pilot"], [/\bfictional\b/i, "fictional"], [/\b(Kelly|John)\b/, "voice reader name"],
        // An eyebrow in capitals ("PART 9: BRING IT TOGETHER IN YOUR WORK") is not the abbreviation.
        [/\bMNIT\b|(?<![A-Z]+:? )\bIT\b(?! [A-Z]{2})|enterprise system/, "IT"],
        [/(checked|reviewed|verified|updated)( on| as of)? (January|February|March|April|May|June|July|August|September|October|November|December) \d/i, "source-check date"],
        [/not saved|not sent|not submitted|stays? on this (page|computer|device)|nothing (you|is) (share|choose|kept)|not collected|no sign-in|without signing in|supervisors or program staff/i, "privacy or storage reassurance"],
        [/must complete|completion (target|rate)|\brequired (course|training|learning)\b/i, "completion requirement"],
      ];
      for (const [page, markup] of await pages(unit)) {
        // The recorded words are left as recorded (approved releases); the rules apply to everything written on the page.
        const text = textOf(markup.replace(/<ol id="[^"]*-passages"[\s\S]*?<\/ol>/g, " ").replace(/<details><summary>Read the complete transcript[\s\S]*?<\/details>/g, " "));
        for (const [pattern, rule] of BANNED) expect(text.match(pattern)?.[0], `${page}: ${rule}`).toBeUndefined();
        expect(namesWorkingGroup(text), `${page}: working group name`).toBe(false);
      }
    });
  }

  it("leaves the fallback with no line of its own for step 9; the hubs stay with step 7 until it ships", () => {
    for (const path of ["/learn/clas/curriculum/01", "/learn/intercultural/curriculum"]) expect(appAnswers(path), path).toBe(true);
    expect(suppliedByOriginal("/learn/clas")).toBe(true);
    expect(suppliedByOriginal("/learn/intercultural")).toBe(true);
    // The lesson tutor's guidance route stays with the original application until step 11 decides it.
    expect(suppliedByOriginal("/api/tutor")).toBe(true);
  });
});
