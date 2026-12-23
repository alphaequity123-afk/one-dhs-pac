import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SlideBuilderApp } from "@/components/slide-builder/app";
import type { EditorApi } from "@/components/slide-builder/context";
import { CourseList } from "@/components/slide-builder/course-list";
import { SlideEditor } from "@/components/slide-builder/editor";
import { NarrationTab } from "@/components/slide-builder/narration";
import { SlidePreview } from "@/components/slide-builder/preview";
import { SidePanel } from "@/components/slide-builder/side";
import { FOLDED_FROM } from "@/components/slide-builder/course-map";
import { WORDS } from "@/lib/slides/builder-words";
import { allSlides, apply, fileText, toFile } from "@/lib/slides/draft";
import type { ListedCourse, SlideHost, SlideStore } from "@/lib/slides/host";
import { memoryHost, type MemoryOptions } from "@/lib/slides/memory-host";
import { webHost } from "@/lib/slides/web-host";
import { exampleCourse } from "./slides-player-scripts";

/**
 * The slide builder's screens, drawn on the server on two hosts (lib/slides/host.ts). On the website's host they
 * come out as they always did: links to the builder's pages and frames from its addresses. On a host with no website
 * the same screens name no address of the website at all: a way to another screen is a button, and the frames are
 * the host's own pages.
 */

const course = exampleCourse();
const text = fileText(course);
const first = allSlides(course)[0];
const listed: ListedCourse[] = [{ id: course.id, title: course.title, updatedAt: "2026-01-05T10:00:00.000Z", shownVersion: 2 }];
const SITE = /\/manage\/|\/learn\/|\/api\//;

/** The website's host. Drawing a screen sends nothing: a request here fails the test. */
const web = (uploads = true) => webHost({ push: () => undefined, uploads, send: (async () => { throw new Error("a screen sent a request while it was drawn"); }) as typeof fetch });
async function inMemory(options: MemoryOptions = {}): Promise<{ host: SlideHost; store: SlideStore }> {
  const host = memoryHost({ courses: [toFile(course)], ...options });
  const opened = await host.open(course.id);
  if (!opened.ok) throw new Error(opened.problems.join(" "));
  return { host, store: opened.store };
}
/** A program on the person's own computer: it has a name of its own, and opens a course file through the system's own window. */
const program = (host: SlideHost): SlideHost => ({ ...host, words: { ...host.words, product: "Slide Builder" }, courses: { ...host.courses, openFile: async () => ({ ok: false, canceled: true }) } });
const tag = (html: string, pattern: RegExp) => pattern.exec(html)?.[0] ?? "";
const words = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#x27;/g, "'").replace(/\s+/g, " ").trim();

