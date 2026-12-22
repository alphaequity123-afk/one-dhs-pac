import { existsSync, readdirSync, readFileSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { disk, polite, readJson, sweep, writeAtomic, writer } from "../../main/atomic";
import { failure, filesWith, NO_WAITS, scratch } from "./help";

// Every file the application writes is written whole to a file beside it and then put in place in one step, so a
// stop at any moment leaves either the file as it was or the file as it is now: never half of one.
const folder = scratch();

describe("a file written in one step", () => {
  it("is written beside the real file, flushed to the disk, and only then put in place", async () => {
    const at = join(folder(), "course.json"), steps: string[] = [];
    writeFileSync(at, "the last good copy");
    const fs = filesWith({
      open: async (path, flags) => {
        const handle = await disk.open(path, flags);
        steps.push(`open ${String(path).endsWith(".tmp") ? "temp" : "real"} ${flags}`);
        const sync = handle.sync.bind(handle);
        handle.sync = async () => { steps.push(`flush (real file still reads: ${readFileSync(at, "utf8")})`); await sync(); };
        return handle;
      },
      rename: async (from, to) => { steps.push(`rename ${String(from).endsWith(".tmp") ? "temp" : "?"} -> ${String(to) === at ? "real" : "?"}`); await disk.rename(from, to); },
    });
    await writeAtomic(at, "the new copy", fs);
    expect(steps.slice(0, 3)).toEqual(["open temp wx", "flush (real file still reads: the last good copy)", "rename temp -> real"]);
    expect(readFileSync(at, "utf8")).toBe("the new copy");
    expect(readdirSync(join(at, ".."))).toEqual(["course.json"]);
  });

  it("makes the folder it belongs in, and takes words and bytes in parts", async () => {
    const at = join(folder(), "Courses", "course-a", "files", "notes.txt");
    await writeAtomic(at, ["Meeting ", new TextEncoder().encode("notes"), "\n"]);
    expect(readFileSync(at, "utf8")).toBe("Meeting notes\n");
  });

  it("keeps the last good copy when the computer stops before the new one is in place", async () => {
    const at = join(folder(), "course.json");
    await writeAtomic(at, JSON.stringify({ title: "As it was kept" }));
    // The power goes after the new words are written and before the rename: the rename never happens.
    const stopped = filesWith({ rename: async () => { throw failure("EIO"); } });
    await expect(writeAtomic(at, JSON.stringify({ title: "Half-kept" }), stopped, NO_WAITS)).rejects.toThrow();
    expect(await readJson(at)).toEqual({ title: "As it was kept" });
  });

  it("keeps the last good copy when the disk fills part-way through the new one", async () => {
    const at = join(folder(), "course.json");
    await writeAtomic(at, "As it was kept");
    const full = filesWith({
      open: async (path, flags) => {
        const handle = await disk.open(path, flags);
        handle.write = (async () => { throw failure("ENOSPC"); }) as typeof handle.write;
        return handle;
      },
    });
    await expect(writeAtomic(at, "x".repeat(100_000), full, NO_WAITS)).rejects.toThrow(/ENOSPC/);
    expect(readFileSync(at, "utf8")).toBe("As it was kept");
    // The unfinished file is taken away at once when the write itself fails.
    expect(readdirSync(join(at, ".."))).toEqual(["course.json"]);
  });

  it("leaves nothing behind when a write is called off", async () => {
    const at = join(folder(), "meeting-web.zip");
    const out = await writer(at);
    await out.write(new Uint8Array(1000));
    expect(out.written).toBe(1000);
    await out.cancel();
    expect(existsSync(at)).toBe(false);
    expect(readdirSync(join(at, ".."))).toEqual([]);
  });

  it("never writes through a temp file another write is using", async () => {
    const at = join(folder(), "course.json");
    // Twenty writes at once, each with its own temp file: the file is always one whole copy.
    await Promise.all(Array.from({ length: 20 }, (_, n) => writeAtomic(at, JSON.stringify({ n, words: "w".repeat(20_000) }))));
    const kept = JSON.parse(readFileSync(at, "utf8")) as { n: number; words: string };
    expect(kept.words).toHaveLength(20_000);
    expect(readdirSync(join(at, ".."))).toEqual(["course.json"]);
  });
});

describe("a file another program holds for a moment", () => {
  it("is tried again, politely, until it is free", async () => {
    const at = join(folder(), "course.json");
    await writeAtomic(at, "before");
    let held = 3;
    // A sync program or a virus checker has the file open: Windows answers EBUSY or EPERM for a moment.
    const fs = filesWith({ rename: async (from, to) => { if (held-- > 0) throw failure(held % 2 ? "EBUSY" : "EPERM"); await disk.rename(from, to); } });
    await writeAtomic(at, "after", fs, [0, 0, 0, 0]);
    expect(readFileSync(at, "utf8")).toBe("after");
  });

  it("gives up after its tries, with the last good copy in place and no temp file left", async () => {
    const at = join(folder(), "course.json");
    await writeAtomic(at, "before");
    let tries = 0;
    const fs = filesWith({ rename: async () => { tries++; throw failure("EBUSY"); } });
    await expect(writeAtomic(at, "after", fs, NO_WAITS)).rejects.toThrow(/EBUSY/);
    expect(tries).toBe(NO_WAITS.length + 1);
    expect(readFileSync(at, "utf8")).toBe("before");
    expect(readdirSync(join(at, ".."))).toEqual(["course.json"]);
  });

  it("does not try again when the failure is not a passing one", async () => {
    let tries = 0;
    await expect(polite(async () => { tries++; throw failure("ENOENT"); }, NO_WAITS)).rejects.toThrow(/ENOENT/);
    expect(tries).toBe(1);
  });
});

describe("what a stopped run leaves behind", () => {
  it("is cleared away once it is old, and never while it may still be being written", async () => {
    const root = folder();
    await writeAtomic(join(root, "course.json"), "kept");
    writeFileSync(join(root, "course.json.0123456789ab.tmp"), "half a course");
    writeFileSync(join(root, "course.json.ba9876543210.tmp"), "being written now");
    const old = (Date.now() - 60 * 60 * 1000) / 1000;
    utimesSync(join(root, "course.json.0123456789ab.tmp"), old, old);
    expect(await sweep(root)).toBe(1);
    expect(readdirSync(root).sort()).toEqual(["course.json", "course.json.ba9876543210.tmp"]);
    expect(readFileSync(join(root, "course.json"), "utf8")).toBe("kept");
  });

  it("reads a file that is not there, or is not what it should be, as nothing", async () => {
    const root = folder();
    expect(await readJson(join(root, "none.json"))).toBeUndefined();
    writeFileSync(join(root, "broken.json"), '{"title": "cut off');
    expect(await readJson(join(root, "broken.json"))).toBeUndefined();
  });
});
