import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fileText, newCourse } from "@/lib/slides/draft";
import { readPageResult } from "../../main/self-check";
import { RUN, selfCheck, STEPS } from "../../slides/renderer/self-check";
import type { DesktopBridge } from "../../slides/renderer/slide-host";
import type { SlidePublishedVersion } from "../../slides/shared/bridge";
import { scratch } from "./help";
import { joined, type Joined } from "./slides-joined";

// "Slide Builder.exe" --self-check <folder>, the page's part (slides/renderer/self-check.ts). It is run here on a
// folder of its own, joined to the main process's side as the program joins them, with no window and no engine.
const folder = scratch();
afterEach(() => { vi.unstubAllGlobals(); });

/** A courses folder with the program around it, and the page's own way of reading an address of the program. */
function program(): Joined & { root: string; bridge: DesktopBridge } {
  const root = folder(), at = joined(root);
  vi.stubGlobal("fetch", (address: string) => at.ask(address));
  return { ...at, root, bridge: at.page };
}
const failed = (steps: { step: string; result: string; reason: string }[]) => steps.filter(step => step.result !== "pass").map(step => `${step.step}: ${step.reason}`);
const PUBLISHED = "The course is published", NOT_RUN = "Not run, because an earlier step did not pass.";
/** A bridge that publishes, for as long as the main process does not: the version is really kept, and three files are named. */
const publishing = (at: Joined, change: (answer: Record<string, unknown>) => Record<string, unknown> = answer => answer): DesktopBridge => ({
  ...at.page,
  slidePublishNow: async (id: string) => {
    const kept = await at.page.slideOpen(id), answer = await at.page.slidePublish(id, 1, kept!.file);
    if (!answer.published) throw new Error("The stand-in could not keep the version.");
    const versions: SlidePublishedVersion[] = await at.page.slidePublishedList(id);
    return change({
      published: true, version: answer.version, versions, renumbered: 0, notes: [],
      folder: { grant: "0123456789abcdef0123456789abcdef", path: join(at.place().path, "Published", "Self-check slide course") },
      files: [
        { kind: "web", name: "self-check-slide-course-v1-web.zip", use: "For a website.", bytes: 3000 },
        { kind: "scorm", name: "self-check-slide-course-v1-scorm12.zip", use: "For a learning system.", bytes: 4000 },
        { kind: "course", name: "self-check-slide-course.slide-course.zip", use: "To open it again.", bytes: 2000 },
      ],
    }) as never;
  },
});

