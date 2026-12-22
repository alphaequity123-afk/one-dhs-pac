/**
 * The slide builder's host on the website (lib/slides/host.ts): every call here is one of the addresses under
 * /manage/slide-builder, asked for exactly as the screens used to ask. The handlers behind them are in
 * app/manage/slide-builder/api/, and docs/SLIDE-BUILDER.md lists what each one answers.
 *
 * What only a website has is kept here, out of the screens:
 * - a save names the revision it started from, and the server answers 409 when another window saved first;
 * - until a change is saved, a safety copy is kept in this browser (localStorage), offered back on the next visit
 *   while the server still has the revision it was made against;
 * - a file is saved through a download link, and the browser asks before a page with unsaved changes goes away.
 *
 * Imports here are relative, and nothing here needs Next.js: the site's router comes in as `push`.
 */
import { WORDS } from "./builder-words.ts";
import { openCourse } from "./draft.ts";
import type { Added, Kept, LibraryFile, Listed, ListedCourse, Opened, Place, PublishedVersion, SlideCourses, SlideFrames, SlideHost, SlideMedia, SlidePublishing, SlideStore, Start, Started } from "./host.ts";
import { askBeforeLeavingPage, downloadInPage } from "./page-files.ts";
import type { MediaItem } from "./schema.ts";

const BASE = "/manage/slide-builder";
const API = `${BASE}/api`;
const JSON_BODY = { "content-type": "application/json" };

export type WebOptions = {
  /** Moves to another of the builder's pages without loading the site again (the site's router). */
  push(address: string): void;
  /** Whether uploads are set up here (the media bucket). Without them the person chooses from the site's files. */
  uploads?: boolean;
  /** How requests are sent. The browser's own, unless a test hands another. */
  send?: typeof fetch;
};

/** The address of each of the builder's pages. */
export function webAddress(place: Place): string {
  if (place.screen === "list") return BASE;
  const course = `${BASE}/${encodeURIComponent(place.course)}`;
  if (place.screen === "editor") return course;
  return `${course}/preview${place.slide ? `?slide=${encodeURIComponent(place.slide)}` : ""}`;
}

export type WebHost = SlideHost & {
  /** A course the page's own server has already read: its file and the revision it was saved at. */
  opened(id: string, file: string, revision: number): SlideStore;
};