describe("The list of courses", () => {
  it("links each course to its page on the website", () => {
    const html = renderToStaticMarkup(<CourseList host={web()} initial={{ courses: listed, deleted: [] }} />);
    expect(tag(html, /<a [^>]*data-course-link[^>]*>/)).toBe(`<a href="/manage/slide-builder/${course.id}" data-course-link="${course.id}">`);
    expect(html).toContain(`data-course-table="true"`);
    expect(html).not.toContain("data-list-status");
  });

  it("opens each course with a button where no screen has an address, and names no address", () => {
    const html = renderToStaticMarkup(<CourseList host={memoryHost()} initial={{ courses: listed, deleted: [] }} />);
    expect(tag(html, /<button [^>]*data-course-link[^>]*>/)).toBe(`<button type="button" class="sb-link-button sb-place" data-course-link="${course.id}">`);
    expect(html).not.toMatch(/<a /);
    expect(html).not.toMatch(SITE);
  });

  it("says it is loading when the list has to be asked for", () => {
    const html = renderToStaticMarkup(<CourseList host={memoryHost()} />);
    expect(tag(html, /<p [^>]*data-list-status[^>]*>/)).toBe(`<p role="status" data-list-status="asking">`);
    expect(words(html)).toContain(WORDS.shell.loading);
    expect(html).not.toContain("data-course-table");
    // Not "You have no slide courses yet" before the answer is here.
    expect(words(html)).not.toContain(WORDS.list.empty);
  });

  it("lists deleted courses, each with Restore, where the host can bring a course back", () => {
    const html = renderToStaticMarkup(<CourseList host={web()} initial={{ courses: [], deleted: listed }} />);
    expect(words(html)).toContain(WORDS.list.deletedTitle);
    expect(tag(html, /<button [^>]*data-restore[^>]*>/)).toContain(`data-restore="${course.id}"`);
  });

  it("shows no deleted courses, and no promise of a way back, where a deleted course is gone for good", () => {
    const html = renderToStaticMarkup(<CourseList host={memoryHost({ deleting: { ask: () => true } })} initial={{ courses: listed, deleted: [] }} />);
    expect(words(html)).not.toContain(WORDS.list.deletedTitle);
    expect(words(html)).not.toContain(WORDS.list.deletedLead);
    expect(html).not.toContain("data-restore");
  });

  it("reads the course file from a field in the page where the host does not open one itself", () => {
    const html = renderToStaticMarkup(<CourseList host={web()} initial={{ courses: [], deleted: [] }} />);
    expect(html.match(/<input [^>]*type="file"/g)).toHaveLength(2);
    expect(words(html)).toContain(WORDS.list.openFileHelp);
    expect(html).not.toContain("data-open-file");
  });

  it("is one button, described by what it opens, where the host shows the system's own window for a course file", () => {
    const html = renderToStaticMarkup(<CourseList host={program(memoryHost())} initial={{ courses: [], deleted: [] }} />);
    // The field for a slide script's lessons stays. The one for a course file is gone, and its label with it.
    expect(html.match(/<input [^>]*type="file"[^>]*>/g)).toHaveLength(1);
    expect(tag(html, /<input [^>]*type="file"[^>]*>/)).toContain("multiple");
    const button = tag(html, /<button [^>]*data-open-file[^>]*>[^<]*<\/button>/);
    expect(button).toContain(`>${WORDS.list.openFile}</button>`);
    const described = /aria-describedby="([^"]+)"/.exec(button)?.[1] ?? "";
    expect(html).toContain(`<p class="sb-help" id="${described}">${WORDS.list.openFileHelpWindow}</p>`);
    expect(words(html)).not.toContain(WORDS.list.openFileHelp);
  });

  it("shows what the page has to say after the heading, before the ways to start a course", () => {
    const html = renderToStaticMarkup(<CourseList host={memoryHost()} initial={{ courses: listed, deleted: [] }} notes={<p id="a-note">A note from the page.</p>} />);
    const at = (part: string) => { const found = html.indexOf(part); expect(found, part).toBeGreaterThan(-1); return found; };
    expect(at("<h1>")).toBeLessThan(at(`id="a-note"`));
    expect(at(`id="a-note"`)).toBeLessThan(at(`class="sb-starts"`));
  });

  it("says there are none once the list is here and empty", () => {
    expect(words(renderToStaticMarkup(<CourseList host={memoryHost()} initial={{ courses: [], deleted: [] }} />))).toContain(WORDS.list.empty);
  });
});

