/**
 * The self-check, page side. "Slide Builder.exe" --self-check <folder> opens this page in a window that is never shown
 * (main/shell.ts), with the same preload, the same bridge and the same rules as the program's own page. It writes a
 * small slide course and publishes it as the screens do: through the program's host (slide-host.ts over the bridge),
 * with the changes the editor makes (lib/slides/draft.ts), kept by the editor's own saver
 * (components/slide-builder/saver.ts) and looked at by the same check before publishing (lib/slides/checks.ts).
 * Nothing here goes around them. The main process then looks at the files on the disk for itself, and writes the
 * report.
 *
 * It presses no button and shows nothing: the screens themselves are checked by the end-to-end run. Kept versions have
 * no screen, so those steps use the bridge's own calls for them.
 */
import { createSaver, type Saver, type SaveView } from "@/components/slide-builder/saver";
import { runChecks } from "@/lib/slides/checks";
import { allSlides, apply, fileText, findSlide, openCourse, type Change } from "@/lib/slides/draft";
import type { PublishedVersion, SlideStore } from "@/lib/slides/host";
import type { SlideCourse, SlideObject } from "@/lib/slides/schema";
import type { PageResult, Step } from "../../shared/self-check";
import { GLOBAL, slideFileOf, type SlideKeptVersion } from "../shared/bridge";
import { slideDesktopHost, type DesktopBridge, type LaterCalls } from "./slide-host";

/** The name this has on the page, for the main process to call (main/main.ts). */
export const RUN = "slideBuilderSelfCheck";

/** The test picture that stands for an author's own: a plain PNG, 160 by 100, sky over a field. Course Builder's check uses the same one. */
const PICTURE = "iVBORw0KGgoAAAANSUhEUgAAAKAAAABkCAIAAACO1KzYAAAAuElEQVR42u3RQREAIAgAQYL5NpNv41DIOuQQduYS3MbJp8aFBYAFWIAFWIAFWIABC7AAC7AAC7AAAxZgARZgARZgARZgwAIswAIswAIswIAFWIAFWIAFWIABC7AAC7AAC7AACzBgARZgARZgARZgwAIswAIswAIswOOB911qHGDAAizAAizAAizAgAVYgAVYgAVYgAELsAALsAALsAALMGABFmABFmABFmDAAizAAizAAizAgAVYn1bVOGNO3Q6CRQAAAABJRU5ErkJggg==";
const TITLE = "Self-check slide course";
const FIRST = "A slide as it was first written";
const CHANGED = "A slide changed after the version was kept";
const NAME = "As first written";

/** The steps, in order. Every one is in the report, passed or not. */
export const STEPS = [
  "The courses folder opens, and holds no course",
  "A course is created and kept",
  "A slide is added with words",
  "A picture is added as the author's own file",
  "A practice question is added",
  "The course passes every check that stops publishing",
  "A version is kept",
  "The course is changed",
  "The version is restored",
  "The course is published",
  "The course is closed, opened again from the disk, and is the same",
] as const;

class Failed extends Error {}
/** A part of the program that is not written yet. Its step does not pass, and the steps after it are run all the same. */
class NotThereYet extends Error {}
function sure(value: unknown, words: string): asserts value { if (!value) throw new Failed(words); }
const several = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
const sha256 = async (bytes: ArrayBuffer) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map(byte => byte.toString(16).padStart(2, "0")).join("");

