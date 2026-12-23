import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { crc32, inflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { apply, newCourse, type Action, type Draft } from "@/lib/courses/builder/draft";
import type { PublishFolder } from "@/lib/courses/builder/host";
import { inFileAddress } from "@/lib/courses/builder/in-file";
import { packageFailure, publishInto, readyToPublish, type Ready } from "@/lib/courses/builder/publish";
import { addCourse, bytesPrint, memoryStore, type CourseStore } from "@/lib/courses/builder/store";

// Publishing a course into a folder (publish.ts, publishInto): the Publish window does it, and so does the desktop
// application's check of itself, so both write the same three files, in the same order, with the same words.
const PHOTO = "team-meeting-1a2b3c4d.webp";
const photoBytes = new Uint8Array(readFileSync("public/equity-toolkit-player/photos/lesson-01-960.webp"));
const fromPublic = async (address: string) => { const path = join("public", address); return existsSync(path) ? new Uint8Array(readFileSync(path)) : undefined; };
const must = (draft: Draft, action: Action) => { const made = apply(draft, action); if (made.refused) throw new Error(made.refused); return made.draft; };

function withPhoto(title = "Meeting a new colleague"): Draft {
  let draft = must(newCourse(title), { type: "addBlock", lesson: "lesson-1", index: 1, kind: "image" });
  const block = draft.course.lessons[0].blocks[1].key;
  draft = must(draft, { type: "set", target: { at: "block", lesson: "lesson-1", block }, path: ["photo"], value: { src: inFileAddress(PHOTO), alt: "Two colleagues talking over coffee at a small table.", width: 960, height: 640 } });
  return draft;
}
async function kept(draft: Draft, withFile = true): Promise<{ store: CourseStore; id: string }> {
  const store = memoryStore();
  const record = await addCourse(store, draft);
  if (withFile) await store.putFile({ course: record.id, file: PHOTO, type: "image/webp", name: "Team meeting.jpg", data: new Blob([photoBytes], { type: "image/webp" }), print: await bytesPrint(photoBytes) });
  return { store, id: record.id };
}
function folder(failOn?: string) {
  const written: { name: string; bytes: Uint8Array }[] = [];
  const into: PublishFolder = {
    path: "/courses/Published/Meeting a new colleague",
    async write(name, data) {
      if (name === failOn) throw new Error("The disk is full.");
      const parts = Array.isArray(data) ? data : [data];
      const bytes = Buffer.concat(await Promise.all(parts.map(async part => typeof part === "string" ? Buffer.from(part, "utf8") : part instanceof Blob ? Buffer.from(await part.arrayBuffer()) : Buffer.from(part as Uint8Array))));
      written.push({ name, bytes: new Uint8Array(bytes) });
      return `${into.path}/${name}`;
    },
    async open() {},
  };
  return { into, written };
}
/** The names in a zip, from the list at its end, each checked against its checksum. */
function names(data: Uint8Array): string[] {
  const buffer = Buffer.from(data.buffer, data.byteOffset, data.byteLength), found: string[] = [];
  let at = buffer.readUInt32LE(buffer.length - 22 + 16);
  for (let i = buffer.readUInt16LE(buffer.length - 22 + 10); i > 0; i--) {
    const length = buffer.readUInt16LE(at + 28), name = buffer.toString("utf8", at + 46, at + 46 + length), offset = buffer.readUInt32LE(at + 42);
    const packed = buffer.subarray(offset + 30 + length, offset + 30 + length + buffer.readUInt32LE(at + 20));
    expect(crc32(buffer.readUInt16LE(at + 10) ? inflateRawSync(packed) : packed), name).toBe(buffer.readUInt32LE(at + 16));
    found.push(name);
    at += 46 + length + buffer.readUInt16LE(at + 30) + buffer.readUInt16LE(at + 32);
  }
  return found;
}
const ready = (draft: Draft): Ready => { const made = readyToPublish(draft); if (!made.ok) throw new Error(made.problem); return made; };

describe("a course ready to publish", () => {
  it("is named from its title: the web copy, the TrainLink file and the course file", () => {
    const made = readyToPublish(withPhoto("Meeting a new colleague: week 1"));
    expect(made.ok).toBe(true);
    if (!made.ok) return;
    expect(made.names).toEqual({ web: "meeting-a-new-colleague-week-1-web.zip", scorm: "meeting-a-new-colleague-week-1-scorm12.zip", course: "meeting-a-new-colleague-week-1.course.json" });
    expect(made.file.course.title).toBe("Meeting a new colleague: week 1");
    expect(made.course.lessons).toHaveLength(1);
  });

  it("is refused, in words, when a package could not hold it", () => {
    const draft = withPhoto();
    const broken = { ...draft, course: { ...draft.course, lessons: [] } } as Draft;
    const made = readyToPublish(broken);
    expect(made.ok).toBe(false);
    if (!made.ok) expect(made.problem.length).toBeGreaterThan(20);
  });
});

describe("publishing a course into a folder", () => {
  it("writes the web copy, the TrainLink file and the course file, in that order, and says what each is for", async () => {
    const draft = withPhoto(), { store, id } = await kept(draft), { into, written } = folder();
    const said: [string, string][] = [];
    const done = await publishInto(ready(draft), { id, store, into, fetch: fromPublic, progress: (words, stage) => said.push([stage, words]) });
    expect(done.ok).toBe(true);
    if (!done.ok) return;
    expect(written.map(file => file.name)).toEqual(["meeting-a-new-colleague-web.zip", "meeting-a-new-colleague-scorm12.zip", "meeting-a-new-colleague.course.json"]);
    expect(done.files.map(file => [file.kind, file.name])).toEqual([["web", written[0].name], ["scorm", written[1].name], ["course", written[2].name]]);
    expect(done.files.map(file => file.bytes)).toEqual(written.map(file => file.bytes.length));
    expect(done.files.map(file => file.use)).toEqual([
      "The web copy. Unzip it and open index.html to see the course in a browser, or put its files on any web server.",
      "The TrainLink file (SCORM 1.2). Add it to a learning system such as TrainLink as it is, without unzipping it.",
      "The course file. Keep it: it opens in Course Builder again at any time, with everything in the course. One DSD cannot show a course from this file as a page yet.",
    ]);
    expect(done.absent).toEqual([]);
    // Each package is a whole one, with the author's own photograph inside it.
    const web = names(written[0].bytes), scorm = names(written[1].bytes);
    expect(web).toContain("index.html");
    expect(web).toContain(`course-media/in-file/${PHOTO}`);
    expect(scorm).toEqual(expect.arrayContaining(["imsmanifest.xml", "index.html", `course-media/in-file/${PHOTO}`]));
    // The course file holds the course and the photograph, and nothing about who took it.
    const file = JSON.parse(Buffer.from(written[2].bytes).toString("utf8")) as { format: string; course: { title: string }; media: Record<string, { data: string }> };
    expect([file.format, file.course.title, Object.keys(file.media)]).toEqual(["course-builder", "Meeting a new colleague", [PHOTO]]);
    expect(Buffer.from(file.media[PHOTO].data, "base64").equals(Buffer.from(photoBytes))).toBe(true);
    // What is said along the way, for the live region: making first, writing last.
    expect(said.at(-1)).toEqual(["writing", "Writing the files into the folder…"]);
    expect(said.slice(0, -1).every(([stage]) => stage === "making")).toBe(true);
    expect(said.map(([, words]) => words)).toEqual(expect.arrayContaining(["Making the web copy.", "Making the TrainLink file."]));
  }, 60_000);

  it("names the application the course is for in what it says of the course file", async () => {
    const draft = must(withPhoto(), { type: "set", target: { at: "course" }, path: ["application"], value: "dhs" });
    const { store, id } = await kept(draft), { into } = folder();
    const done = await publishInto(ready(draft), { id, store, into, fetch: fromPublic });
    expect(done.ok && done.files[2].use).toBe("The course file. Keep it: it opens in Course Builder again at any time, with everything in the course. One DHS cannot show a course from this file as a page yet.");
  }, 60_000);

  it("makes nothing when a photograph the course names is not kept with it, and the window can say so in plain words", async () => {
    const draft = withPhoto(), { store, id } = await kept(draft, false), { into, written } = folder();
    const done = await publishInto(ready(draft), { id, store, into, fetch: fromPublic });
    expect(done.ok).toBe(false);
    if (done.ok) return;
    expect(done.stage).toBe("make");
    expect(String(done.error)).toContain(`/course-media/in-file/${PHOTO}`);
    expect(packageFailure(done.error, "web")).toMatch(/^The web copy could not be made, because some photographs, recordings or documents the course uses could not be found\./);
    expect(written).toEqual([]);
  }, 60_000);

  it("writes nothing when the packages cannot be made, and says it failed in the making", async () => {
    const draft = withPhoto(), { store, id } = await kept(draft), { into, written } = folder();
    const done = await publishInto(ready(draft), { id, store, into, fetch: async () => undefined });
    expect(done.ok).toBe(false);
    if (!done.ok) expect(done.stage).toBe("make");
    expect(written).toEqual([]);
  }, 60_000);

  it("says it failed in the writing when the folder refuses a file, and passes the reason on", async () => {
    const draft = withPhoto(), { store, id } = await kept(draft), { into, written } = folder("meeting-a-new-colleague-scorm12.zip");
    const done = await publishInto(ready(draft), { id, store, into, fetch: fromPublic });
    expect(done.ok).toBe(false);
    if (!done.ok) { expect(done.stage).toBe("write"); expect((done.error as Error).message).toBe("The disk is full."); }
    expect(written.map(file => file.name)).toEqual(["meeting-a-new-colleague-web.zip"]);
  }, 60_000);
});
