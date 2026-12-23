/**
 * Slide Builder, the desktop program: one window that shows the slide builder's own pages from the program's own
 * address, slide-builder://app (scheme.ts), with no Node in the page, and a short list of checked calls for everything
 * that touches the computer (bridge.ts). It makes no network request of any kind.
 *
 * It is a program of its own beside Course Builder: its own name, its own lock on a single start, its own data folder
 * and its own courses folder, Documents\Slide Builder unless the person chooses another. The window, the session, the
 * menu, the wait for the page as the window closes and the check the program makes of itself are Course Builder's own
 * code (main/shell.ts), so the two keep off the network, and close, in one way. What is Slide Builder's is named here.
 */
import { app } from "electron";
import { join } from "node:path";
import type { PageResult, Step } from "../../shared/self-check";
import { run, type Offered } from "../../main/shell";
import type { Places } from "../../main/self-check";
import { CALLS, CHANNEL, EVENTS, FOLDER_NAME, SCHEME, type SlideFileKind } from "../shared/bridge";
import { addAsked, addWithNoWindow } from "./add-course-file";
import { bridge } from "./bridge";
import { courseBuilderPlaces } from "./program";
import { mayShow, respond } from "./scheme";

/** The kinds of file a course takes, as the Open window offers them: the name endings lib/slides/file-types.ts takes for each. */
const OFFERED: Record<SlideFileKind, Offered[number]> = {
  picture: { name: "Pictures", extensions: ["jpg", "jpeg", "png", "webp", "avif"] },
  audio: { name: "Recordings", extensions: ["mp3", "m4a"] },
  captions: { name: "Captions files", extensions: ["vtt", "srt"] },
  document: { name: "Documents", extensions: ["pdf", "docx", "xlsx", "pptx"] },
};
const offeredFor = (kinds: readonly SlideFileKind[]): Offered => {
  const each = kinds.map(kind => OFFERED[kind]);
  return each.length > 1 ? [{ name: "Files a course can hold", extensions: each.flatMap(one => one.extensions) }, ...each] : each;
};
/** A slide course file from someone else, or from another computer. */
const COURSE_FILES: Offered = [{ name: "Slide course files", extensions: ["zip", "json"] }];
/** The Save window for a file of this name: what it is called, and the one kind it offers. */
function saveWindow(name: string): { title: string; offered: Offered } {
  if (name.endsWith(".vtt")) return { title: "Save the captions file", offered: [{ name: "Captions files", extensions: ["vtt"] }] };
  if (name.endsWith(".slides.json")) return { title: "Save the course as a file", offered: [{ name: "Slide course files", extensions: ["json"] }] };
  if (name.endsWith(".slide-course.zip")) return { title: "Save the course file", offered: [{ name: "Slide course files", extensions: ["zip"] }] };
  return { title: "Save the published file", offered: [{ name: "Zip files", extensions: ["zip"] }] };
}

run({
  name: FOLDER_NAME,
  scheme: SCHEME,
  calls: CALLS,
  channel: CHANNEL,
  events: EVENTS,
  bridge: deps => bridge({
    ...deps,
    app: join(__dirname, "app"),
    windows: { ...deps.windows, open: kinds => deps.windows.open(kinds.length === 1 && kinds[0] === "captions" ? "Choose a captions file" : "Choose a file to add", offeredFor(kinds)), courseFile: () => deps.windows.open("Open a course file", COURSE_FILES) },
    // Course Builder's files are never Slide Builder's to keep courses among. Where they are is looked up each time
    // it matters, since that program's folder can be moved while this one is open. A check of itself keeps to the
    // check's own folder and asks nothing about the person's own.
    apart: deps.checking ? undefined : () => courseBuilderPlaces({
      documents: app.getPath("documents"),
      appData: app.getPath("appData"),
      programs: process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, "Programs") : undefined,
    }),
  }),
  respond,
  mayShow,
  saveWindow,
  courseFiles: COURSE_FILES,
  // The check Slide Builder makes of itself is not written yet (its page is slides/renderer/self-check.ts): until it
  // is, the check says so and does not pass.
  selfCheck: { page: "self-check.html", run: "slideBuilderSelfCheck", onDisk: (_places: Places, _page: PageResult): Step[] => [] },
  // --add-course-file: a course is put in the person's list, and nothing is shown.
  quiet: argv => { const asked = addAsked(argv); return asked && ("problem" in asked ? asked : { work: open => addWithNoWindow(asked, open) }); },
});