describe("The editor", () => {
  it("on the website links to the list and the preview, and draws its canvas from the site's page", () => {
    const host = web();
    const html = renderToStaticMarkup(<SlideEditor host={host} store={host.opened(course.id, text, 7)} />);
    expect(tag(html, /<p class="sb-back">.*?<\/p>/)).toBe(`<p class="sb-back"><a href="/manage/slide-builder">${WORDS.editor.backToList}</a></p>`);
    expect(tag(html, /<a [^>]*data-preview-link[^>]*>/)).toBe(`<a href="/manage/slide-builder/${course.id}/preview?slide=${first.id}" class="sb-button" data-preview-link="">`);
    expect(html).toContain(`<iframe src="/manage/slide-builder/api/canvas"`);
    expect(html).toContain(`id="slide-builder"`);
  });

  it("with no website shows buttons for the list and the preview, and draws its canvas from the host's page", async () => {
    const { host, store } = await inMemory({ canvas: "canvas.html" });
    const html = renderToStaticMarkup(<SlideEditor host={host} store={store} />);
    expect(tag(html, /<p class="sb-back">.*?<\/p>/)).toBe(`<p class="sb-back"><button type="button" class="sb-link-button sb-place">${WORDS.editor.backToList}</button></p>`);
    expect(tag(html, /<button [^>]*data-preview-link[^>]*>/)).toBe(`<button type="button" class="sb-button" data-preview-link="">`);
    expect(html).toContain(`<iframe src="canvas.html"`);
    expect(html).not.toMatch(SITE);
    expect(html).not.toMatch(/<a [^>]*href="\//);
  });

  it("opens a course file's contents in place of the open course on the website, and not where the host adds it as a new course", async () => {
    const site = web();
    expect(words(renderToStaticMarkup(<SlideEditor host={site} store={site.opened(course.id, text, 7)} />))).toContain(WORDS.editor.openFile);
    const { host, store } = await inMemory();
    const html = renderToStaticMarkup(<SlideEditor host={program(host)} store={store} />);
    expect(words(html)).not.toContain(WORDS.editor.openFile);
    expect(tag(html, /<div class="sb-topbar">.*?<\/div><\/div>/)).not.toMatch(/type="file"/);
    // The course can still be saved as a file.
    expect(words(html)).toContain(WORDS.editor.download);
  });

  it("opens reading Saved, the state of a course just opened", async () => {
    const { host, store } = await inMemory();
    const html = renderToStaticMarkup(<SlideEditor host={host} store={store} />);
    expect(tag(html, /<p class="sb-save[^>]*>.*?<\/p>/)).toBe(`<p class="sb-save is-saved" data-save="saved">Saved</p>`);
  });

  it("refuses to open a course file that does not pass the checks", async () => {
    const { host, store } = await inMemory();
    expect(() => renderToStaticMarkup(<SlideEditor host={host} store={{ ...store, file: "{}" }} />)).toThrow();
  });
});

/** What the editor hands its parts, for drawing one tab by itself. */
function apiFor(host: SlideHost, store: SlideStore): EditorApi {
  const nothing = () => undefined;
  return {
    course, slide: first, selection: [], select: nothing, editingPanel: null, setEditingPanel: nothing, hiddenWhileEditing: new Set(), toggleHidden: nothing,
    change: () => null, typed: () => null, done: nothing, announce: nothing, openSlide: nothing, host, media: store.media,
    numbers: false, setNumbers: nothing, narrationTarget: "", setNarrationTarget: nothing,
  };
}
const mediaTab = (host: SlideHost, store: SlideStore) => renderToStaticMarkup(<SidePanel api={apiFor(host, store)} tab="media" setTab={() => undefined} order={[]} />);

describe("The course map", () => {
  const map = (of: typeof course) => { const host = web(), html = renderToStaticMarkup(<SlideEditor host={host} store={host.opened(of.id, fileText(of), 7)} />); return html.slice(html.indexOf(`data-map-list=""`), html.indexOf(`class="sb-main"`)); };
  const headings = (html: string) => [...html.matchAll(/<h3 id="sb-section-[^"]+"><button [^>]*aria-expanded="(true|false)"[^>]*>(.*?)<\/button><\/h3>/g)].map(found => [words(found[2]), found[1]]);
  const plural = (n: number) => `${n} ${n === 1 ? "slide" : "slides"}`;

  it("shows the slides of every section in a short course, and says how many each has", () => {
    const html = map(course);
    expect(headings(html)).toEqual(course.sections.map(section => [`${section.title} ${plural(section.slides.length)}`, "true"]));
    expect([...html.matchAll(/data-slide-button="([^"]+)"/g)].map(found => found[1])).toEqual(allSlides(course).map(slide => slide.id));
  });

  it("starts a long course with the open slide's section alone, and keeps every other a press away", () => {
    let long = course;
    while (allSlides(long).length <= FOLDED_FROM) {
      const more = apply(long, { do: "duplicate-slides", slides: long.sections[1].slides.map(slide => slide.id) });
      if (!more.ok) throw new Error(more.problem);
      long = more.course;
    }
    const html = map(long);
    expect(headings(html)).toEqual(long.sections.map((section, s) => [`${section.title} ${plural(section.slides.length)}`, s === 0 ? "true" : "false"]));
    expect([...html.matchAll(/data-slide-button="([^"]+)"/g)].map(found => found[1])).toEqual(long.sections[0].slides.map(slide => slide.id));
    // A closed section names no list, since there is none to name.
    expect([...html.matchAll(/aria-controls="(sb-slides-[^"]+)"/g)].map(found => found[1])).toEqual([`sb-slides-${long.sections[0].id}`]);
  });

  it("names each slide by its number, title and design, and hides its small drawing from screen readers", () => {
    const html = map(course), row = tag(html, /<button [^>]*data-slide-button="[^"]+"[^>]*>.*?<\/button>/);
    expect(words(row)).toMatch(new RegExp(`^1\\. ${first.title}`));
    expect(tag(row, /<span class="sb-thumb[^>]*>/)).toContain(`aria-hidden="true"`);
  });
});

describe("The files in Course media", () => {
  it("are each shown by the picture itself, from the address the host gives, over the fields about it", async () => {
    const pictures = course.media.filter(item => item.kind === "picture"), shown = (html: string) => [...html.matchAll(/<img class="sb-media-picture" src="([^"]*)" alt="" loading="lazy" decoding="async"\/>/g)].map(found => found[1]);
    expect(pictures.length).toBeGreaterThan(0);
    const site = web();
    expect(shown(mediaTab(site, site.opened(course.id, text, 7)))).toEqual(pictures.map(item => item.src));
    const { host, store } = await inMemory({ site: "https://example.org" });
    expect(shown(mediaTab(host, store))).toEqual(pictures.map(item => `https://example.org${item.src}`));
  });

  it("have short labels to read, and say to screen readers which file each field is about", () => {
    const site = web(), html = mediaTab(site, site.opened(course.id, text, 7)), item = course.media.find(entry => entry.kind === "picture")!;
    expect(html).toContain(`>${WORDS.media.description}<span class="sr-only">: ${item.title ?? item.src!.split("/").pop()}</span></label>`);
  });
});

describe("Adding a file in Course media", () => {
  it("is a file field and an Upload button where the page hands the host the file", () => {
    const host = web();
    const html = mediaTab(host, host.opened(course.id, text, 7));
    expect(html).toMatch(/<input [^>]*type="file"/);
    expect(words(html)).toContain(WORDS.media.uploadHelp);
    expect(html).not.toContain("data-choose-file");
  });

  it("is one button, described by what can be added, where the host opens the system's own window", async () => {
    const { host, store } = await inMemory({ adding: "window" });
    const html = mediaTab(host, store);
    expect(html).not.toMatch(/<input [^>]*type="file"/);
    const button = tag(html, /<button [^>]*data-choose-file[^>]*>[^<]*<\/button>/);
    expect(button).toContain(`>${WORDS.media.chooseFile}</button>`);
    const described = /aria-describedby="([^"]+)"/.exec(button)?.[1] ?? "";
    expect(html).toContain(`<p class="sb-help" id="${described}">${WORDS.media.uploadHelp}</p>`);
    expect(words(html)).toContain(WORDS.media.add);
  });

  it("is a sentence, and no control, where files cannot be added", () => {
    const host = web(false);
    const html = mediaTab(host, host.opened(course.id, text, 7));
    expect(html).not.toMatch(/<input [^>]*type="file"/);
    expect(html).not.toContain("data-choose-file");
    expect(words(html)).toContain(WORDS.media.noBucket);
  });
});

describe("Adding a recording in the Narration tab", () => {
  const narrated = allSlides(course).find(slide => slide.narration) ?? first;
  const tab = (host: SlideHost, store: SlideStore) => renderToStaticMarkup(<NarrationTab api={{ ...apiFor(host, store), slide: narrated }} />);

  it("is a file field where the page hands the host the file", () => {
    const host = web();
    const html = tab(host, host.opened(course.id, text, 7));
    expect(html).toMatch(/<input [^>]*type="file"[^>]*accept="\.mp3,\.m4a/);
    expect(html).not.toContain("data-choose-recording");
  });

  it("is a Choose a recording button where the host opens the system's own window", async () => {
    const { host, store } = await inMemory({ adding: "window" });
    const html = tab(host, store);
    expect(html).not.toMatch(/<input [^>]*type="file"[^>]*accept="\.mp3/);
    expect(tag(html, /<button [^>]*data-choose-recording[^>]*>[^<]*<\/button>/)).toContain(`>${WORDS.narration.choose}</button>`);
    expect(words(html)).toContain(WORDS.narration.recordingHelpChoose);
  });

  it("is not offered where files cannot be added", () => {
    const host = web(false);
    const html = tab(host, host.opened(course.id, text, 7));
    expect(html).not.toMatch(/<input [^>]*type="file"[^>]*accept="\.mp3/);
    expect(html).not.toContain("data-choose-recording");
  });

  it("plays the slide's recording from the address the host gives for it", async () => {
    const played = (html: string) => [...html.matchAll(/<audio [^>]*src="([^"]*)"/g)].map(found => found[1]);
    const site = web();
    expect(played(tab(site, site.opened(course.id, text, 7)))).toEqual(["/audio/organizational-culture/c1.mp3"]);
    const { host, store } = await inMemory({ site: "https://example.org" });
    expect(played(tab(host, store))).toEqual(["https://example.org/audio/organizational-culture/c1.mp3"]);
  });
});

describe("The slide the editor opens at", () => {
  const at = (start?: string) => { const host = web(); return tag(renderToStaticMarkup(<SlideEditor host={host} store={host.opened(course.id, text, 7)} start={start} />), /<h2 id="sb-slide-heading"[^>]*>.*?<\/h2>/).replace(/<[^>]*>/g, ""); };

  it("is the one asked for, and the first where none is asked for or it is no longer in the course", () => {
    const slides = allSlides(course);
    expect(at(slides[2].id)).toBe(`${WORDS.editor.regions.canvas}: ${slides[2].title}`);
    for (const start of [undefined, "", "nolongerhere"]) expect(at(start)).toBe(`${WORDS.editor.regions.canvas}: ${slides[0].title}`);
  });
});

describe("The preview", () => {
  const slides = allSlides(course).map(slide => ({ id: slide.id, title: slide.title }));

  it("on the website links back to the editor at its slide, and frames the site's preview page for the slide and view", () => {
    const html = renderToStaticMarkup(<SlidePreview host={web()} course={{ id: course.id, title: course.title, slides }} start={slides[1].id} />);
    expect(tag(html, /<p class="sb-back">.*?<\/p>/)).toBe(`<p class="sb-back"><a href="/manage/slide-builder/${course.id}?slide=${slides[1].id}">${WORDS.preview.back}</a></p>`);
    expect(tag(html, /<iframe [^>]*>/)).toContain(`src="/manage/slide-builder/api/courses/${course.id}/preview?start=${slides[1].id}&amp;view=slide"`);
    expect(tag(html, /<iframe [^>]*>/)).toContain(`width="1280" height="800"`);
  });

  it("with no website shows a button back, and frames the host's own page", () => {
    const host = memoryHost({ preview: at => `preview.html#${at.start}/${at.view}` });
    const html = renderToStaticMarkup(<SlidePreview host={host} course={{ id: course.id, title: course.title, slides }} start={slides[0].id} />);
    expect(tag(html, /<p class="sb-back">.*?<\/p>/)).toBe(`<p class="sb-back"><button type="button" class="sb-link-button sb-place">${WORDS.preview.back}</button></p>`);
    expect(tag(html, /<iframe [^>]*>/)).toContain(`src="preview.html#${slides[0].id}/slide"`);
    expect(html).not.toMatch(SITE);
  });
});

describe("Every screen in one page", () => {
  it("opens on the list of courses, asked of the host", () => {
    const html = renderToStaticMarkup(<SlideBuilderApp host={memoryHost({ courses: [toFile(course)] })} />);
    expect(html).toContain(`data-screen="list"`);
    expect(words(html)).toContain(WORDS.list.title);
    expect(html).not.toMatch(SITE);
  });

  it("is called by the host's own word for it, where the host has one", async () => {
    const { host: memory, store } = await inMemory();
    const host = { ...program(memory), nav: memoryHost().nav };
    host.nav.go({ screen: "editor", course: course.id });
    expect(tag(renderToStaticMarkup(<SlideBuilderApp host={host} />), /<h1>.*?<\/h1>/)).toBe("<h1>Slide Builder</h1>");
    expect(renderToStaticMarkup(<SlideEditor host={host} store={store} />)).toContain(`class="sb-tools" role="group" aria-label="Slide Builder"`);
    const site = web();
    expect(renderToStaticMarkup(<SlideEditor host={site} store={site.opened(course.id, text, 7)} />)).toContain(`class="sb-tools" role="group" aria-label="${WORDS.product}"`);
  });

  it("says a course is opening until the host has opened it", () => {
    const host = memoryHost({ courses: [toFile(course)] });
    host.nav.go({ screen: "editor", course: course.id });
    const html = renderToStaticMarkup(<SlideBuilderApp host={host} />);
    expect(html).toContain(`data-screen="editor"`);
    expect(tag(html, /<p role="status">.*?<\/p>/)).toBe(`<p role="status">${WORDS.shell.opening}</p>`);
  });
});
