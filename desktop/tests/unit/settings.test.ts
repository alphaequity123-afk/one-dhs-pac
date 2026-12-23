import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { disk } from "../../main/atomic";
import { readSettings, settingsFile } from "../../main/settings";
import { failure, filesWith, scratch } from "./help";

// What the application remembers between runs: where courses are kept, the window's size and place, the text size.
const folder = scratch();

describe("what the application remembers", () => {
  it("is kept in one small file, written whole each time", async () => {
    const root = folder(), settings = settingsFile(root);
    expect(await settings.load()).toEqual({});
    await settings.set({ window: { x: 10, y: 20, width: 1200, height: 800 } });
    await settings.set({ zoom: 1.5 });
    await settings.set({ coursesFolder: "/courses/kept/here" });
    expect(JSON.parse(readFileSync(join(root, "settings.json"), "utf8"))).toEqual({ window: { x: 10, y: 20, width: 1200, height: 800 }, zoom: 1.5, coursesFolder: "/courses/kept/here" });
    expect(readdirSync(root)).toEqual(["settings.json"]);
    expect(await settingsFile(root).load()).toEqual(settings.get());
    // Back to the usual folder: the entry is dropped, not left empty.
    await settings.set({ coursesFolder: undefined });
    expect(await settingsFile(root).load()).toEqual({ window: { x: 10, y: 20, width: 1200, height: 800 }, zoom: 1.5 });
  });

  it("keeps the last change when many are made at once", async () => {
    const root = folder(), settings = settingsFile(root);
    await Promise.all(Array.from({ length: 20 }, (_, n) => settings.set({ window: { width: 800 + n, height: 600 } })));
    expect((await settingsFile(root).load()).window).toEqual({ width: 819, height: 600 });
  });

  it("clears, at a start, the unfinished settings files an earlier run left in its own data folder, and no other file", async () => {
    const root = folder();
    writeFileSync(join(root, "settings.json"), JSON.stringify({ zoom: 1.25 }));
    // What a run leaves when it ends in the middle of writing its settings: names only this application's writer makes.
    for (const left of ["settings.json.414e8ea1807d.tmp", "settings.json.0123456789ab.tmp"]) writeFileSync(join(root, left), '{ "zoom": 2');
    // Everything else in the folder is the browser engine's or somebody else's, whatever it is called. (The one in
    // capitals has digits of its own: to Windows a name in capitals is the same name.)
    const others = ["Preferences", "other.json.414e8ea1807d.tmp", "settings.json.ABCDEF012345.tmp", "settings.json.414e8ea1807.tmp", "settings.json.414e8ea1807d.tmp.bak", "settings.json.tmp", "x-settings.json.414e8ea1807d.tmp"];
    for (const other of others) writeFileSync(join(root, other), `kept: ${other}`);
    mkdirSync(join(root, "settings.json.aaaaaaaaaaaa.tmp"));
    writeFileSync(join(root, "settings.json.aaaaaaaaaaaa.tmp", "inside.txt"), "kept");
    expect(await settingsFile(root).load()).toEqual({ zoom: 1.25 });
    expect(readdirSync(root).sort()).toEqual([...others, "settings.json", "settings.json.aaaaaaaaaaaa.tmp"].sort());
    for (const other of others) expect(readFileSync(join(root, other), "utf8")).toBe(`kept: ${other}`);
    expect(readFileSync(join(root, "settings.json.aaaaaaaaaaaa.tmp", "inside.txt"), "utf8")).toBe("kept");
    expect(JSON.parse(readFileSync(join(root, "settings.json"), "utf8"))).toEqual({ zoom: 1.25 });
  });

  it("starts all the same when a leftover cannot be removed, and removes it at a later start", async () => {
    const root = folder();
    writeFileSync(join(root, "settings.json"), JSON.stringify({ zoom: 1.25 }));
    writeFileSync(join(root, "settings.json.414e8ea1807d.tmp"), "{");
    const held = filesWith({ unlink: async () => { throw failure("EBUSY"); } });
    expect(await settingsFile(root, held).load()).toEqual({ zoom: 1.25 });
    expect(readdirSync(root).sort()).toEqual(["settings.json", "settings.json.414e8ea1807d.tmp"]);
    expect(await settingsFile(root).load()).toEqual({ zoom: 1.25 });
    expect(readdirSync(root)).toEqual(["settings.json"]);
    // A data folder that is not there yet is not an error either.
    expect(await settingsFile(join(root, "not made yet")).load()).toEqual({});
  });

  it("can be waited for before the application ends, so a change being written is whole and nothing unfinished is left", async () => {
    const root = folder(), settings = settingsFile(root);
    await settings.load();
    // As when a window closes: the change is asked for and nobody waits for it there.
    void settings.set({ window: { width: 900, height: 700 } });
    void settings.set({ zoom: 1.1 });
    await settings.settled();
    expect(JSON.parse(readFileSync(join(root, "settings.json"), "utf8"))).toEqual({ window: { width: 900, height: 700 }, zoom: 1.1 });
    expect(readdirSync(root)).toEqual(["settings.json"]);
    // A change asked for while it waits is waited for too.
    void settings.set({ zoom: 1.2 }).then(() => settings.set({ zoom: 1.3 }));
    await settings.settled();
    expect([settings.get().zoom, JSON.parse(readFileSync(join(root, "settings.json"), "utf8")).zoom]).toEqual([1.3, 1.3]);
    // A write that fails does not hold the application open for ever, and leaves nothing unfinished.
    let fail = true;
    const failing = settingsFile(root, filesWith({ rename: async (from, to) => { if (fail) throw failure("EIO"); await disk.rename(from, to); } }));
    await failing.load();
    void failing.set({ zoom: 2 }).catch(() => undefined);
    await failing.settled();
    fail = false;
    expect([failing.get().zoom, readdirSync(root)]).toEqual([1.3, ["settings.json"]]);
    // Reading again waits for a change being written, so it never takes that change's own unfinished file for a leftover.
    const kept = failing.set({ zoom: 1.75 });
    expect(await failing.load()).toEqual({ window: { width: 900, height: 700 }, zoom: 1.75 });
    await kept;
  });

  it("starts afresh when the file is damaged or holds something unexpected", async () => {
    const root = folder();
    writeFileSync(join(root, "settings.json"), '{"window": {"width": 12');
    expect(await settingsFile(root).load()).toEqual({});
    expect(readSettings(null)).toEqual({});
    expect(readSettings([1, 2])).toEqual({});
    expect(readSettings({ coursesFolder: 5, window: "big", zoom: "large" })).toEqual({});
    expect(readSettings({ coursesFolder: "a\0b" })).toEqual({});
    expect(readSettings({ window: { width: 10, height: 10 } })).toEqual({});
    expect(readSettings({ window: { width: 1e9, height: 800 } })).toEqual({});
    expect(readSettings({ window: { width: 1000.4, height: 700.6, x: 5 } })).toEqual({ window: { width: 1000, height: 701 } });
    expect(readSettings({ window: { width: 1000, height: 700, x: -100, y: 30, maximized: true, more: 1 } })).toEqual({ window: { width: 1000, height: 700, x: -100, y: 30, maximized: true } });
    expect(readSettings({ zoom: 99 })).toEqual({});
    expect(readSettings({ zoom: 2, other: true })).toEqual({ zoom: 2 });
  });
});
