import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement, Fragment, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { BuilderContext, type Builder } from "@/components/course-builder/context";
import { CopyDialog } from "@/components/course-builder/courses";
import { Confirm } from "@/components/course-builder/dialogs";
import { DescribePhoto, FilesView, OwnFileInput } from "@/components/course-builder/own-files";
import { newCourse } from "@/lib/courses/builder/draft";
import type { CourseRecord } from "@/lib/courses/builder/store";

/** The builder's dialogs and fields, drawn on the server: ids of their own, no field taken away from the keyboard. */
const nothing = () => undefined;
function inBuilder(child: ReactNode) {
  const value: Builder = {
    draft: newCourse("Meeting a new colleague"), media: { photos: [], recordings: [], portraits: [], downloads: [] },
    edit: () => ({ ok: true, message: "", draft: newCourse("Meeting a new colleague") }), say: nothing, files: { "a-1a2b3c4d.webp": { url: "blob:a", type: "image/webp", name: "A.jpg" } } as unknown as Builder["files"],
    addOwn: async () => ({ ok: false, message: "" }), review: false,
  };
  return renderToStaticMarkup(createElement(BuilderContext.Provider, { value }, child));
}
const ids = (html: string) => [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);

describe("the builder's dialogs", () => {
  it("give each photograph's description and each question ids of their own", () => {
    const photo = { file: "a-1a2b3c4d.webp", name: "A.jpg" };
    const html = inBuilder(createElement(Fragment, null,
      createElement(DescribePhoto, { photo, onPlace: nothing, onCancel: nothing }),
      createElement(DescribePhoto, { photo, onPlace: nothing, onCancel: nothing }),
      createElement(Confirm, { ask: { title: "Delete it?", body: "It goes.", yes: "Delete", act: nothing }, onClose: nothing }),
      createElement(Confirm, { ask: { title: "Remove it?", body: "It goes.", yes: "Remove", act: nothing }, onClose: nothing }),
    ));
    const all = ids(html);
    expect(all.length).toBeGreaterThan(8);
    expect(new Set(all).size).toBe(all.length);
    expect(html).not.toMatch(/cb-describe-|cb-confirm-/);
    // Every reference points at an id on the page.
    for (const ref of [...html.matchAll(/aria-(?:labelledby|describedby)="([^"]+)"/g)].flatMap(match => match[1].split(" "))) expect(all, ref).toContain(ref);
    expect(html).toMatch(/<p class="cb-problem" id="[^"]+" role="alert">/);
  });

  it("says why a copy's title cannot be used inside the dialog, beside its field", () => {
    const course = { id: "meeting", title: "Meeting a new colleague" } as CourseRecord;
    const html = inBuilder(createElement(CopyDialog, { course, onClose: nothing, onCopy: () => "" }));
    expect(html).toContain('aria-describedby="cb-copy-problem"');
    expect(html).toMatch(/<p id="cb-copy-problem" class="cb-problem" role="alert">/);
  });

  it("never takes a file field away from the keyboard while a file is readied", () => {
    const html = inBuilder(createElement(OwnFileInput, { kind: "picture", label: "Add a photograph", onAdded: nothing }));
    expect(html).toMatch(/<input type="file"/);
    expect(html).not.toMatch(/<input[^>]*\sdisabled/);
    // While a file is readied the field is marked busy, never disabled, so keyboard focus stays on it.
    const source = readFileSync("components/course-builder/own-files.tsx", "utf8");
    expect(source).not.toMatch(/disabled=\{busy\}/);
    expect(source).toMatch(/aria-disabled=\{busy \|\| undefined\}/);
  });

  it("says when added files are kept only while Course Builder is open", () => {
    const props = { media: { photos: [], recordings: [], portraits: [], downloads: [] }, places: new Map(), inVersions: new Set<string>(), inHistory: new Set<string>(), others: [], status: "", onGo: nothing, onReplace: nothing, onRemove: nothing, onRemoveUnused: nothing, onUse: nothing };
    expect(inBuilder(createElement(FilesView, { ...props, visit: true }))).toContain("only while Course Builder is open");
    expect(inBuilder(createElement(FilesView, { ...props, visit: false }))).not.toContain("only while Course Builder is open");
  });
});

describe("the builder and the two applications", () => {
  it("is no page of One DSD or One DHS: neither has a builder page, a preview route or a course data route", () => {
    // Course Builder is a desktop application of its own (desktop/, docs/COURSE-BUILDER-DESKTOP.md).
    expect(existsSync("app/learn/course-builder")).toBe(false);
    const routes = (folder: string): string[] => readdirSync(folder, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? routes(join(folder, entry.name)) : [join(folder, entry.name)]);
    for (const file of routes("app")) {
      expect(file, file).not.toMatch(/course-builder/);
      if (/\.(tsx?|mjs)$/.test(file)) expect(readFileSync(file, "utf8"), file).not.toMatch(/components\/course-builder|lib\/courses\/builder\/(preview|store|publish)/);
    }
  });
});

describe("the builder's words", () => {
  it("are spelled as the program writes, in American English", () => {
    const folders = ["components/course-builder", "lib/courses/builder"];
    const text = folders.flatMap(folder => readdirSync(folder).map(name => readFileSync(join(folder, name), "utf8"))).join("\n");
    // Words in quotes or between tags: what an author reads.
    const shown = [...text.matchAll(/"[^"\n]*"|`[^`\n]*`|>[^<>{}\n]+</g)].map(match => match[0]).join("\n");
    for (const word of [/\bcolour/i, /\bcentred\b/i, /\bcatalogues?\b/i, /\btick the box/i, /\borganis/i, /\bbehaviour/i, /\blabelled\b/i, /\bfavour/i, /\bpractise\b/i])
      expect(shown.match(word)?.[0] ?? null, String(word)).toBeNull();
    expect(shown).toContain("Contrast on colored backgrounds");
  });
});
