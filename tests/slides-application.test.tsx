/**
 * The application a slide course is for: `application` in the slide course format (docs/SLIDE-FORMAT.md). One DSD
 * when a course names none, or One DHS. The header of every published copy and the address its links to the
 * application open follow it: both packages, wherever they are made, the page the website serves, and the owner's
 * preview. Whoever makes the packages may still say otherwise.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crc32, deflateRawSync } from "node:zlib";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, describe, expect, it, vi } from "vitest";
import type { EditorApi } from "@/components/slide-builder/context";
import { SidePanel } from "@/components/slide-builder/side";
import * as pageCourses from "@/lib/courses/engine/packages";
import { APPLICATIONS, applicationOf, siteOf, type Application } from "@/lib/slides/applications";
import { WORDS } from "@/lib/slides/builder-words";
import { allSlides, apply, fileText, toFile } from "@/lib/slides/draft";
import { PREVIEW_GIVE } from "@/lib/slides/host";
import { memoryHost } from "@/lib/slides/memory-host";
import { openSlideFile } from "@/lib/slides/migrate";
import { openCourseFile } from "@/lib/slides/open-course-file";
import { PREVIEW_SCRIPT, previewPageOptions, SLIDE_PAGES, slidePageFiles } from "@/lib/slides/preview";
import * as publishing from "@/lib/slides/publish";
import { courseFile, publishSlideCourse, type PackageFile } from "@/lib/slides/publish";
import { checkSlideFile, type SlideCourse } from "@/lib/slides/schema";
import { buildPackage, versionFile } from "@/lib/slides/server/packages";
import { servedPage } from "@/lib/slides/server/served";
import { exportSlides } from "@/scripts/courses/export";
import { NODE_UNZIP } from "@/scripts/courses/package/node-tools";
import type { CourseSite } from "@/scripts/courses/package/page";
import { mediaWithFiles, playerPage, slidePackages, slidePackageSources, SLIDE_KIT, type SlideKit } from "@/scripts/courses/package/slides";
import { fromBytes, openZip } from "@/scripts/courses/package/unzip";
import type { AsyncZipTools } from "@/scripts/courses/package/zip";
import { playerEntries } from "@/scripts/slides/page";
import { cleanCourse } from "./fixtures/slides/check-courses";
import { APPLICATION_FILES, courseReader, PUBLIC } from "./slides-course-reader";

vi.mock("server-only", () => ({}));

const work = mkdtempSync(join(tmpdir(), "slide-application-"));
afterAll(() => rmSync(work, { recursive: true, force: true }));

/** The compression the website and the command line use, so the zips can be compared byte for byte. */
const NODE_TOOLS: AsyncZipTools = { deflate: async data => deflateRawSync(data, { level: 9 }), crc32: data => crc32(data) };
const fixed = async (address: string) => existsSync(join(PUBLIC, address)) ? new Uint8Array(readFileSync(join(PUBLIC, address))) : undefined;
/** What every call here gives beside the course: its files, the player's files, the compression, and the application's own files. */
const APP = { read: courseReader(new Map()), fixed, zip: NODE_TOOLS, applicationFiles: APPLICATION_FILES };
const sha = (data: Uint8Array) => createHash("sha256").update(data).digest("hex");
const text = (data: Uint8Array) => new TextDecoder().decode(data);

/** The words in a page's header and the address its links open, as the page is written. */
const SAYS = {
  dsd: { header: "<strong>One DSD</strong> Disability Services Division</p>", site: 'data-site="https://dsd.peopleaccessculture.com"' },
  dhs: { header: "<strong>One DHS</strong> People, Access and Culture</p>", site: 'data-site="https://dhs.peopleaccessculture.com"' },
} as const;
const OTHER = { dsd: /One DHS|People, Access and Culture|dhs\.peopleaccessculture/, dhs: /One DSD|Disability Services Division|dsd\.peopleaccessculture/ } as const;
/** A page is for one application: its header and its address, and no word of the other. */
function isFor(page: string, application: Application, where: string) {
  expect(page, where).toContain(SAYS[application].header);
  expect(page, where).toContain(SAYS[application].site);
  expect(page, where).not.toMatch(OTHER[application]);
}

