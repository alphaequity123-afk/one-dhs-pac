/**
 * A host for the slide builder that keeps everything in memory (lib/slides/host.ts): the courses, their published
 * versions, the files added to them and the copies put aside. It is for tests, and for a plain page with no website
 * around it. Nothing is sent anywhere, and everything is gone when the page is.
 *
 * It follows the website's rules where a rule is the builder's own: a new course gets an id and a short name no
 * other course has, a file is checked by its first bytes and named by its SHA-256, a course is kept only when it
 * passes the format's checks, and publishing runs the check and keeps each slide's published number.
 *
 * It makes no packages: `publishing.packages` is left out, so the Publish dialog lists versions and offers no files.
 *
 * Imports here are relative, and nothing here needs Node or Next.js.
 */
import { WORDS } from "./builder-words.ts";
import { readVtt } from "./captions.ts";
import { runChecks } from "./checks.ts";
import { allSlides, fileText, newCourse, openCourse } from "./draft.ts";
import { audioSeconds, checkUpload, keptForm, KIND_WORDS, limitWords, pictureSize, type MediaKind } from "./file-types.ts";
import { pageNav, type Added, type FileData, type Kept, type Listed, type ListedCourse, type OpenWork, type Opened, type PageNav, type PreviewAt, type PublishedVersion, type Removed, type Saved, type SlideHost, type SlideMedia, type SlideStore, type Start, type Started } from "./host.ts";
import { keepPublishedNumbers, newId } from "./ids.ts";
import { importChecked, isScriptLesson, type ScriptLesson } from "./import-script.ts";
import { askBeforeLeavingPage, downloadInPage } from "./page-files.ts";
import type { MediaItem, SlideCourse, SlideCourseFile } from "./schema.ts";

export type MemoryOptions = {
  /** Courses kept from the start: course files, or their text. */
  courses?: readonly (SlideCourseFile | string)[];
  /** The address of the page the canvas draws in, and of the page that plays a preview. */
  canvas?: string;
  preview?: (at: PreviewAt) => string;
  /**
   * How a file of the person's own is added: through a field in the page (the default), through the host's own
   * window (`choose` stands in for the system's window), or not at all.
   */
  adding?: "field" | "window" | null;
  choose?: (wanted?: readonly MediaKind[]) => Promise<File | null>;
  /** Files offered beside the person's own, each already described as a media item. */
  library?: readonly Omit<MediaItem, "id">[];
  /** Where a file named "/path" loads from: its address is `site` followed by the path. */
  site?: string;
  /**
   * What deleting does: the course stays in the deleted list until it is restored (the default), or it is gone for
   * good once `ask` has answered yes (it stands in for the question a host asks in its own window).
   */
  deleting?: "restorable" | { ask(title: string): boolean | Promise<boolean> };
  /** Answers for `put` in place of keeping: for showing what the screens do when a course is not kept. */
  put?: (file: SlideCourseFile, id: string) => Kept | undefined | Promise<Kept | undefined>;
  /** The time now, for "Last changed" and published versions. */
  now?: () => Date;
};

export type SavedFile = { name: string; type: string; text: string };

export type MemoryHost = SlideHost & {
  nav: PageNav;
  /** The course as it is kept now: a course file's text. */
  kept(id: string): string | undefined;
  /** Every file handed to `save`, in order (text files as their text). */
  saved: SavedFile[];
  /** What the open editor last told the host about leaving. */
  work: OpenWork | null;
};

type KeptCourse = {
  file: string; title: string; slug: string; changed: number; updatedAt: string; deletedAt: string | null;
  versions: { version: PublishedVersion; course: SlideCourse }[];
  aside: { file: string; against: string } | null;
};
type KeptFile = { data: Uint8Array; type: string; address?: string };

const hex = (bytes: ArrayBuffer) => [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, "0")).join("");
const text = (data: FileData) => (typeof data === "string" || data instanceof Uint8Array ? [data] : [...data]).map(part => (typeof part === "string" ? part : new TextDecoder().decode(part))).join("");

