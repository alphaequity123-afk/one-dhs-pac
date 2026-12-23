import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Added } from "@/lib/slides/host";
import { Refused } from "../../main/validate";
import * as courseBuilder from "../../shared/bridge";
import { bridge } from "../../slides/main/bridge";
import { CALLS, CHANNEL, CHUNK, EVENTS, FOLDER_NAME, GLOBAL, SCHEME, SLIDE_CHOSEN, SLIDE_FILE, SLIDE_KEPT, slideChosenAddress, slideFileOf, slideKeptAddress, type SlideAdded } from "../../slides/shared/bridge";
import { scratch } from "./help";

// Slide Builder's own bridge (slides/shared/bridge.ts). The page names a slide course by its id and a file by its
// name in the course, and nothing else: the main process checks every value before it touches the disk.
const folder = scratch();
const SLIDE_CALLS = [
  "slideList", "slideUnread", "slideStart", "slideRemove", "slideRestore", "slideOpen", "slidePut", "slideAsideGet", "slideAsidePut", "slideAsideClear",
  "slideKeepVersion", "slideListVersions", "slideGetVersion", "slideRemoveVersion", "slidePublishedList", "slidePublishedGet", "slidePublish",
  "slideAddChosen", "slideAddBegin", "slideAddChunk", "slideAddEnd", "slideAddCancel", "slideFiles", "slideFileRemove", "slideCaptions", "slideChooseSave", "slideChoosePublish",
] as const;
const FOLDER_CALLS = ["writeBegin", "writeChunk", "writeEnd", "writeCancel", "where", "opened", "room", "trouble", "startEmpty", "useUsual", "useLast", "openFolder", "planMove", "move", "about", "closeReady", "closeHeld"] as const;
const sha = "5a1e0c2d".repeat(8);

// What the bridge answers for an added file is what the slide builder's host gives its screens, with nothing to change.
const fits = <Wide>() => <Narrow extends Wide>(value?: Narrow) => value;
fits<Added>()<SlideAdded>();

describe("Slide Builder's calls", () => {
  it("are the slide calls and the calls for its own courses folder, each answered by the main process", () => {
    const main = bridge();
    expect([...CALLS].sort()).toEqual([...SLIDE_CALLS, ...FOLDER_CALLS].sort());
    expect(new Set(CALLS).size).toBe(CALLS.length);
    expect(Object.keys(main.calls).sort()).toEqual([...CALLS].sort());
    for (const name of CALLS) expect(typeof main.calls[name], name).toBe("function");
  });

  it("are its own: no call for a page course, and a channel, a name on the page and an address that are not Course Builder's", () => {
    for (const name of ["list", "get", "put", "remove", "putVersion", "putFile", "listFiles", "chooseSave", "choosePublish", "publishedId", "asidePut", "asideList"]) expect(CALLS as readonly string[], name).not.toContain(name);
    expect([SCHEME, CHANNEL, EVENTS, GLOBAL, FOLDER_NAME]).toEqual(["slide-builder", "slide-builder", "slide-builder:event", "slideBuilderDesktop", "Slide Builder"]);
    expect(CHANNEL).not.toBe(courseBuilder.CHANNEL);
    expect(EVENTS).not.toBe(courseBuilder.EVENTS);
    expect(GLOBAL).not.toBe(courseBuilder.GLOBAL);
    expect(CHUNK).toBe(courseBuilder.CHUNK);
  });

  it("refuse in plain words until the slide store is built, and make nothing on the disk", async () => {
    const root = folder(), main = bridge();
    for (const name of CALLS) {
      const told = await (main.calls[name] as (...values: unknown[]) => Promise<unknown>)("abcd1234ef").then(() => undefined, (error: Error) => error);
      expect(told, name).toBeInstanceOf(Refused);
      expect((told as Error).message, name).toBe("Slide Builder cannot do that yet.");
    }
    expect(readdirSync(root)).toEqual([]);
  });
});

describe("Course Builder's bridge", () => {
  it("has no call for a slide course", () => {
    expect(courseBuilder.CALLS.filter(name => /slide/i.test(name))).toEqual([]);
    expect(Object.keys(courseBuilder).filter(name => /slide/i.test(name))).toEqual([]);
  });
});

describe("the name and the address of a file kept with a slide course", () => {
  it("is the SHA-256 of its bytes and one of the endings a slide course takes", () => {
    for (const ending of ["webp", "jpg", "png", "avif", "mp3", "m4a", "vtt", "pdf", "docx", "xlsx", "pptx"]) expect(SLIDE_FILE.test(`${sha}.${ending}`), ending).toBe(true);
    for (const name of [`${sha}.exe`, `${sha}.mp4`, `${sha}.srt`, `${sha}.JPG`, `${sha.toUpperCase()}.jpg`, `${sha.slice(1)}.jpg`, `${sha}a.jpg`, `${sha}.jpg.exe`, `../${sha}.jpg`, `a/${sha}.jpg`, `${sha}.jpg\n`, `${sha}`, "photo.jpg", ""]) expect(SLIDE_FILE.test(name), name).toBe(false);
  });

  it("comes from the name the course keeps, and is never a place on the disk", () => {
    expect(slideFileOf(`bucket:${sha}.mp3`)).toBe(`${sha}.mp3`);
    for (const src of [`${sha}.mp3`, `bucket:../${sha}.mp3`, `bucket:${sha}.exe`, "/equity-toolkit-player/audio/one.mp3", "bucket:", "", `file:${sha}.mp3`, `bucket:${sha}.mp3/..`]) expect(slideFileOf(src), src).toBeNull();
    expect(slideKeptAddress("abcd1234ef", `${sha}.mp3`)).toBe(`/slide-kept/abcd1234ef/${sha}.mp3`);
    expect(slideKeptAddress("abcd1234ef", `${sha}.mp3`).startsWith(SLIDE_KEPT)).toBe(true);
    expect(slideChosenAddress("0123456789abcdef0123456789abcdef")).toBe(`${SLIDE_CHOSEN}0123456789abcdef0123456789abcdef`);
  });
});