/** A course with nothing that stops publishing. It names no application unless one is given. */
const courseFor = (application?: Application): SlideCourse => ({ ...cleanCourse(), ...(application ? { application } : {}) });

async function bytesOf(file: PackageFile): Promise<Uint8Array> {
  const parts: Uint8Array[] = [];
  for await (const part of file.data()) parts.push(part.slice());
  return new Uint8Array(Buffer.concat(parts));
}
const fileOf = (files: PackageFile[], kind: PackageFile["kind"]) => files.find(file => file.kind === kind)!;
/** Every file of a zip, by name. */
async function unzipped(data: Uint8Array): Promise<Map<string, Uint8Array>> {
  const zip = await openZip(fromBytes(data), NODE_UNZIP), found = new Map<string, Uint8Array>();
  for (const file of zip.files) found.set(file.name, await zip.read(file));
  return found;
}
const pageOf = async (zip: Uint8Array) => text((await unzipped(zip)).get("index.html")!);

async function published(course: SlideCourse, application?: Application) {
  const made = await publishSlideCourse({ course, earlier: [], number: 1, ...APP, ...(application ? { application } : {}) });
  if (!made.ok) throw new Error(JSON.stringify(made));
  return made;
}

describe("the application a slide course names", () => {
  it("is one of the two a page course can be for, with the same words and addresses", () => {
    expect(APPLICATIONS).toEqual(pageCourses.APPLICATIONS);
    expect(Object.keys(APPLICATIONS)).toEqual(["dsd", "dhs"]);
    expect(applicationOf({})).toBe("dsd");
    expect(applicationOf({ application: "dhs" })).toBe("dhs");
    for (const course of [{}, { application: "dsd" }, { application: "dhs" }] as const) expect(applicationOf(course)).toBe(pageCourses.applicationOf(course));
    // Whose course a published copy says it is: what the caller says, or else the course's own, or else One DSD.
    expect(siteOf({})).toBe(APPLICATIONS.dsd);
    expect(siteOf({ application: "dhs" })).toBe(APPLICATIONS.dhs);
    expect(siteOf({ application: "dhs" }, "dsd")).toBe(APPLICATIONS.dsd);
    expect(siteOf({}, "dhs")).toBe(APPLICATIONS.dhs);
    // Publishing gives the same list, under the name it always had.
    expect(publishing.APPLICATIONS).toBe(APPLICATIONS);
  });

  it("is an optional field of the format: dsd or dhs, and nothing else", () => {
    for (const application of ["dsd", "dhs"] as const) {
      const checked = checkSlideFile(toFile(courseFor(application)));
      expect(checked.ok && checked.file.course.application).toBe(application);
    }
    const none = checkSlideFile(toFile(courseFor()));
    expect(none.ok && "application" in none.file.course).toBe(false);
    for (const wrong of ["DHS", "one-dhs", "", " dhs", "dsd ", null, 2, true, ["dhs"], { is: "dhs" }]) {
      const checked = checkSlideFile({ ...toFile(cleanCourse()), course: { ...cleanCourse(), application: wrong } });
      expect(checked, JSON.stringify(wrong)).toEqual({ ok: false, problems: ['The course: application: Write "dsd" for One DSD or "dhs" for One DHS, or leave this out for One DSD.'] });
    }
  });

  it("is written where the format has it, after the titles and before the summary", () => {
    const names = Object.keys(JSON.parse(fileText({ ...courseFor("dhs"), shortTitle: "Planning" })).course);
    expect(names.slice(names.indexOf("title"), names.indexOf("summary") + 1)).toEqual(["title", "shortTitle", "application", "summary"]);
    // A course that leaves it out is written as it always was.
    expect(fileText(courseFor())).toBe(fileText(cleanCourse()));
    expect(fileText(courseFor())).not.toContain('"application"');
  });

  it("needs no new version: a file kept before the field was there opens as it was, and is for One DSD", () => {
    for (const path of ["docs/slide-courses/clear-team-check-ins.slides.json", "tests/fixtures/slides/example.slides.json"]) {
      const kept = readFileSync(path, "utf8");
      expect(kept, path).not.toContain('"application"');
      expect(JSON.parse(kept).version, path).toBe(1);
      const opened = openSlideFile(JSON.parse(kept));
      if (!opened.ok) throw new Error(`${path}: ${opened.problems.join("\n")}`);
      // No step brought it up to date: the version it was kept in is still the current one.
      expect(opened.upgradedFrom, path).toBeUndefined();
      expect("application" in opened.file.course, path).toBe(false);
      expect(applicationOf(opened.file.course), path).toBe("dsd");
      expect(JSON.parse(fileText(opened.file.course)), path).toEqual(JSON.parse(kept));
    }
    // Written again, the course kept in docs/ is the very text it was.
    const kept = readFileSync("docs/slide-courses/clear-team-check-ins.slides.json", "utf8");
    const again = openSlideFile(JSON.parse(kept));
    expect(again.ok && fileText(again.file.course)).toBe(kept);
  });

  it("travels in a course file: written with the course and there when the file is opened", async () => {
    const made = await courseFile({ file: toFile(courseFor("dhs")), read: APP.read, zip: NODE_TOOLS, applicationFiles: APPLICATION_FILES });
    if (!made.ok) throw new Error(made.problems.join("\n"));
    const opened = await openCourseFile(fromBytes(await bytesOf(made.file)), NODE_UNZIP, { applicationFiles: APPLICATION_FILES });
    if (!opened.ok) throw new Error(opened.problem);
    expect(opened.file.course.application).toBe("dhs");
    expect(opened.text).toBe(fileText(courseFor("dhs")));
  });
});

