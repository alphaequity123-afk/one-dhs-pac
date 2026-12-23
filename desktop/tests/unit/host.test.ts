import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { pieces, plain } from "../../renderer/host";
import { CHUNK, FULL } from "../../shared/bridge";
import { heldOnce, scratch } from "./help";
import { joined } from "./joined";

// The builder's host in the desktop application: what the page does with the bridge.
const folder = scratch();
const joinedBytes = (parts: Uint8Array[]) => { const all = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0)); let at = 0; for (const part of parts) { all.set(part, at); at += part.length; } return all; };

describe("a file sent to the main process in pieces", () => {
  it("is the same bytes put together again, with no letter cut in two", () => {
    const words = `Meeting “a new colleague” ${"😀é".repeat(50)} end`;
    for (const size of [9, 10, 11, 16, 64, 4096]) {
      const parts = [...pieces(words, size)];
      for (const part of parts) expect(part.length).toBeLessThanOrEqual(size);
      expect(new TextDecoder("utf-8", { fatal: true }).decode(joinedBytes(parts))).toBe(words);
      // Every piece is whole words on its own: none ends half-way through a character.
      for (const part of parts) expect(() => new TextDecoder("utf-8", { fatal: true }).decode(part)).not.toThrow();
    }
  });

  it("takes words in several parts, and bytes larger than one piece", () => {
    const big = new Uint8Array(25).map((_, n) => n);
    const parts = [...pieces(big, 10)];
    expect(parts.map(part => part.length)).toEqual([10, 10, 5]);
    expect([...joinedBytes(parts)]).toEqual([...big]);
    expect([...joinedBytes([...pieces(["ab", "cd"], 10)])]).toEqual([97, 98, 99, 100]);
    expect([...pieces("", 10)]).toEqual([]);
    expect(CHUNK).toBe(4 * 1024 * 1024);
  });
});

describe("what the page is told when the main process refuses", () => {
  it("is the refusal's own words, without what the bridge puts in front", () => {
    expect(plain(new Error("Error invoking remote method 'course-builder:put': Refused: Another program is holding one of the course's files.")).message).toBe("Another program is holding one of the course's files.");
    expect(plain(new Error("Error invoking remote method 'course-builder:put': Error: EACCES: permission denied, open 'C:\\Users\\someone\\x'")).message).toBe("Course Builder could not reach the courses folder. Try again.");
    expect(plain("nothing useful").message).toBe("Course Builder could not reach the courses folder. Try again.");
  });

  it("names a full disk as the builder expects, so it says what it always says about room", () => {
    const told = plain(new Error(`Error invoking remote method 'course-builder:put': Refused: ${FULL}`));
    expect(told.name).toBe("QuotaExceededError");
    expect(/quota/i.test(`${told.name} ${told.message}`)).toBe(true);
  });
});