describe("the page's part of Slide Builder's check of itself", () => {
  it("has the name the main process calls it by, on the page the main process opens", () => {
    const main = readFileSync(new URL("../../slides/main/main.ts", import.meta.url), "utf8");
    expect(main).toContain(`run: "${RUN}"`);
    expect(main).toContain(`page: "self-check.html"`);
  });

  it("writes a course in an empty folder, changes it, restores it and opens it again, by the program's own calls", async () => {
    const { bridge, root, asked, shown } = program();
    const result = await selfCheck(bridge);
    expect(result.steps.map(step => step.step)).toEqual([...STEPS]);
    // Until the main process publishes, that one step says so and does not pass. Every other one is run all the same.
    expect(failed(result.steps)).toEqual("slidePublishNow" in bridge ? [] : [`${PUBLISHED}: Not there yet: this copy of Slide Builder cannot publish a course.`]);
    for (const step of result.steps) expect(step.reason, step.step).toMatch(/\.$/);
    // It is a check with nobody at the computer: no window is asked for, and no folder is shown.
    expect([asked, shown]).toEqual([[], []]);

    // What it says it wrote is what is on the disk: one course, with its words, its picture and its question.
    expect(result.course).toEqual({ id: expect.any(String), title: "Self-check slide course" });
    const place = join(root, "Slide courses", result.course!.id), kept = JSON.parse(readFileSync(join(place, "course.json"), "utf8")) as { title: string; file: { course: { media: { src: string; alt?: string }[]; sections: { slides: { title: string; objects: { kind: string }[] }[] }[] } } };
    expect(readdirSync(join(root, "Slide courses"))).toEqual([result.course!.id]);
    expect(kept.title).toBe("Self-check slide course");
    const slides = kept.file.course.sections.flatMap(section => section.slides);
    expect(slides.map(slide => slide.objects.map(object => object.kind))).toEqual([["title", "text"], ["title", "text", "picture"], ["title", "question"]]);
    expect(kept.file.course.media).toHaveLength(1);
    expect(kept.file.course.media[0].alt).toBeTruthy();
    expect(readdirSync(join(place, "files"))).toEqual([kept.file.course.media[0].src.replace("bucket:", "")]);
    // The version it was restored to, and the course as it was just before that.
    expect(readdirSync(join(place, "versions")).filter(name => name.endsWith(".json"))).toHaveLength(2);
    expect(JSON.stringify(slides)).not.toContain("changed after");
    // The main process looks at the disk with what the page gave back, and takes it as it is.
    expect(readPageResult(result)).toEqual(result);
  });

  it("publishes as the screens do, and says where each file went", async () => {
    const at = program(), result = await selfCheck(publishing(at));
    expect(failed(result.steps)).toEqual([]);
    expect(result.published).toEqual({
      folder: join(at.root, "Published", "Self-check slide course"),
      files: [
        { kind: "web", name: "self-check-slide-course-v1-web.zip", bytes: 3000 },
        { kind: "scorm", name: "self-check-slide-course-v1-scorm12.zip", bytes: 4000 },
        { kind: "course", name: "self-check-slide-course.slide-course.zip", bytes: 2000 },
      ],
    });
    expect(readPageResult(result)).toEqual(result);
  });

  it("does not pass a publishing that is short of a file, has something to note, or was refused", async () => {
    const outcomes: [(answer: Record<string, unknown>) => Record<string, unknown>, RegExp][] = [
      [answer => ({ ...answer, files: (answer.files as unknown[]).slice(0, 2) }), /course file/],
      [answer => ({ ...answer, folder: undefined }), /where/],
      [answer => ({ ...answer, notes: ["The course file was left out. A file is missing."] }), /The course file was left out\. A file is missing\./],
      [() => ({ published: false, stage: "check", problems: ["A picture has no description."] }), /A picture has no description\./],
    ];
    for (const [change, reason] of outcomes) {
      const result = await selfCheck(publishing(program(), change)), step = result.steps.find(one => one.step === PUBLISHED)!;
      expect(step.result, step.reason).toBe("fail");
      expect(step.reason).toMatch(reason);
      expect(result.published).toBeUndefined();
      // A publishing that failed is a failure: what follows it is not run.
      expect(result.steps.at(-1)).toEqual({ step: STEPS.at(-1), result: "fail", reason: NOT_RUN });
    }
  });

  it("does not touch a folder that already holds a course, and says why", async () => {
    const { bridge, root } = program(), theirs = newCourse("Somebody's course");
    await bridge.slideStart(fileText(theirs));
    const result = await selfCheck(bridge);
    expect(result.steps[0]).toEqual({ step: STEPS[0], result: "fail", reason: "The folder already holds a course. The self-check needs a folder of its own." });
    expect(result.steps.slice(1)).toEqual(STEPS.slice(1).map(step => ({ step, result: "fail", reason: NOT_RUN })));
    expect(result.course).toBeUndefined();
    expect(readdirSync(join(root, "Slide courses"))).toEqual([theirs.id]);
    // A deleted course is somebody's course too.
    await bridge.slideRemove(theirs.id);
    expect((await selfCheck(bridge)).steps[0]).toMatchObject({ result: "fail", reason: expect.stringContaining("already holds") });
  });

  it("a step that fails says why in the program's own words, and stops the ones after it", async () => {
    const { bridge, root } = program();
    const result = await selfCheck({ ...bridge, slidePut: async () => ({ kept: false, why: "refused", problem: "The course is too large to keep." }) });
    const at = result.steps.findIndex(step => step.result === "fail");
    expect(result.steps[at]).toMatchObject({ step: "A course is created and kept", reason: expect.stringContaining("The course is too large to keep.") });
    expect(result.steps.slice(at + 1).every(step => step.reason === NOT_RUN)).toBe(true);
    // A failure nobody foresaw is a failed step as well, never a check that ends early.
    const odd = await selfCheck({ ...bridge, slideList: async () => { throw new Error("Error invoking remote method 'slide-builder:slideList': Error: ENOENT /home/somebody"); } });
    expect(odd.steps).toHaveLength(STEPS.length);
    expect(odd.steps[0].result).toBe("fail");
    expect(existsSync(root)).toBe(true);
  });

  it("notices a picture that does not come back as it was kept", async () => {
    const at = program();
    vi.stubGlobal("fetch", async () => new Response(new Uint8Array([1, 2, 3])));
    const result = await selfCheck(at.bridge);
    expect(failed(result.steps)[0]).toMatch(/^A picture is added as the author's own file: The picture read back .* is not the one that was kept\.$/);
  });
});