describe("choosing the application in the builder", () => {
  it("is one change of the course's details: One DHS writes the field, and One DSD takes it out", () => {
    const course = cleanCourse();
    const dhs = apply(course, { do: "course-details", application: "dhs" });
    if (!dhs.ok) throw new Error(dhs.problem);
    expect(dhs.course.application).toBe("dhs");
    expect(dhs.label).toBe("This course is for One DHS");
    // Nothing else is changed, and the course it was given stays as it was.
    expect({ ...dhs.course, application: undefined }).toEqual(course);
    expect("application" in course).toBe(false);

    const dsd = apply(dhs.course, { do: "course-details", application: "dsd" });
    if (!dsd.ok) throw new Error(dsd.problem);
    expect("application" in dsd.course).toBe(false);
    expect(dsd.label).toBe("This course is for One DSD");
    expect(fileText(dsd.course)).toBe(fileText(course));

    // Changed together with the title, it is called what any change of the details is called.
    const both = apply(course, { do: "course-details", title: "Planning a meeting well", application: "dhs" });
    expect(both.ok && [both.course.title, both.course.application, both.label]).toEqual(["Planning a meeting well", "dhs", WORDS.done.courseDetails]);
    // Anything but the two is refused, in the format's own words.
    expect(apply(course, { do: "course-details", application: "dot" as Application })).toEqual({ ok: false, problem: expect.stringContaining('Write "dsd" for One DSD or "dhs" for One DHS') });
  });

  /** The Course tab beside the canvas, drawn by itself. */
  async function courseTab(course: SlideCourse): Promise<string> {
    const host = memoryHost({ courses: [toFile(course)] });
    const opened = await host.open(course.id);
    if (!opened.ok) throw new Error(opened.problems.join(" "));
    const nothing = () => undefined;
    const api: EditorApi = {
      course, slide: allSlides(course)[0], selection: [], select: nothing, editingPanel: null, setEditingPanel: nothing, hiddenWhileEditing: new Set(), toggleHidden: nothing,
      change: () => null, typed: () => null, done: nothing, announce: nothing, openSlide: nothing, host, media: opened.store.media,
      numbers: false, setNumbers: nothing, narrationTarget: "", setNarrationTarget: nothing,
    };
    return renderToStaticMarkup(<SidePanel api={api} tab="course" setTab={nothing} order={[]} />);
  }
  const attribute = (tag: string, name: string) => new RegExp(` ${name}="([^"]*)"`).exec(tag)?.[1];
  /** The group of choices, and each choice in it: its value, whether it is chosen, and the words that go with it. */
  function choices(html: string) {
    const group = /<fieldset [^>]*data-field="course-application"[^>]*>.*?<\/fieldset>/s.exec(html)?.[0] ?? "";
    const radios = [...group.matchAll(/<input [^>]*type="radio"[^>]*>/g)].map(found => found[0]);
    return {
      group,
      names: new Set(radios.map(radio => attribute(radio, "name"))),
      each: radios.map(radio => {
        const id = attribute(radio, "id")!, described = attribute(radio, "aria-describedby")!;
        return {
          value: attribute(radio, "value"), chosen: / checked=""/.test(radio),
          label: group.split(`<label for="${id}">`)[1]?.split("</label>")[0],
          help: group.split(`<p class="sb-help" id="${described}">`)[1]?.split("</p>")[0],
        };
      }),
    };
  }

  it("is offered with the course's title and summary: two choices, each with what a learner will see", async () => {
    const html = await courseTab(cleanCourse());
    const { group, names, each } = choices(html);
    expect(group).toContain("<legend>Application this course is for</legend>");
    // One group: the arrow keys move between the two, and only one can be chosen.
    expect(names.size).toBe(1);
    expect(each).toEqual([
      { value: "dsd", chosen: true, label: "One DSD", help: "The published course says One DSD, Disability Services Division at the top, and its links to the application open dsd.peopleaccessculture.com." },
      { value: "dhs", chosen: false, label: "One DHS", help: "The published course says One DHS, People, Access and Culture at the top, and its links to the application open dhs.peopleaccessculture.com." },
    ]);
    // It sits in Course details, after the summary.
    expect(html.indexOf('data-field="course-summary"')).toBeGreaterThan(html.indexOf(`<h3>${WORDS.course.heading}</h3>`));
    expect(html.indexOf('data-field="course-application"')).toBeGreaterThan(html.indexOf('data-field="course-summary"'));
  });

  it("shows the choice the course has: One DHS for a course that names it, One DSD for one that names it or names none", async () => {
    expect(choices(await courseTab(courseFor("dhs"))).each.map(choice => [choice.value, choice.chosen])).toEqual([["dsd", false], ["dhs", true]]);
    expect(choices(await courseTab(courseFor("dsd"))).each.map(choice => [choice.value, choice.chosen])).toEqual([["dsd", true], ["dhs", false]]);
  });
});

