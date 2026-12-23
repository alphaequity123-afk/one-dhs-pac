/**
 * The self-check, page side. "Course Builder.exe" --self-check <folder> opens this page in a window that is never
 * shown (main/main.ts), with the same preload, the same bridge and the same rules as the builder's own page. It writes
 * a small course and publishes it with the builder's own functions: the store an author's courses are kept in
 * (renderer/host.ts over the bridge), the changes the screens make (lib/courses/builder/draft.ts), versions
 * (lib/courses/builder/store.ts) and publishing (lib/courses/builder/publish.ts, publishInto). Nothing here goes
 * around them. The main process then checks the files on the disk for itself and writes the report (main/self-check.ts).
 *
 * It presses no button and shows nothing: the screens themselves are checked by the end-to-end run.
 */
import { checks, stopping, type Media } from "@/lib/courses/builder/checks";
import { apply, newCourse, toFile, type Action, type Draft } from "@/lib/courses/builder/draft";
import { inFileAddress, nameFor } from "@/lib/courses/builder/in-file";
import { prepare } from "@/lib/courses/builder/prepare";
import { publishInto, readyToPublish } from "@/lib/courses/builder/publish";
import { addCourse, bytesPrint, draftOf, keepCourse, keepVersion, restoreVersion, type CourseRecord, type CourseStore, type KeptFile, type VersionRecord } from "@/lib/courses/builder/store";
import { GLOBAL, type PageBridge } from "../shared/bridge";
import { RUN, type PageResult, type Step } from "../shared/self-check";
import { desktopHost } from "./host";

/** The test picture that stands for an author's own photograph: a plain PNG, 160 by 100, sky over a field. */
const PICTURE = "iVBORw0KGgoAAAANSUhEUgAAAKAAAABkCAIAAACO1KzYAAAAuElEQVR42u3RQREAIAgAQYL5NpNv41DIOuQQduYS3MbJp8aFBYAFWIAFWIAFWIABC7AAC7AAC7AAAxZgARZgARZgARZgwAIswAIswAIswIAFWIAFWIAFWIABC7AAC7AAC7AACzBgARZgARZgARZgwAIswAIswAIswOOB911qHGDAAizAAizAAizAgAVYgAVYgAVYgAELsAALsAALsAALMGABFmABFmABFmDAAizAAizAAizAgAVYn1bVOGNO3Q6CRQAAAABJRU5ErkJggg==";
const TITLE = "Self-check course";
const FIRST = "A lesson as it was first written";
const CHANGED = "A lesson changed after the version was kept";

/** The steps, in order. Every one is in the report, passed or not. */
const STEPS = [
  "The courses folder opens, and holds no course",
  "A course is created and kept",
  "A lesson is added with a text block",
  "A photograph is added as the author's own file",
  "A knowledge check is added",
  "The course passes every check that stops publishing",
  "A version is kept",
  "The course is changed",
  "The version is restored",
  "The course is published",
  "The course is closed, opened again from the disk, and is the same",
] as const;