export function memoryHost(options: MemoryOptions = {}): MemoryHost {
  const courses = new Map<string, KeptCourse>();
  const files = new Map<string, KeptFile>();
  const library = options.library ?? [];
  const adding = options.adding === undefined ? "field" : options.adding;
  const now = () => (options.now?.() ?? new Date()).toISOString();
  const inPage = typeof document !== "undefined";
  let changes = 0;

  const listed = (id: string, course: KeptCourse): ListedCourse => ({ id, title: course.title, updatedAt: course.updatedAt, shownVersion: course.versions.at(-1)?.version.number ?? null });

  /** A short name no other course has: the one asked for, or it with -2, -3 and so on. */
  const freeSlug = (slug: string) => {
    const taken = new Set([...courses.values()].map(course => course.slug));
    if (!taken.has(slug)) return slug;
    for (let n = 2; ; n++) {
      const next = `${slug.slice(0, 60 - String(n).length - 1)}-${n}`;
      if (!taken.has(next)) return next;
    }
  };

  /** Keeps a new course. Its id and short name are changed when another course has them. */
  const create = (course: SlideCourse): { id: string; course: SlideCourse } => {
    const id = courses.has(course.id) ? newId(new Set(courses.keys())) : course.id;
    const kept: SlideCourse = { ...course, id, slug: freeSlug(course.slug) };
    courses.set(id, { file: fileText(kept), title: kept.title, slug: kept.slug, changed: ++changes, updatedAt: now(), deletedAt: null, versions: [], aside: null });
    return { id, course: kept };
  };

  for (const file of options.courses ?? []) {
    const opened = openCourse(file);
    if (!opened.ok) throw new Error(`A course handed to the in-memory host does not pass the checks:\n${opened.problems.join("\n")}`);
    create(opened.course);
  }

  const recording = (name: string) => {
    const item = library.find(entry => entry.kind === "audio" && entry.src === `/${name}`);
    return item?.src && item.seconds && (item.type === "audio/mpeg" || item.type === "audio/mp4") ? { src: item.src, type: item.type as "audio/mpeg" | "audio/mp4", bytes: item.bytes, seconds: item.seconds } : null;
  };

  const start = async (how: Start): Promise<Started> => {
    const made = (course: SlideCourse, notes?: number): Started => {
      const kept = create(course);
      return { ok: true, course: listed(kept.id, courses.get(kept.id)!), slides: allSlides(kept.course).length, sections: kept.course.sections.length, ...(notes === undefined ? {} : { notes }) };
    };
    switch (how?.start) {
      case "new":
        return made(newCourse(typeof how.title === "string" && /\S/.test(how.title) ? how.title.trim().slice(0, 120) : WORDS.starter.courseTitle));
      case "file": {
        const opened = openCourse(how.file);
        return opened.ok ? made(opened.course) : { ok: false, problems: opened.problems };
      }
      case "script": {
        const lessons = Array.isArray(how.lessons) ? how.lessons.flat() : [];
        if (!lessons.length || !lessons.every(isScriptLesson)) return { ok: false, problems: [WORDS.list.scriptUnreadable] };
        try {
          const sorted = [...lessons as ScriptLesson[]].sort((a, b) => (Number(a.lesson) || 0) - (Number(b.lesson) || 0));
          const title = typeof how.title === "string" && /\S/.test(how.title) ? how.title.trim().slice(0, 120) : undefined;
          const { file, report } = importChecked(sorted, { recording, ...(title ? { title } : {}) });
          return made(file.course, report.notes.length);
        } catch (error) {
          return { ok: false, problems: [WORDS.list.scriptUnreadable, ...(error instanceof Error ? error.message.split("\n").slice(1, 6) : [])] };
        }
      }
      case "copy": {
        const source = courses.get(how.id);
        const opened = source && !source.deletedAt ? openCourse(source.file) : null;
        if (!opened) return { ok: false, problems: [WORDS.refused.notFound] };
        if (!opened.ok) return { ok: false, problems: opened.problems };
        const course = { ...opened.course, title: WORDS.starter.copy(opened.course.title).slice(0, 120) };
        return made({ ...course, slug: `${course.slug.slice(0, 55)}-copy` });
      }
      default:
        return { ok: false, problems: [WORDS.list.unreadable] };
    }
  };

  const setDeleted = (id: string, deleted: boolean) => {
    const course = courses.get(id);
    if (!course || Boolean(course.deletedAt) === deleted) return { ok: false as const, problem: WORDS.refused.notFound };
    course.deletedAt = deleted ? now() : null;
    return { ok: true as const };
  };

  // ---------------------------------------------------------------------------------------------------------------
  // Files

  const refusedFile = (problem: string): Added => ({ ok: false, why: "refused", problems: [problem] });

  const media: SlideMedia = {
    address(src) {
      if (!src.startsWith("bucket:")) return `${options.site ?? ""}${src}`;
      const file = files.get(src.slice("bucket:".length));
      // A file the host does not hold has no address: the page shows it as missing, and loads nothing.
      if (!file || typeof URL.createObjectURL !== "function") return "data:,";
      return file.address ??= URL.createObjectURL(new Blob([file.data as BlobPart], { type: file.type }));
    },
    adding,
    async add(given, wanted): Promise<Added> {
      if (!adding) return refusedFile(WORDS.media.noBucket);
      let file = given;
      if (!file && adding === "window") {
        file = await options.choose?.(wanted) ?? null;
        if (!file) return { ok: false, why: "canceled" };
      }
      if (!file) return refusedFile(WORDS.uploads.noFile);
      const data = new Uint8Array(await file.arrayBuffer());
      const checked = checkUpload(file.name, data);
      if (!checked.ok) {
        return refusedFile(checked.reason === "empty" ? WORDS.uploads.empty
          : checked.reason === "name" ? WORDS.uploads.refusedName(file.name, checked.found ?? "")
          : checked.reason === "size" ? WORDS.uploads.tooLarge(KIND_WORDS[checked.kind as MediaKind], limitWords(checked.kind as MediaKind))
          : WORDS.uploads.refusedType);
      }
      if (wanted && !wanted.includes(checked.file.kind)) return refusedFile(WORDS.uploads.refusedType);
      const kept = keptForm(checked.file, data);
      const name = `${hex(await crypto.subtle.digest("SHA-256", kept.data as BufferSource))}.${kept.ext}`;
      if (!files.has(name)) files.set(name, { data: kept.data, type: kept.type });
      const item: Omit<MediaItem, "id"> = { kind: checked.file.kind, src: `bucket:${name}`, type: kept.type, bytes: kept.data.length };
      if (checked.file.kind === "picture") Object.assign(item, pictureSize(kept.data, kept.type) ?? {});
      const seconds = checked.file.kind === "audio" ? audioSeconds(kept.data, kept.type) : null;
      if (seconds) item.seconds = seconds;
      // The name the person knows the file by: a document's title, or the file's own name.
      item.title = checked.file.kind === "document" ? file.name.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").trim().slice(0, 120) || "Document" : file.name.trim().slice(0, 120) || checked.file.ext;
      return { ok: true, item };
    },
    async library() {
      return library.filter(item => item.src).map(item => ({ src: item.src!, kind: item.kind, bytes: item.bytes }));
    },
    async fromLibrary(src) {
      const item = library.find(entry => entry.src === src);
      return item ? { ok: true, item: { ...item } } : refusedFile(WORDS.uploads.notSiteFile);
    },
    async captions(src) {
      const file = src.startsWith("bucket:") ? files.get(src.slice("bucket:".length)) : undefined;
      if (file) return new TextDecoder().decode(file.data);
      if (src.startsWith("bucket:") || typeof fetch !== "function") return null;
      try {
        const response = await fetch(`${options.site ?? ""}${src}`);
        const words = response.ok ? await response.text() : null;
        return words !== null && readVtt(words).length ? words : null;
      } catch {
        return null;
      }
    },
  };

  // ---------------------------------------------------------------------------------------------------------------
  // One open course

  const store = (id: string, course: KeptCourse): SlideStore => ({
    id,
    file: course.file,
    media,
    async put(file): Promise<Kept> {
      const instead = await options.put?.(file, id);
      if (instead) return instead;
      if (!courses.has(id) || course.deletedAt) return { kept: false, why: "refused", problem: WORDS.editor.refusedSave(WORDS.refused.notFound) };
      const opened = openCourse(file);
      if (!opened.ok) return { kept: false, why: "refused", problem: WORDS.editor.refusedSave(opened.problems[0] ?? WORDS.list.failed) };
      if (opened.course.id !== id) return { kept: false, why: "refused", problem: WORDS.editor.refusedSave(WORDS.list.unreadable) };
      Object.assign(course, { file: fileText(opened.course), title: opened.course.title, slug: opened.course.slug, changed: ++changes, updatedAt: now() });
      return { kept: true };
    },
    async newer() {
      return { ok: true, file: course.file };
    },
    aside: {
      // A copy put aside against an earlier kept course no longer belongs to this one, and is dropped.
      async get() {
        if (course.aside && course.aside.against !== course.file) course.aside = null;
        return course.aside?.file ?? null;
      },
      async put(file) { course.aside = { file, against: course.file }; },
      async clear() { course.aside = null; },
    },
    publishing: {
      async versions() {
        return { versions: course.versions.map(entry => entry.version).reverse(), shown: null };
      },
      async publish() {
        const opened = openCourse(course.file);
        if (!opened.ok) return { ok: false, why: "failed", problems: opened.problems };
        const stops = runChecks(opened.course).filter(item => item.stops);
        if (stops.length) return { ok: false, why: "failed", problems: stops.map(item => `${item.where}: ${item.words}`) };
        // Each slide keeps the number earlier versions gave it, so learners' saved places stay with their slides.
        const published = keepPublishedNumbers(opened.course, course.versions.map(entry => entry.course));
        const before = allSlides(opened.course), after = allSlides(published);
        const renumbered = published === opened.course ? 0 : after.filter((slide, at) => slide.number !== before[at].number).length;
        const version: PublishedVersion = { number: (course.versions.at(-1)?.version.number ?? 0) + 1, createdAt: now(), title: published.title, slug: published.slug, slides: after.length };
        course.versions.push({ version, course: published });
        return { ok: true, version, versions: course.versions.map(entry => entry.version).reverse(), renumbered };
      },
    },
  });

  const host: MemoryHost = {
    nav: pageNav(),
    words: { keptAgain: WORDS.shell.keptAgain, asideBody: WORDS.shell.asideBody },
    courses: {
      async list(): Promise<Listed> {
        const all = [...courses].sort(([, a], [, b]) => b.changed - a.changed);
        return { ok: true, courses: all.filter(([, course]) => !course.deletedAt).map(([id, course]) => listed(id, course)), deleted: all.filter(([, course]) => course.deletedAt).map(([id, course]) => listed(id, course)) };
      },
      start,
      async remove(id): Promise<Removed> {
        const forGood = options.deleting !== undefined && options.deleting !== "restorable" ? options.deleting : null;
        if (!forGood) return setDeleted(id, true);
        const course = courses.get(id);
        if (!course) return { ok: false, problem: WORDS.refused.notFound };
        if (!(await forGood.ask(course.title))) return { ok: false, canceled: true };
        courses.delete(id);
        return { ok: true };
      },
      ...(options.deleting === undefined || options.deleting === "restorable" ? { async restore(id: string) { return setDeleted(id, false); } } : {}),
    },
    async open(id): Promise<Opened> {
      const course = courses.get(id);
      if (!course || course.deletedAt) return { ok: false, problems: [WORDS.refused.notFound] };
      return { ok: true, store: store(id, course) };
    },
    frames: {
      canvas: options.canvas ?? "slide-canvas.html",
      preview: options.preview ?? (at => `slide-preview.html?start=${encodeURIComponent(at.start)}&view=${at.view}`),
    },
    async save(name, type, data): Promise<Saved> {
      try {
        host.saved.push({ name, type, text: text(data()) });
        return inPage ? downloadInPage(name, type, data) : { saved: true };
      } catch {
        return { saved: false, why: "failed", problem: WORDS.list.failed };
      }
    },
    leaving(work) {
      host.work = work;
      const stop = inPage ? askBeforeLeavingPage(work) : () => {};
      return () => { if (host.work === work) host.work = null; stop(); };
    },
    kept: id => courses.get(id)?.file,
    saved: [],
    work: null,
  };
  return host;
}