describe("what is published for a course", () => {
  it("says One DSD when neither the course nor the caller names an application", async () => {
    const made = await published(courseFor());
    expect(made.text).not.toContain('"application"');
    for (const kind of ["web", "scorm"] as const) isFor(await pageOf(await bytesOf(fileOf(made.files, kind))), "dsd", kind);
  });

  it("follows the course: One DHS in the header of both packages, and their links open One DHS", async () => {
    const made = await published(courseFor("dhs"));
    // The kept version says which application it is for.
    expect(JSON.parse(made.text).course.application).toBe("dhs");
    for (const kind of ["web", "scorm"] as const) isFor(await pageOf(await bytesOf(fileOf(made.files, kind))), "dhs", kind);
    // A course that names One DSD in so many words is One DSD's.
    const named = await published(courseFor("dsd"));
    for (const kind of ["web", "scorm"] as const) isFor(await pageOf(await bytesOf(fileOf(named.files, kind))), "dsd", kind);
  });

  it("lets the caller say otherwise, either way, and keeps the course's own word in the kept version", async () => {
    const forDsd = await published(courseFor("dhs"), "dsd");
    expect(JSON.parse(forDsd.text).course.application).toBe("dhs");
    for (const kind of ["web", "scorm"] as const) isFor(await pageOf(await bytesOf(fileOf(forDsd.files, kind))), "dsd", kind);
    const forDhs = await published(courseFor(), "dhs");
    expect(forDhs.text).toBe(fileText(courseFor()));
    for (const kind of ["web", "scorm"] as const) isFor(await pageOf(await bytesOf(fileOf(forDhs.files, kind))), "dhs", kind);
  });

  it("differs from the same course for One DSD in the page's header and address and the course's own field, and in nothing else", async () => {
    const [dsd, dhs] = [await published(courseFor()), await published(courseFor("dhs"))];
    for (const kind of ["web", "scorm"] as const) {
      const [forDsd, forDhs] = [await unzipped(await bytesOf(fileOf(dsd.files, kind))), await unzipped(await bytesOf(fileOf(dhs.files, kind)))];
      expect([...forDhs.keys()]).toEqual([...forDsd.keys()]);
      const differ = [...forDsd].filter(([name, data]) => sha(data) !== sha(forDhs.get(name)!)).map(([name]) => name);
      expect(differ, kind).toEqual(["index.html", "slide-player/course-data.js"]);
      const page = text(forDhs.get("index.html")!);
      expect(page.replace("https://dhs.peopleaccessculture.com", "https://dsd.peopleaccessculture.com").replace("<strong>One DHS</strong> People, Access and Culture", "<strong>One DSD</strong> Disability Services Division")).toBe(text(forDsd.get("index.html")!));
      // The learner's copy of the course carries the field, so a page made once for every course can follow it too.
      const data = (files: Map<string, Uint8Array>) => text(files.get("slide-player/course-data.js")!);
      expect(data(forDhs)).toContain('"application":"dhs"');
      expect(data(forDhs).replace('"application":"dhs",', "")).toBe(data(forDsd));
    }
  });

  it("is byte for byte what the website and the command line make for a One DHS course", async () => {
    const made = await published(courseFor("dhs"));
    const file = versionFile(JSON.parse(made.text))!;
    const path = join(work, "for-one-dhs.slides.json");
    writeFileSync(path, made.text);
    const written = await exportSlides(path, { out: join(work, "dist"), env: {} as NodeJS.ProcessEnv });
    for (const [index, kind] of (["web", "scorm"] as const).entries()) {
      const mine = await bytesOf(fileOf(made.files, kind));
      const built = await buildPackage(file, kind, { publicFolder: PUBLIC, bucket: null });
      if (!built.ok) throw new Error(`missing: ${built.missing.join(", ")}`);
      expect(sha(mine), `${kind}: the website`).toBe(sha(built.data));
      expect(sha(mine), `${kind}: the command line`).toBe(sha(readFileSync(written[index].path)));
      isFor(await pageOf(built.data), "dhs", `${kind}: the website`);
    }
  });

  it("is what the packager makes when it is not told whose course it is, and what it is told when it is", async () => {
    const kit = Object.fromEntries(Object.keys(SLIDE_KIT).map(name => [name, new Uint8Array([1])])) as SlideKit;
    const media = (course: SlideCourse) => new Map(mediaWithFiles(course).map(item => [item.id, new Uint8Array([2])]));
    const held = (application?: Application, site?: CourseSite) => {
      const course = courseFor(application);
      return text(slidePackages({ file: toFile(course), media: media(course), kit, ...(site ? { site } : {}) }).scorm.find(entry => entry.name === "index.html")!.data);
    };
    const later = (application?: Application, site?: CourseSite) => {
      const course = courseFor(application);
      const page = slidePackageSources({ file: toFile(course), captions: () => undefined, read: () => new Uint8Array([2]), kit, ...(site ? { site } : {}) }).web[0];
      return text(page.data as Uint8Array);
    };
    for (const page of [held, later]) {
      isFor(page(), "dsd", "nothing said");
      isFor(page("dhs"), "dhs", "the course says One DHS");
      isFor(page("dhs", APPLICATIONS.dsd), "dsd", "the caller says One DSD");
      isFor(page(undefined, APPLICATIONS.dhs), "dhs", "the caller says One DHS");
    }
    // The command line's own page maker follows the course as well.
    isFor(text(playerEntries(toFile(courseFor("dhs")), { scorm: false })[0].data), "dhs", "the command line");
    isFor(text(playerEntries(toFile(courseFor()), { scorm: true }).find(entry => entry.name === "index.html")!.data), "dsd", "the command line");
  });
});

