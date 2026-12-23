/**
 * The plain page: the slide builder on the in-memory host (lib/slides/memory-host.ts), with the example slide course,
 * in a page with no website around it and no style sheet but the builder's own. It is not part of any application:
 * scripts/slides/check-plain.mjs builds it (./build.mjs), opens it in a browser and checks what it sees.
 *
 * The address chooses what the host does, so a check can see each case:
 *   ?courses=none      no course is kept yet
 *   ?put=failed        nothing is kept: every save fails
 *   ?put=refused       every save is refused, with a reason
 *   ?adding=window     a file is added through the host's own window (here: a small text file stands in; where a
 *                      picture is wanted the window is closed the first time, and gives a picture after that)
 *   ?adding=none       no file can be added
 *   ?leaving=asked     the page's own question is asked before changes that could not be kept are left for the list
 *   ?deleting=asked    a deleted course is gone for good, once the page's own question is answered
 *   ?list=failed       the list of courses cannot be read the first time it is asked for
 *   ?opening=window    a course file is opened through the host's own window: closed the first time, then a file that is
 *                      refused, one with something to know about it, and one that opens
 *   ?publish=folder    publishing also writes the files into a folder: all of them the first time, not all the next,
 *                      and the third time the course is not published, for a reason
 * Every sentence these give back holds markup, as a sentence that quotes a stranger's course can: it is shown as text.
 */
import { createRoot } from "react-dom/client";
import { SlideBuilderApp } from "@/components/slide-builder/app";
import "@/components/slide-builder/slide-builder.css";
import { WORDS } from "@/lib/slides/builder-words";
import type { FileOpened, Kept, Opened } from "@/lib/slides/host";
import { memoryHost, type MemoryOptions } from "@/lib/slides/memory-host";
import example from "@/tests/fixtures/slides/example.slides.json";

const asked = new URLSearchParams(window.location.search);
const options: MemoryOptions = { courses: asked.get("courses") === "none" ? [] : [JSON.stringify(example)] };

const put = asked.get("put");
if (put === "failed") options.put = (): Kept => ({ kept: false, why: "failed" });
if (put === "refused") options.put = (): Kept => ({ kept: false, why: "refused", problem: WORDS.editor.refusedSave("This page keeps nothing.") });

const adding = asked.get("adding");
if (adding === "none") options.adding = null;
/** A picture for the host's window to give: a field under a sky, drawn here. */
async function drawnPicture(): Promise<File> {
  const canvas = document.createElement("canvas"), pen = canvas.getContext("2d")!;
  [canvas.width, canvas.height] = [1600, 900];
  for (const [color, from] of [["#a9c9e2", 0], ["#5e8c3a", 560], ["#38671a", 740]] as const) { pen.fillStyle = color; pen.fillRect(0, from, 1600, 900 - from); }
  return new File([(await new Promise<Blob | null>(done => canvas.toBlob(done, "image/png")))!], "chosen.png", { type: "image/png" });
}
if (adding === "window") {
  options.adding = "window";
  let asked = 0;
  options.choose = async wanted => {
    if (!wanted?.includes("picture")) return new File(["WEBVTT\n\n00:00.000 --> 00:02.000\nA line of captions.\n"], "chosen.vtt", { type: "text/vtt" });
    return asked++ ? drawnPicture() : null;
  };
}
if (asked.get("deleting") === "asked") options.deleting = { ask: title => window.confirm(`Delete "${title}" for good?`) };

const host = memoryHost(options);

if (asked.get("leaving") === "asked") host.mayLeave = async () => window.confirm("Leave without the changes?");

if (asked.get("list") === "failed") {
  const list = host.courses.list;
  let tried = false;
  host.courses.list = async () => { if (tried) return list(); tried = true; return { ok: false, problem: "The folder <b>Courses</b> & its files could not be read." }; };
}

if (asked.get("opening") === "window") {
  const add = async (notes?: string[]): Promise<FileOpened> => {
    const kept = await host.courses.list();
    const made = kept.ok ? await host.courses.start({ start: "copy", id: kept.courses[0].id }) : null;
    return made?.ok ? { ok: true, course: made.course, ...(notes ? { notes } : {}) } : { ok: false, problems: [] };
  };
  const answers: (() => Promise<FileOpened>)[] = [
    async () => ({ ok: false, canceled: true }),
    async () => ({ ok: false, problems: ["This course file cannot be opened. It names the file <img src=x onerror=alert(1)> & holds no such file."] }),
    () => add(["The picture <b>harbor.png</b> did not come with this file."]),
  ];
  host.courses.openFile = () => (answers.shift() ?? add)();
}

if (asked.get("publish") === "folder") {
  const open = host.open;
  let times = 0;
  host.open = async (id): Promise<Opened> => {
    const opened = await open(id);
    if (!opened.ok) return opened;
    const publish = opened.store.publishing.publish;
    opened.store.publishing.publish = async () => {
      if (++times > 2) return { ok: false, why: "failed", problems: ["Slide 3 names the picture <b>harbor.png</b>, which is not there."] };
      const done = await publish();
      if (!done.ok) return done;
      if (times > 1) return { ok: false, why: "not-written", problems: ["The disk is full. <b>Free some room</b> & publish again."], version: done.version, versions: done.versions };
      return {
        ...done, notes: ["No course file was made: a file named <i>film.mp4</i> cannot go in one."],
        folder: {
          where: "C:\\Users\\Someone\\Documents\\Slide Builder\\Published\\An example slide course",
          files: [{ name: `${done.version.slug}-web.zip`, use: "The web copy <b>opens</b> in a browser." }],
          open: async () => ({ ok: false, problem: "The folder <b>is gone</b>." }),
        },
      };
    };
    return opened;
  };
}
// For the check: the host itself, to read what was kept and what was saved.
Object.assign(window, { plainHost: host });
createRoot(document.getElementById("root") as HTMLElement).render(<SlideBuilderApp host={host} />);