describe("the host the builder is given", () => {
  it("opens the courses folder as a store that keeps every course and its files", async () => {
    const link = joined(folder());
    const opened = await link.host.open();
    expect(opened.mode).toBe("kept");
    // A folder that had to be made is said, with where it is; opening it again says nothing.
    expect(opened.message).toBe(`Your courses are kept in a new folder: ${link.place().path}`);
    expect((await joined(link.place().path).host.open()).message).toBe("");
    expect([opened.store.capacity, opened.store.keepsFiles]).toEqual([Infinity, true]);
    expect(link.host.preview).toBe("/preview.html");
  });

  it("reads the Toolkit course and the player's files from the application's own folder", async () => {
    const root = folder(), app = join(root, "app");
    mkdirSync(join(app, "equity-toolkit-player"), { recursive: true });
    writeFileSync(join(app, "toolkit-course.json"), JSON.stringify({ course: { title: "The Toolkit" } }));
    const link = joined(root, { app });
    expect(await link.host.toolkitCourse()).toEqual({ course: { title: "The Toolkit" } });
    await expect(joined(root).host.toolkitCourse()).rejects.toThrow();
  });

  it("writes a large file a piece at a time, and puts it in place only when every piece is written", async () => {
    const root = folder(), out = folder(), link = joined(root);
    link.answers.save = join(out, "large.course.json");
    const large = "x".repeat(CHUNK + 1000);
    const calls: string[] = [];
    for (const name of ["writeBegin", "writeChunk", "writeEnd"] as const) {
      const real = link.page[name] as (...args: unknown[]) => Promise<unknown>;
      (link.page as unknown as Record<string, unknown>)[name] = async (...args: unknown[]) => { calls.push(`${name}${name === "writeChunk" ? ` (file there: ${readdirSync(out).includes("large.course.json")})` : ""}`); return real(...args); };
    }
    await link.host.save("large.course.json", "application/json", async () => large);
    expect(calls).toEqual(["writeBegin", "writeChunk (file there: false)", "writeChunk (file there: false)", "writeChunk (file there: false)", "writeChunk (file there: false)", "writeEnd"]);
    expect(readFileSync(join(out, "large.course.json"), "utf8")).toBe(large);
  });

  it("calls a save off when a piece fails, leaving no half-written file", async () => {
    const root = folder(), out = folder(), link = joined(root);
    link.answers.save = join(out, "meeting.course.json");
    const real = link.page.writeChunk;
    let sent = 0;
    link.page.writeChunk = async (writer, bytes) => { if (++sent === 2) throw new Error("Error invoking remote method 'course-builder:writeChunk': Refused: meeting.course.json could not be written. The disk may be full, or the folder may no longer be there."); return real(writer, bytes); };
    await expect(link.host.save("meeting.course.json", "application/json", () => ["one", "two", "three"])).rejects.toThrow("meeting.course.json could not be written. The disk may be full, or the folder may no longer be there.");
    expect(readdirSync(out)).toEqual([]);
  });

  it("passes on what the menu asks for, and lets the window close once the open course is kept", async () => {
    const root = folder(), link = joined(root);
    writeFileSync(join(root, "chosen.course.json"), '{"course":{"title":"Chosen"}}');
    const heard: string[] = [];
    let kept: (kept: boolean) => void = () => undefined;
    const stop = link.host.listen({
      newCourse: () => heard.push("new"), whereKept: () => heard.push("where"), about: () => heard.push("about"), said: words => heard.push(`said ${words}`),
      courseFile: file => { void file.text().then(text => heard.push(`file ${file.name} ${file.type} ${text}`)); },
      closing: () => new Promise<boolean>(done => { heard.push("closing"); kept = done; }),
    });
    link.send({ type: "new-course" });
    link.send({ type: "where-kept" });
    link.send({ type: "about" });
    link.chosen.set("0123456789abcdef0123456789abcdef", { path: join(root, "chosen.course.json"), name: "chosen.course.json" });
    link.send({ type: "course-file", token: "0123456789abcdef0123456789abcdef", name: "chosen.course.json" });
    await expect.poll(() => heard.length).toBe(4);
    expect(heard).toEqual(["new", "where", "about", 'file chosen.course.json application/json {"course":{"title":"Chosen"}}']);
    // The chosen file was handed over once.
    await expect(link.read("/chosen/0123456789abcdef0123456789abcdef")).rejects.toThrow("404");
    link.send({ type: "closing" });
    expect(heard.at(-1)).toBe("closing");
    expect(link.closed()).toBe(0);
    kept(true);
    await expect.poll(() => link.closed()).toBe(1);
    expect(link.held()).toBe(0);
    stop();
    link.send({ type: "about" });
    expect(heard.filter(word => word === "about")).toHaveLength(1);
  });

  const quiet = { newCourse() { /* not used */ }, whereKept() { /* not used */ }, about() { /* not used */ }, courseFile() { /* not used */ }, said() { /* not used */ } };

  it("never lets the window close on a course that could not be kept: it is held open, and the builder asks", async () => {
    // The builder answers that the open course is not kept.
    const link = joined(folder());
    link.host.listen({ ...quiet, closing: async () => false });
    link.send({ type: "closing" });
    await expect.poll(() => link.held()).toBe(1);
    expect(link.closed()).toBe(0);
    // Keeping it threw: that is not kept either.
    const failing = joined(folder());
    failing.host.listen({ ...quiet, closing: async () => { throw new Error("could not be kept"); } });
    failing.send({ type: "closing" });
    await expect.poll(() => failing.held()).toBe(1);
    expect(failing.closed()).toBe(0);
    // The person then chooses to close without the changes: only that closes the window.
    await failing.host.closeNow!();
    expect(failing.closed()).toBe(1);
  });

  it("says so on the page when a course file chosen from the menu cannot be read, and when the menu's own command fails", async () => {
    const link = joined(folder());
    const heard: string[] = [];
    link.host.listen({ ...quiet, said: words => heard.push(words), courseFile: () => heard.push("opened"), closing: async () => true });
    // The token names nothing: the file cannot be read.
    link.send({ type: "course-file", token: "ffffffffffffffffffffffffffffffff", name: "Gone.course.json" });
    await expect.poll(() => heard).toEqual(["Gone.course.json could not be read. Choose it again."]);
    link.send({ type: "said", words: "The courses folder could not be opened." });
    expect(heard.at(-1)).toBe("The courses folder could not be opened.");
  });

  it("sets a course that could not be kept aside in the application's own data, lists it, and clears it", async () => {
    const root = folder(), aside = join(folder(), "Courses not kept"), link = joined(root, { aside });
    expect(await link.host.aside!.list()).toEqual([]);
    await link.host.aside!.put("course-a", '{"format":"course-builder","version":2,"id":"course-a","course":{"title":"Not kept"}}');
    // It is a file in the application's own data, away from the courses folder.
    expect(readdirSync(aside)).toEqual(["course-a.json"]);
    expect(existsSync(join(root, "Courses", "course-a"))).toBe(false);
    expect(await link.host.aside!.list()).toEqual([{ id: "course-a", text: '{"format":"course-builder","version":2,"id":"course-a","course":{"title":"Not kept"}}' }]);
    // Only a course's id names one: nothing is written or removed anywhere else.
    await expect(link.host.aside!.put("../outside", "{}")).rejects.toThrow();
    await expect(link.host.aside!.clear("../outside")).rejects.toThrow();
    writeFileSync(join(aside, "Someone's notes.txt"), "x");
    expect((await link.host.aside!.list()).map(item => item.id)).toEqual(["course-a"]);
    await link.host.aside!.clear("course-a");
    expect(readdirSync(aside)).toEqual(["Someone's notes.txt"]);
    // Without a place to set courses aside, there is none: it is refused, never written into the courses folder.
    await expect(joined(folder()).host.aside!.put("course-a", "{}")).rejects.toThrow();
  });

  it("sets courses aside and clears them in the order it is asked, on a disk that keeps the first of them waiting", async () => {
    const slow = heldOnce("course-a.json"), aside = join(folder(), "Courses not kept"), { host } = joined(folder(), { aside, fs: slow.fs });
    /** Sets a course aside that has to wait for its place, and asks for more while it waits. */
    const meanwhile = async (more: () => Promise<unknown>) => { const waits = slow.hold(), put = host.aside!.put("course-a", '"one"'); await waits; await Promise.all([more(), put]); };
    await meanwhile(() => host.aside!.clear("course-a"));
    expect(await host.aside!.list()).toEqual([]);
    await meanwhile(() => Promise.all(['"two"', '"three"'].map(text => host.aside!.put("course-a", text))));
    expect(await host.aside!.list()).toEqual([{ id: "course-a", text: '"three"' }]);
  });
});
