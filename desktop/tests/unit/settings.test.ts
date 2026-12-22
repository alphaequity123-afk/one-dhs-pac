import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readSettings, settingsFile } from "../../main/settings";
import { scratch } from "./help";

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