class Failed extends Error {}
function sure(value: unknown, words: string): asserts value { if (!value) throw new Failed(words); }
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Runs the page's part of the self-check. A step that does not pass stops the ones after it, which are reported as not run. */
export async function selfCheck(bridge: PageBridge): Promise<PageResult> {
  const steps: Step[] = [];
  const result: PageResult = { steps };
  let stopped = false, at = 0;
  const step = async (work: () => Promise<string>) => {
    const name = STEPS[at++];
    if (stopped) { steps.push({ step: name, result: "fail", reason: "Not run, because an earlier step did not pass." }); return; }
    try { steps.push({ step: name, result: "pass", reason: await work() }); } catch (error) {
      stopped = true;
      steps.push({ step: name, result: "fail", reason: error instanceof Failed ? error.message : `It stopped with: ${error instanceof Error ? error.message : String(error)}` });
    }
  };

  const host = desktopHost(bridge);
  let store!: CourseStore, draft!: Draft, record!: CourseRecord, version!: VersionRecord, lesson = "", own!: KeptFile;
  const id = () => record.id;
  /** One change, made as the screens make it: refused changes stop the step. */
  const change = (action: Action) => { const made = apply(draft, action); sure(!made.refused, `A change was refused: ${made.refused}`); draft = made.draft; };
  const blockAt = (index: number) => draft.course.lessons.find(item => item.id === lesson)!.blocks[index];
  const inBlock = (index: number, path: (string | number)[], value: unknown) => change({ type: "set", target: { at: "block", lesson, block: blockAt(index).key }, path, value });
  /** Keeps the course as the builder keeps it a moment after each change. */
  const keep = async () => { record = (await keepCourse(store, id(), draft, Date.now(), record.fingerprint)).record; };

  await step(async () => {
    const opened = await host.open();
    store = opened.store;
    const [list, where] = [await store.list(), await host.coursesFolder()];
    sure(list.length === 0, `The folder already holds ${list.length === 1 ? "a course" : `${list.length} courses`}. The self-check needs a folder of its own.`);
    return `Opened ${where.path}. It holds no course.`;
  });

  await step(async () => {
    draft = newCourse(TITLE);
    change({ type: "set", target: { at: "course" }, path: ["summary"], value: "A short course the application writes to check itself." });
    change({ type: "set", target: { at: "course" }, path: ["description", 0], value: "It is written, changed, restored and published by the self-check, in a folder of its own." });
    change({ type: "set", target: { at: "course" }, path: ["outcomes", 0], value: "See that Course Builder keeps and publishes a course on this computer." });
    record = await addCourse(store, draft);
    result.course = { id: record.id, title: record.title };
    const kept = await store.get(record.id);
    sure(kept && kept.fingerprint === record.fingerprint, "The course was not found in the folder after it was kept.");
    return `“${record.title}” is kept as ${record.id}.`;
  });

  await step(async () => {
    // A new course starts with one lesson. It is written, and a second lesson is added, as an author adds one.
    const first = draft.course.lessons[0];
    change({ type: "set", target: { at: "lesson", lesson: first.id }, path: ["title"], value: "Before you begin" });
    change({ type: "set", target: { at: "block", lesson: first.id, block: first.blocks[0].key }, path: ["paragraphs", 0], value: "This course was written by Course Builder to check itself. Nobody needs to take it." });
    const before = new Set(draft.course.lessons.map(item => item.id));
    change({ type: "addLesson", title: FIRST });
    const added = draft.course.lessons.find(item => !before.has(item.id));
    sure(added && added.blocks.length === 1 && added.blocks[0].block.kind === "text", "The new lesson did not start with one text block.");
    lesson = added.id;
    inBlock(0, ["paragraphs", 0], "A text block holds the words of a lesson. These words are kept in the course's own file in the courses folder.");
    await keep();
    const words = blockAt(0).block;
    return `Lesson ${draft.course.lessons.length}, “${FIRST}”, has a text block of ${words.kind === "text" ? words.paragraphs[0].length : 0} characters.`;
  });

  await step(async () => {
    // The picture is readied, named by its bytes and kept beside the course, as "Add your own photograph" does it.
    const chosen = new File([Uint8Array.from(atob(PICTURE), letter => letter.charCodeAt(0))], "Self-check picture.png", { type: "image/png" });
    const ready = await prepare(chosen, "picture");
    sure(!("problem" in ready), "problem" in ready ? ready.problem : "");
    const print = await bytesPrint(ready.data);
    const name = nameFor(chosen.name, ready.type, print);
    own = { course: id(), file: name, type: ready.type, name: chosen.name, data: new Blob([ready.data as Uint8Array<ArrayBuffer>], { type: ready.type }), print };
    await store.putFile(own);
    change({ type: "addBlock", lesson, index: 1, kind: "image" });
    inBlock(1, ["photo"], { src: inFileAddress(name), alt: "A plain picture of blue sky over a green field.", width: ready.width!, height: ready.height! });
    await keep();
    const listed = await store.listFiles(id());
    sure(listed.length === 1 && listed[0].file === name && listed[0].print === print, "The photograph was not found beside the course after it was kept.");
    sure(await bytesPrint(new Uint8Array(await listed[0].data.arrayBuffer())) === print, "The photograph read back from the folder is not the one that was kept.");
    return `${name} is kept beside the course: ${ready.width} by ${ready.height} pixels, ${ready.data.length} bytes.`;
  });

  await step(async () => {
    change({ type: "addBlock", lesson, index: 2, kind: "check" });
    inBlock(2, ["question"], "Where does Course Builder keep a course?");
    inBlock(2, ["options", 0, "text"], "In a folder of ordinary files on this computer.");
    inBlock(2, ["options", 1, "text"], "On a server somewhere else.");
    inBlock(2, ["right"], "Yes. A course is a folder of files on the computer it was written on.");
    inBlock(2, ["wrong"], "Not quite. Nothing leaves this computer: a course is a folder of files on it.");
    await keep();
    const block = blockAt(2).block;
    sure(block.kind === "check" && block.options.filter(option => option.correct).length === 1, "The knowledge check does not have one answer marked as the one that fits.");
    return `The lesson has ${draft.course.lessons.find(item => item.id === lesson)!.blocks.length} blocks: text, a photograph and a knowledge check with ${block.options.length} answers.`;
  });

  await step(async () => {
    const media = await (await fetch("/media.json")).json() as Media;
    const found = stopping(checks(draft, media, {}, { files: { [own.file]: { type: own.type, name: own.name } } }));
    sure(found.length === 0, `The checks would stop publishing: ${found.map(item => `${item.where}: ${item.message}`).join(" | ")}`);
    return "Nothing in the course stops publishing.";
  });

  await step(async () => {
    version = await keepVersion(store, record, { name: "As first written" });
    const kept = await store.listVersions(id());
    sure(kept.some(item => item.time === version.time && item.name === "As first written"), "The version was not found in the folder after it was kept.");
    return `The version “${version.name}” is kept, with ${version.lessons} lessons and ${version.blocks} blocks.`;
  });

  await step(async () => {
    change({ type: "set", target: { at: "lesson", lesson }, path: ["title"], value: CHANGED });
    await keep();
    const kept = await store.get(id());
    sure(kept && JSON.stringify(kept.file).includes(CHANGED), "The change was not found in the course's file.");
    return `The lesson's title was changed to “${CHANGED}”, and the change is in the course's file.`;
  });

  await step(async () => {
    const restored = await restoreVersion(store, id(), version.time);
    record = restored.record;
    const text = JSON.stringify(record.file);
    sure(same(record.file, version.file) && text.includes(FIRST) && !text.includes(CHANGED), "The course is not as it was when the version was kept.");
    const opened = draftOf(record);
    sure(opened, "The restored course could not be opened.");
    draft = opened;
    const kept = await store.listVersions(id());
    sure(kept.some(item => item.time === restored.before.time && item.reason === "restore"), "The course as it was before the restore was not kept as a version.");
    return `The course is as it was first written, and the course as it was before the restore is kept as a version (${kept.length} versions in all).`;
  });

  await step(async () => {
    const ready = readyToPublish(draft);
    sure(ready.ok, ready.ok ? "" : ready.problem);
    const into = await host.publishFolder({ id: id(), title: draft.course.title }, false);
    sure(into, "No folder was given to publish into.");
    const done = await publishInto(ready, { id: id(), store, into, fetch: host.fetch });
    sure(done.ok, done.ok ? "" : `${done.stage === "make" ? "The packages could not be made" : "The files could not all be written"}: ${done.error instanceof Error ? done.error.message : String(done.error)}`);
    sure(done.absent.length === 0, `The course file names files it does not hold: ${done.absent.join(", ")}.`);
    result.published = { folder: into.path, files: done.files.map(file => ({ kind: file.kind, name: file.name, bytes: file.bytes })) };
    return `Three files were written into ${into.path}: ${done.files.map(file => `${file.name} (${file.bytes} bytes)`).join(", ")}.`;
  });

  await step(async () => {
    const before = JSON.stringify(toFile(draft)), print = record.fingerprint;
    // Everything this page holds of the course is let go, and the folder is opened afresh.
    const again = (await desktopHost(bridge).open()).store;
    const kept = await again.get(id());
    sure(kept, "The course was not found when the folder was opened again.");
    const opened = draftOf(kept);
    sure(opened, "The course could not be opened again.");
    sure(JSON.stringify(toFile(opened)) === before && kept.fingerprint === print, "The course opened again is not the course that was kept.");
    const files = await again.listFiles(id());
    sure(files.length === 1 && await bytesPrint(new Uint8Array(await files[0].data.arrayBuffer())) === own.print, "The photograph opened again is not the one that was kept.");
    const versions = await again.listVersions(id());
    sure(versions.some(item => item.name === "As first written"), "The kept version was not found when the folder was opened again.");
    return `Opened again from the disk: the same course (${kept.lessons} lessons, ${kept.blocks} blocks), the same photograph and ${versions.length} versions.`;
  });

  return result;
}

const bridge = (window as unknown as Record<string, PageBridge | undefined>)[GLOBAL];
// The main process asks for the run, and waits for what it gives back (main/main.ts).
(window as unknown as Record<string, () => Promise<PageResult>>)[RUN] = async () =>
  bridge ? selfCheck(bridge) : { steps: [{ step: STEPS[0], result: "fail", reason: "The page was not given the application's bridge." }] };
