/**
 * The plain page: the slide builder on the in-memory host (lib/slides/memory-host.ts), with the example slide course,
 * in a page with no website around it and no style sheet but the builder's own. It is not part of any application:
 * scripts/slides/check-plain.mjs builds it (./build.mjs), opens it in a browser and checks what it sees.
 *
 * The address chooses what the host does, so a check can see each case:
 *   ?courses=none      no course is kept yet
 *   ?put=failed        nothing is kept: every save fails
 *   ?put=refused       every save is refused, with a reason
 *   ?adding=window     a file is added through the host's own window (here: a small text file stands in)
 *   ?adding=none       no file can be added
 *   ?deleting=asked    a deleted course is gone for good, once the page's own question is answered
 */
import { createRoot } from "react-dom/client";
import { SlideBuilderApp } from "@/components/slide-builder/app";
import "@/components/slide-builder/slide-builder.css";
import { WORDS } from "@/lib/slides/builder-words";
import type { Kept } from "@/lib/slides/host";
import { memoryHost, type MemoryOptions } from "@/lib/slides/memory-host";
import example from "@/tests/fixtures/slides/example.slides.json";

const asked = new URLSearchParams(window.location.search);
const options: MemoryOptions = { courses: asked.get("courses") === "none" ? [] : [JSON.stringify(example)] };

const put = asked.get("put");
if (put === "failed") options.put = (): Kept => ({ kept: false, why: "failed" });
if (put === "refused") options.put = (): Kept => ({ kept: false, why: "refused", problem: WORDS.editor.refusedSave("This page keeps nothing.") });

const adding = asked.get("adding");
if (adding === "none") options.adding = null;
if (adding === "window") {
  options.adding = "window";
  options.choose = async () => new File(["WEBVTT\n\n00:00.000 --> 00:02.000\nA line of captions.\n"], "chosen.vtt", { type: "text/vtt" });
}
if (asked.get("deleting") === "asked") options.deleting = { ask: title => window.confirm(`Delete "${title}" for good?`) };

const host = memoryHost(options);
// For the check: the host itself, to read what was kept and what was saved.
Object.assign(window, { plainHost: host });
createRoot(document.getElementById("root") as HTMLElement).render(<SlideBuilderApp host={host} />);