describe("the page the website serves for a course, and the owner's preview there", () => {
  const src = (item: { id: string }) => `/media/${item.id}`;

  it("says One DSD and keeps its links inside the site, for a course that is One DSD's", async () => {
    for (const preview of [undefined, { start: "slideone01", view: "slide" as const }]) {
      const { html } = await servedPage(courseFor(), src, preview);
      expect(html).toContain('data-site=""');
      expect(html).toContain(SAYS.dsd.header);
      expect(html).not.toMatch(OTHER.dsd);
    }
  });

  it("says One DHS and opens One DHS's own address, for a course that is One DHS's", async () => {
    for (const preview of [undefined, { start: "slideone01", view: "reading" as const }]) isFor((await servedPage(courseFor("dhs"), src, preview)).html, "dhs", preview ? "the preview" : "the shown course");
  });
});

describe("the preview page that takes its course from the builder page around it", () => {
  type Node = { tag: string; kids: Node[]; textContent: string; appendChild(kid: Node): Node };
  /** A stand-in for an element: its words are its own and its children's, and setting them takes the children out. */
  function node(tag: string, words = ""): Node {
    const kids: Node[] = [];
    let own = words;
    return {
      tag, kids,
      get textContent() { return own + kids.map(kid => kid.textContent).join(""); },
      set textContent(value: string) { kids.length = 0; own = value; },
      appendChild(kid) { kids.push(kid); return kid; },
    };
  }
  /** Runs the page's script as the page would, framed by a builder page that gives a course. The page is the one made for One DSD. */
  function previewOf(course: object) {
    const name = node("p");
    name.appendChild(node("strong", "One DSD"));
    name.appendChild(node("#text", " Disability Services Division"));
    const notice = { hidden: true, textContent: "" };
    const document = {
      title: "Slide preview", documentElement: { dataset: { site: APPLICATIONS.dsd.address } as Record<string, string> },
      getElementById: (id: string) => id === "copy-notice" ? notice : null,
      querySelector: (selector: string) => selector === ".dhs-header__name" ? name : null,
      createElement: (tag: string) => node(tag),
      createTextNode: (words: string) => node("#text", words),
      addEventListener: () => {},
    };
    const window: Record<string, unknown> = { parent: { [PREVIEW_GIVE]: () => ({ course, start: "", view: "slide" }) } };
    new Function("window", "document", PREVIEW_SCRIPT)(window, document);
    return { site: document.documentElement.dataset.site, header: name.textContent, strong: name.kids.filter(kid => kid.tag === "strong").map(kid => kid.textContent), started: window.SLIDE_COURSE === course };
  }
  const course = { id: "course-1", title: "An example slide course", sections: [] };

  it("is made for One DSD, with the header it rewrites", () => {
    const page = slidePageFiles(playerPage(previewPageOptions(APPLICATIONS.dsd)))[SLIDE_PAGES.preview];
    isFor(page, "dsd", "the page as made");
    expect(page).toContain(`<p class="dhs-header__name">${SAYS.dsd.header}`);
  });

  it("says One DHS and opens One DHS's address for a course that is One DHS's", () => {
    expect(previewOf({ ...course, application: "dhs" })).toEqual({ site: "https://dhs.peopleaccessculture.com", header: "One DHS People, Access and Culture", strong: ["One DHS"], started: true });
  });

  it("says One DSD for a course that names One DSD, names none, or names something the format does not know", () => {
    for (const application of ["dsd", undefined, "constructor", "__proto__", 7]) {
      expect(previewOf({ ...course, application }), String(application)).toEqual({ site: "https://dsd.peopleaccessculture.com", header: "One DSD Disability Services Division", strong: ["One DSD"], started: true });
    }
  });

  it("stops being made when the player's page no longer has the header it rewrites", () => {
    const changed = playerPage(previewPageOptions(APPLICATIONS.dsd)).replace('class="dhs-header__name"', 'class="header-name"');
    expect(() => slidePageFiles(changed)).toThrow(/The slide player's page has changed: .*application/);
  });
});