/** Runs the page's part of the self-check. A step that does not pass stops the ones after it, which are reported as not run. */
export async function selfCheck(bridge: DesktopBridge): Promise<PageResult> {
  const steps: Step[] = [];
  const result: PageResult = { steps };
  let stopped = false, at = 0;
  const step = async (work: () => Promise<string>) => {
    const name = STEPS[at++];
    if (stopped) { steps.push({ step: name, result: "fail", reason: "Not run, because an earlier step did not pass." }); return; }
    try { steps.push({ step: name, result: "pass", reason: await work() }); } catch (error) {
      if (!(error instanceof NotThereYet)) stopped = true;
      steps.push({ step: name, result: "fail", reason: error instanceof Failed ? error.message : error instanceof NotThereYet ? `Not there yet: ${error.message}` : `It stopped with: ${error instanceof Error ? error.message : String(error)}` });
    }
  };

  // What the main process answers to a publishing holds more than the screens show: each file's kind and size. It is
  // heard here on its way to the host, which is asked to publish as the Publish screen asks it.
  let answered: Awaited<ReturnType<LaterCalls["slidePublishNow"]>> | undefined;
  const publishNow = "slidePublishNow" in bridge ? bridge.slidePublishNow : undefined;
  // The check shows no window, so a file of the author's own is handed over as a page's own field would hand it.
  const hostOf = () => slideDesktopHost(publishNow ? { ...bridge, slidePublishNow: async (id, since) => answered = await publishNow(id, since) } : bridge, { adding: "field" });
  const host = hostOf();
  let store!: SlideStore, saver!: Saver, course!: SlideCourse, view: SaveView | undefined, version!: SlideKeptVersion, published: PublishedVersion | undefined, slide = "", picture = "", bytes = new Uint8Array<ArrayBuffer>(new ArrayBuffer(0));

  // One change, made as the editor makes it. A change that is refused stops the step.
  const used = new Set<string>();
  let nextNumber = 0;
  const change = (next: Change): string => {
    const made = apply(course, next, { used, nextNumber });
    if (!made.ok) throw new Failed(`A change was refused: ${made.problem}`);
    course = made.course;
    nextNumber = Math.max(nextNumber, course.nextNumber);
    saver.changed(course);
    return made.created ?? "";
  };
  /** Keeps the changes as the editor does before a preview, and looks for `words` in the course's own file. */
  const keep = async (words: string) => {
    const kept = await saver.saveFirst();
    if (!("kept" in kept)) throw new Failed(`The course was not kept. ${view?.said ?? kept.problem}`);
    const file = await bridge.slideOpen(course.id);
    sure(file && file.file === fileText(course) && file.file.includes(words), "What was written is not in the course's own file.");
  };
  const objectOf = <Kind extends SlideObject["kind"]>(slideId: string, kind: Kind) => {
    const found = findSlide(course, slideId)?.slide.objects.find((object): object is Extract<SlideObject, { kind: Kind }> => object.kind === kind);
    sure(found, `The slide has no ${kind}.`);
    return found;
  };
  /** The picture as the screens are given it: from the program's own address for the course's files. */
  const readPicture = async (from: SlideStore) => {
    const answer = await fetch(from.media.address(picture));
    const back = await answer.arrayBuffer();
    sure(answer.ok && back.byteLength === bytes.length && `${await sha256(back)}.png` === slideFileOf(picture), "The picture read back from the folder is not the one that was kept.");
  };

  await step(async () => {
    const trouble = await bridge.trouble();
    sure(!trouble, `The courses folder could not be opened. ${trouble?.words ?? ""}`);
    const list = await host.courses.list();
    if (!list.ok) throw new Failed(`The courses folder could not be read. ${list.problem}`);
    const held = list.courses.length + list.deleted.length;
    sure(held === 0, `The folder already holds ${held === 1 ? "a course" : `${held} courses`}. The self-check needs a folder of its own.`);
    return `Opened ${(await bridge.where()).path}. It holds no course.`;
  });

  await step(async () => {
    const started = await host.courses.start({ start: "new", title: TITLE });
    if (!started.ok) throw new Failed(`The course was not created. ${started.problems.join(" ")}`);
    result.course = { id: started.course.id, title: started.course.title };
    const opened = await host.open(started.course.id);
    if (!opened.ok) throw new Failed(`The new course could not be opened. ${opened.problems.join(" ")}`);
    const read = openCourse(opened.store.file);
    if (!read.ok) throw new Failed(`The new course could not be read. ${read.problems.join(" ")}`);
    store = opened.store;
    course = read.course;
    saver = createSaver({ store, course: () => course, show: next => { view = next; }, announce: () => undefined });
    saver.start(course);
    const summary = "A short course the application writes to check itself, in a folder of its own.";
    change({ do: "course-details", summary });
    const first = allSlides(course)[0];
    change({ do: "set-paragraph", slide: first.id, object: objectOf(first.id, "text").id, index: 0, text: "Written by Slide Builder to check itself. Nobody needs to take it." });
    await keep(summary);
    const list = await host.courses.list();
    sure(list.ok && list.courses.length === 1 && list.courses[0].id === course.id && list.courses[0].title === TITLE, "The course is not in the list of courses.");
    return `“${course.title}” is kept as ${course.id}, and is in the list of courses.`;
  });

  await step(async () => {
    slide = change({ do: "add-slide", design: "text-and-picture", after: allSlides(course)[0].id });
    change({ do: "rename-slide", slide, title: FIRST });
    const words = "The words of a slide are kept in the course's own file, in the courses folder.";
    change({ do: "set-paragraph", slide, object: objectOf(slide, "text").id, index: 0, text: words });
    await keep(words);
    return `Slide ${allSlides(course).length}, “${FIRST}”, holds ${words.length} characters of words.`;
  });

  await step(async () => {
    // Added as "Course media" adds one: checked by its contents, named by them, kept beside the course, described, and then put on the slide.
    bytes = Uint8Array.from(atob(PICTURE), letter => letter.charCodeAt(0));
    const added = await store.media.add(new File([bytes], "Self-check picture.png", { type: "image/png" }), ["picture"]);
    if (!added.ok) throw new Failed(added.why === "refused" ? `The picture was refused. ${added.problems.join(" ")}` : "The picture was not added.");
    picture = added.item.src ?? "";
    const media = change({ do: "add-media", item: added.item });
    change({ do: "edit-media", media, alt: "A plain picture of blue sky over a green field." });
    change({ do: "add-object", slide, kind: "picture", media });
    await keep(picture);
    const files = await bridge.slideFiles(course.id);
    sure(files.length === 1 && files[0].src === picture && files[0].bytes === bytes.length, "The picture was not found beside the course after it was kept.");
    await readPicture(store);
    return `${slideFileOf(picture)} is kept beside the course and is on the slide: ${added.item.width} by ${added.item.height} pixels, ${bytes.length} bytes.`;
  });

  await step(async () => {
    const practice = change({ do: "add-slide", design: "practice", after: slide });
    change({ do: "rename-slide", slide: practice, title: "Try it" });
    const object = objectOf(practice, "question").id, asked = "Where does Slide Builder keep a course?";
    const edit = (next: Extract<Change, { do: "question" }>["edit"]) => { change({ do: "question", slide: practice, object, edit: next }); };
    const choices = () => { const { question } = objectOf(practice, "question"); return question.type === "sort" ? [] : question.choices; };
    edit({ op: "prompt", text: asked });
    const [fits, other, ...more] = choices();
    sure(fits && other, "The new question has no answers to choose from.");
    for (const choice of more) edit({ op: "remove-choice", choice: choice.id });
    edit({ op: "choice", choice: fits.id, text: "In a folder of ordinary files on this computer.", feedback: "Yes. A course is a folder of files on the computer it was written on.", fits: true });
    edit({ op: "choice", choice: other.id, text: "On a server somewhere else.", feedback: "Not quite. A course is a folder of files on this computer." });
    await keep(asked);
    sure(choices().filter(choice => choice.fits).length === 1, "The question does not have one answer marked as the one that fits.");
    return `Slide ${allSlides(course).length} asks a question with ${several(choices().length, "answer")}.`;
  });

  await step(async () => {
    const stops = runChecks(course).filter(item => item.stops);
    sure(stops.length === 0, `The check would stop publishing: ${stops.map(item => `${item.where}: ${item.words}`).join(" | ")}`);
    return "Nothing in the course stops publishing.";
  });

  await step(async () => {
    const kept = await bridge.slideKeepVersion(course.id, { name: NAME });
    sure(kept, "The version was not kept: the course was not found.");
    version = kept;
    sure((await bridge.slideListVersions(course.id)).some(item => item.time === version.time && item.name === NAME), "The version was not found in the folder after it was kept.");
    return `The version “${NAME}” is kept, with ${several(version.slides, "slide")}.`;
  });

  await step(async () => {
    change({ do: "rename-slide", slide, title: CHANGED });
    await keep(CHANGED);
    return `The slide's title was changed to “${CHANGED}”, and the change is in the course's file.`;
  });

  await step(async () => {
    const before = await bridge.slideKeepVersion(course.id, { reason: "restore" }), text = await bridge.slideGetVersion(course.id, version.time);
    sure(before, "The course as it was before the restore was not kept as a version.");
    const read = openCourse(text);
    if (!read.ok) throw new Failed(`The kept version could not be read. ${read.problems.join(" ")}`);
    change({ do: "replace-course", course: read.course });
    await keep(FIRST);
    sure(fileText(course) === text && !text.includes(CHANGED), "The course is not as it was when the version was kept.");
    const versions = await bridge.slideListVersions(course.id);
    sure(versions.some(item => item.time === before.time && item.reason === "restore"), "The course as it was before the restore was not kept as a version.");
    return `The course is as it was first written, and the course as it was before the restore is kept as a version (${several(versions.length, "version")} in all).`;
  });

  await step(async () => {
    if (!publishNow) throw new NotThereYet("this copy of Slide Builder cannot publish a course.");
    const done = await store.publishing.publish();
    if (!done.ok) throw new Failed(`The course was not published. ${done.problems.join(" ")}`);
    sure(done.version.number === 1 && done.versions.length === 1, `The first published version is number ${done.version.number}, of ${done.versions.length}.`);
    sure(!done.notes, `The course was published with something to note: ${done.notes?.join(" ")}`);
    sure(done.folder, "The page was not told where the files were written.");
    const files = answered?.published ? answered.files : [];
    for (const [kind, called] of [["web", "web copy"], ["scorm", "TrainLink file"], ["course", "course file"]]) sure(files.some(file => file.kind === kind && done.folder?.files.some(shown => shown.name === file.name)), `The page was not told of the ${called}.`);
    published = done.version;
    result.published = { folder: done.folder.where, files: files.map(({ kind, name, bytes: size }) => ({ kind: kind as "web" | "scorm" | "course", name, bytes: size })) };
    return `Version 1 is kept, and its files were written into ${done.folder.where}: ${files.map(file => `${file.name} (${file.bytes} bytes)`).join(", ")}.`;
  });

  await step(async () => {
    const before = fileText(course), again = hostOf();
    // Everything this page holds of the course is let go, and the course is opened afresh.
    const list = await again.courses.list(), opened = await again.open(course.id);
    sure(list.ok && list.courses.length === 1 && list.courses[0].shownVersion === (published?.number ?? null), "The list of courses does not show the course as it was left.");
    if (!opened.ok) throw new Failed(`The course could not be opened again. ${opened.problems.join(" ")}`);
    const read = openCourse(opened.store.file);
    sure(read.ok && opened.store.file === before && fileText(read.course) === before, "The course opened again is not the course that was kept.");
    sure(await opened.store.aside.get() === null, "A copy of changes that are not kept was left aside.");
    await readPicture(opened.store);
    const kept = await bridge.slideListVersions(course.id), out = await opened.store.publishing.versions();
    sure(kept.some(item => item.name === NAME), "The kept version was not found when the course was opened again.");
    sure(out.versions.length === (published ? 1 : 0), "The published version was not found when the course was opened again.");
    return `Opened again from the disk: the same course (${several(allSlides(read.course).length, "slide")}), the same picture, ${several(kept.length, "kept version")} and ${several(out.versions.length, "published version")}.`;
  });

  saver?.stop();
  return result;
}

// The main process asks for the run, and waits for what it gives back (main/shell.ts).
if (typeof window !== "undefined") {
  const page = window as unknown as Record<string, unknown>, bridge = page[GLOBAL] as DesktopBridge | undefined;
  page[RUN] = async (): Promise<PageResult> => bridge ? selfCheck(bridge) : { steps: [{ step: STEPS[0], result: "fail", reason: "The page was not given the application's bridge." }] };
}