export function webHost(options: WebOptions): WebHost {
  const send: typeof fetch = (input, init) => (options.send ?? fetch)(input, init);

  const courses: SlideCourses = {
    async list(): Promise<Listed> {
      try {
        const response = await send(`${API}/courses`);
        if (!response.ok) return { ok: false, problem: WORDS.list.failed };
        const body = await response.json() as { courses: ListedCourse[]; deleted: ListedCourse[] };
        return { ok: true, courses: body.courses, deleted: body.deleted };
      } catch {
        return { ok: false, problem: WORDS.list.failed };
      }
    },
    async start(how: Start): Promise<Started> {
      try {
        const response = await send(`${API}/courses`, { method: "POST", headers: JSON_BODY, body: JSON.stringify(how) });
        const answer = await response.json().catch(() => ({ problems: [WORDS.list.failed] })) as { course?: ListedCourse; problems?: string[]; slides?: number; sections?: number; notes?: number };
        if (!response.ok || !answer.course) return { ok: false, problems: answer.problems ?? [WORDS.list.failed] };
        return { ok: true, course: answer.course, slides: answer.slides, sections: answer.sections, notes: answer.notes };
      } catch {
        return { ok: false, problems: [WORDS.list.failed] };
      }
    },
    async remove(id) {
      try {
        const response = await send(`${API}/courses/${id}`, { method: "DELETE" });
        return response.ok ? { ok: true } : { ok: false, problem: WORDS.list.failed };
      } catch {
        return { ok: false, problem: WORDS.list.failed };
      }
    },
    async restore(id) {
      try {
        const response = await send(`${API}/courses/${id}/restore`, { method: "POST" });
        return response.ok ? { ok: true } : { ok: false, problem: WORDS.list.failed };
      } catch {
        return { ok: false, problem: WORDS.list.failed };
      }
    },
  };

  const mediaAddress = (src: string) => (src.startsWith("bucket:") ? `${API}/media/${src.slice("bucket:".length)}` : src);
  const media: SlideMedia = {
    address: mediaAddress,
    adding: options.uploads ? "field" : null,
    async add(file): Promise<Added> {
      if (!file) return { ok: false, why: "refused", problems: [WORDS.uploads.noFile] };
      try {
        const form = new FormData();
        form.append("file", file);
        const response = await send(`${API}/media`, { method: "POST", body: form });
        const body = await response.json().catch(() => ({ problems: [WORDS.uploads.failed] })) as { item?: Omit<MediaItem, "id">; problems?: string[] };
        if (!response.ok || !body.item) return { ok: false, why: "refused", problems: body.problems ?? [WORDS.uploads.failed] };
        return { ok: true, item: body.item };
      } catch {
        return { ok: false, why: "refused", problems: [WORDS.uploads.failed] };
      }
    },
    async library(): Promise<LibraryFile[]> {
      try {
        const response = await send(`${API}/media`);
        return response.ok ? (await response.json() as { files: LibraryFile[] }).files : [];
      } catch {
        return [];
      }
    },
    async fromLibrary(src): Promise<Added> {
      try {
        const response = await send(`${API}/media`, { method: "POST", headers: JSON_BODY, body: JSON.stringify({ site: src }) });
        const body = await response.json() as { item?: Omit<MediaItem, "id">; problems?: string[] };
        if (!response.ok || !body.item) return { ok: false, why: "refused", problems: body.problems ?? [WORDS.uploads.notSiteFile] };
        return { ok: true, item: body.item };
      } catch {
        return { ok: false, why: "refused", problems: [WORDS.uploads.failed] };
      }
    },
    async captions(src) {
      try {
        const response = await send(mediaAddress(src));
        return response.ok ? await response.text() : null;
      } catch {
        return null;
      }
    },
  };

  const opened = (id: string, file: string, revision: number): SlideStore => {
    const address = `${API}/courses/${encodeURIComponent(id)}`;
    const safetyKey = `slide-builder-safety:${id}`;
    // The revision the server has for the work in this window, and the newer one another window saved, when it did.
    let current = revision;
    let theirs: number | null = null;

    const publishing: SlidePublishing = {
      async versions() {
        const response = await send(`${address}/versions`, { headers: { accept: "application/json" } });
        if (!response.ok) throw new Error(String(response.status));
        const body = await response.json() as { versions: PublishedVersion[]; shown: number | null };
        return { versions: body.versions, shown: body.shown };
      },
      async publish() {
        try {
          const response = await send(`${address}/versions`, { method: "POST", headers: JSON_BODY, body: JSON.stringify({ revision: current }) });
          const body = await response.json().catch(() => ({})) as { version?: PublishedVersion; versions?: PublishedVersion[]; problems?: string[]; renumbered?: number };
          if (!response.ok || !body.version) return { ok: false, why: response.status === 409 ? "not-kept" : "failed", problems: body.problems ?? [] };
          return { ok: true, version: body.version, versions: body.versions ?? [], renumbered: body.renumbered ?? 0 };
        } catch {
          return { ok: false, why: "failed", problems: [] };
        }
      },
      packages: { address: (version, kind) => `${address}/versions/${version}/${kind}.zip` },
      showing: {
        address: slug => `/learn/course/${slug}`,
        async set(version) {
          try {
            const response = await send(`${address}/shown`, version === null
              ? { method: "DELETE" }
              : { method: "PUT", headers: JSON_BODY, body: JSON.stringify({ version }) });
            const body = await response.json().catch(() => ({})) as { course?: { shownVersion: number | null }; problems?: string[] };
            if (!response.ok || !body.course) return { ok: false, problem: body.problems?.[0] ?? WORDS.publish.failed };
            return { ok: true, shown: body.course.shownVersion };
          } catch {
            return { ok: false, problem: WORDS.publish.failed };
          }
        },
      },
    };

    return {
      id, file, media, publishing,
      async put(course, how): Promise<Kept> {
        try {
          const response = await send(address, { method: "PUT", headers: JSON_BODY, body: JSON.stringify({ file: course, revision: how?.over && theirs !== null ? theirs : current }) });
          if (response.status === 409) {
            theirs = (await response.json() as { revision: number }).revision;
            return { kept: false, why: "newer" };
          }
          if (response.status >= 400 && response.status < 500) {
            // Sending the same course again would be refused again: the answer says why.
            const body = await response.json().catch(() => ({})) as { problems?: string[] };
            return { kept: false, why: "refused", problem: response.status === 401 ? WORDS.editor.signedOut : WORDS.editor.refusedSave(body.problems?.[0] ?? WORDS.list.failed) };
          }
          if (!response.ok) return { kept: false, why: "failed" };
          current = (await response.json() as { revision: number }).revision;
          theirs = null;
          return { kept: true };
        } catch {
          return { kept: false, why: "failed" };
        }
      },
      async newer() {
        try {
          const response = await send(address, { headers: { accept: "application/json" } });
          if (!response.ok) return { ok: false, problem: WORDS.list.failed };
          const body = await response.json() as { file: string; revision: number };
          if (!openCourse(body.file).ok) return { ok: false, problem: WORDS.list.failed };
          current = body.revision;
          theirs = null;
          return { ok: true, file: body.file };
        } catch {
          return { ok: false, problem: WORDS.list.failed };
        }
      },
      aside: {
        // A copy made against an earlier revision no longer belongs to the saved course, and is dropped.
        async get() {
          try {
            const kept = JSON.parse(window.localStorage.getItem(safetyKey) ?? "null") as { revision: number; file: string } | null;
            if (!kept) return null;
            if (kept.revision === revision && typeof kept.file === "string") return kept.file;
            window.localStorage.removeItem(safetyKey);
          } catch { /* nothing kept */ }
          return null;
        },
        async put(text) {
          try { window.localStorage.setItem(safetyKey, JSON.stringify({ revision: current, file: text })); } catch { /* storage full or off */ }
        },
        async clear() {
          try { window.localStorage.removeItem(safetyKey); } catch { /* storage off */ }
        },
      },
    };
  };

  const frames: SlideFrames = {
    canvas: `${API}/canvas`,
    preview: at => `${API}/courses/${encodeURIComponent(at.course)}/preview?start=${encodeURIComponent(at.start)}&view=${at.view}`,
  };

  return {
    nav: {
      address: webAddress,
      // The preview is always loaded afresh, so it shows the course as it was just saved.
      go(place) { if (place.screen === "preview") window.location.assign(webAddress(place)); else options.push(webAddress(place)); },
    },
    courses, frames, opened,
    async open(id): Promise<Opened> {
      try {
        const response = await send(`${API}/courses/${encodeURIComponent(id)}`, { headers: { accept: "application/json" } });
        const body = await response.json().catch(() => ({})) as { file?: string; revision?: number; problems?: string[] };
        if (!response.ok || typeof body.file !== "string" || typeof body.revision !== "number") return { ok: false, problems: body.problems ?? [WORDS.list.failed] };
        return { ok: true, store: opened(id, body.file, body.revision) };
      } catch {
        return { ok: false, problems: [WORDS.list.failed] };
      }
    },
    async save(name, type, data) {
      try { return downloadInPage(name, type, data); } catch { return { saved: false, why: "failed", problem: WORDS.list.failed }; }
    },
    leaving: askBeforeLeavingPage,
  };
}
