import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { crc32, deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { zip } from "@/scripts/courses/package/zip";
import { PROGRAMS, type Program } from "../../scripts/programs";
import { scratch } from "./help";

// Course Builder and Slide Builder are two programs on one computer. Each has its own install folder, its own kept
// runtime, its own shortcuts, its own data and its own courses, and neither program's scripts touch the other's.
// The one thing shared is read-only: Slide Builder's installer copies the Electron runtime Course Builder keeps, when
// it is the very file it would download. What each script does alone is tested in windows-scripts.test.ts and in
// slides-windows-scripts.test.ts, which is made from it; here the two are run on the same stand-in computer.
// As there, PowerShell 7 stands in for Windows PowerShell 5.1 where it is at hand (PWSH names it, or pwsh is on the PATH).
const windows = join(import.meta.dirname, "../../windows");
const course = PROGRAMS["course-builder"], slides = PROGRAMS["slide-builder"];
const text = (name: string) => readFileSync(join(windows, name), "utf8");
const folder = scratch();

// On Windows itself these are not run: there the scripts ask Windows, and not the environment, where a person's folders
// are, so they would install into the computer's own Programs folder, and remove from it.
const found = process.platform === "win32" ? "" : process.env.PWSH || (spawnSync("pwsh", ["-NoProfile", "-Command", "exit 0"], { stdio: "ignore" }).status === 0 ? "pwsh" : "");
const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const TOOLS = { deflate: (data: Uint8Array) => deflateRawSync(data), crc32: (data: Uint8Array) => crc32(data) };
const zipOf = (files: Record<string, string>) => zip(Object.entries(files).map(([name, data]) => ({ name, data: new TextEncoder().encode(data) })), TOOLS);

describe.skipIf(!found)("the two programs' Windows scripts on one computer, run by PowerShell 7 against a stand-in for the Electron zip", () => {
  const runtime = zipOf({ "electron.exe": "stand-in for electron.exe", "resources/default_app.asar": "the stock application", "locales/en-US.pak": "words", LICENSE: "license", version: "45.8.2" });
  const pinned = /^\$ElectronSha256 = "([0-9a-f]{64})"/m.exec(text(course.scripts[0]))![1];
  const electronVersion = /^\$ElectronVersion = "([^"]+)"/m.exec(text(course.scripts[0]))![1];
  const electronFile = `electron-v${electronVersion}-win32-x64.zip`;
  const payloadOf = (program: Program, version: string) => zipOf({
    "package.json": JSON.stringify({ name: program.key, productName: program.name, version, main: "main.cjs", electronVersion }),
    "main.cjs": `// ${program.name} ${version}`, "preload.cjs": "// preload", "icon.ico": "icon", "icon.png": "icon", "app/index.html": "<!doctype html>", "app/app.js": "// screens",
  });

  /** One computer with both programs' scripts on it. Nothing is installed yet. */
  const computer = () => {
    const root = folder(), home = join(root, "home of one person"), files = join(root, "the files");
    // Where the system says the person's local application data, their own data and their documents are.
    const local = join(home, ".local/share"), data = join(home, ".config"), documents = join(home, "Documents");
    for (const made of [local, data, documents, files]) mkdirSync(made, { recursive: true });
    for (const program of [course, slides]) {
      // Each installer as it is, but for one line: the SHA-256 it expects is the stand-in's, since the stand-in is not Electron.
      writeFileSync(join(files, program.scripts[0]), text(program.scripts[0]).replace(pinned, sha256(runtime)));
      copyFileSync(join(windows, program.scripts[1]), join(files, program.scripts[1]));
    }
    writeFileSync(join(files, "electron stand-in.zip"), runtime);
    const run = (script: string, args: string[]) => {
      const env: NodeJS.ProcessEnv = { ...process.env, HOME: home }; delete env.XDG_DATA_HOME; delete env.XDG_CONFIG_HOME;
      const done = spawnSync(found, ["-NoProfile", "-NonInteractive", "-File", join(files, script), ...args], { env, cwd: files, encoding: "utf8", timeout: 120_000 });
      return { code: done.status, said: `${done.stdout}${done.stderr}` };
    };
    const programs = join(local, "Programs");
    const payload = (program: Program, version: string) => {
      const bytes = payloadOf(program, version), path = join(files, program.payload(version));
      writeFileSync(path, bytes);
      return ["-Payload", path, "-PayloadSha256", sha256(bytes)];
    };
    return {
      root, home, files, local, data, documents, programs, run,
      runtime: join(files, "electron stand-in.zip"),
      /** Where a program is installed when no folder is named, and where it keeps its runtime. */
      at: (program: Program) => join(programs, program.name),
      kept: (program: Program) => join(programs, `${program.name} runtime`, electronFile),
      payload,
      /** Installs into the usual place, as INSTALL.txt's line does, with no shortcuts (there is no Desktop here). */
      install: (program: Program, version: string, more: string[] = []) => run(program.scripts[0], [...payload(program, version), "-NoShortcuts", ...more]),
      uninstall: (program: Program, more: string[] = []) => run(program.scripts[1], more),
    };
  };

  /**
   * Every file under a folder with what is in it, so "nothing of the other program's was touched" is checked to the
   * byte. It is asked of Programs, never of the folder above it: PowerShell 7 keeps a folder of its own there.
   */
  const everything = (root: string, only: (name: string) => boolean = () => true) => {
    const seen: Record<string, string> = {};
    const walk = (at: string, name: string) => {
      for (const entry of readdirSync(at, { withFileTypes: true })) {
        const inside = name ? `${name}/${entry.name}` : entry.name;
        if (entry.isDirectory()) { if (only(`${inside}/`)) seen[`${inside}/`] = ""; walk(join(at, entry.name), inside); }
        else if (only(inside)) seen[inside] = sha256(readFileSync(join(at, entry.name)));
      }
    };
    if (existsSync(root)) walk(root, "");
    return seen;
  };
  /** All that is a program's own under Programs: its install folder, its kept runtime, and anything left beside them in its name. */
  const own = (pc: { programs: string }, program: Program) => everything(pc.programs, name => name.startsWith(`${program.name}/`) || name.startsWith(`${program.name} `));
  const note = (target: string, program: Program) => JSON.parse(readFileSync(join(target, program.marker), "utf8")) as { application: string; version: string };

  it("Slide Builder's installer copies the runtime Course Builder keeps, checked before and after, and downloads nothing; Course Builder's is left as it is", () => {
    const pc = computer();
    const first = pc.install(course, "0.1.0", ["-Runtime", pc.runtime]);
    expect(first.code, first.said).toBe(0);
    expect(sha256(readFileSync(pc.kept(course)))).toBe(sha256(runtime));
    const theirs = own(pc, course);

    // No -Runtime, and nothing kept from last time: without Course Builder's copy this would be a download.
    const second = pc.install(slides, "0.1.0");
    expect(second.said).toContain(`The Electron ${electronVersion} runtime that Course Builder keeps on this computer was checked (SHA-256 matches) and copied. Nothing needs downloading.`);
    expect(second.said).not.toContain("Downloading");
    expect(second.said).toContain("Slide Builder 0.1.0 is installed.");
    expect(second.code, second.said).toBe(0);
    expect(readdirSync(join(pc.programs, "Slide Builder runtime"))).toEqual([electronFile]);
    expect(sha256(readFileSync(pc.kept(slides)))).toBe(sha256(runtime));
    expect(readFileSync(join(pc.at(slides), "Slide Builder.exe"), "utf8")).toBe("stand-in for electron.exe");
    expect(note(pc.at(slides), slides)).toMatchObject({ application: "Slide Builder", version: "0.1.0" });
    // Course Builder's install, and the file that was copied, are byte for byte what they were. Nothing was left beside them.
    expect(own(pc, course)).toEqual(theirs);
    expect(readdirSync(pc.programs).sort()).toEqual(["Course Builder", "Course Builder runtime", "Slide Builder", "Slide Builder runtime"]);

    // The next time, Slide Builder uses its own kept copy, whether or not Course Builder is still there.
    rmSync(pc.at(course), { recursive: true }); rmSync(join(pc.programs, "Course Builder runtime"), { recursive: true });
    const third = pc.install(slides, "0.2.0");
    expect(third.said).toContain("kept from last time was checked (SHA-256 matches). Nothing needs downloading.");
    expect(third.said).toContain("Slide Builder was updated to version 0.2.0.");
    expect(third.code, third.said).toBe(0);
  }, 240_000);

  it("a file Course Builder keeps that is not the runtime Slide Builder installs is not used, and is left exactly as it is", () => {
    const pc = computer();
    // Something else under the runtime's name: a file cut short, another version, or not Electron at all.
    mkdirSync(join(pc.programs, "Course Builder runtime"), { recursive: true });
    writeFileSync(pc.kept(course), runtime.slice(0, runtime.length - 20));
    const before = everything(pc.programs);
    const done = pc.install(slides, "0.1.0");
    // The installer went on to the download. This computer has no curl.exe, so that is where it stopped.
    expect(done.said).not.toContain("that Course Builder keeps on this computer");
    expect(done.said).toContain("curl.exe was not found on this computer, so the runtime cannot be downloaded here.");
    expect(done.said).toContain("Slide Builder was not installed.");
    expect(done.code).toBe(1);
    expect(everything(pc.programs)).toEqual(before);

    // And where Course Builder keeps nothing at all, the same.
    rmSync(join(pc.programs, "Course Builder runtime"), { recursive: true });
    const alone = pc.install(slides, "0.1.0");
    expect(alone.said).toContain("curl.exe was not found on this computer");
    expect(alone.code).toBe(1);
    expect(readdirSync(pc.programs)).toEqual([]);
    // With the file handed over, the install goes through.
    expect(pc.install(slides, "0.1.0", ["-Runtime", pc.runtime]).code).toBe(0);
  }, 240_000);

  it("installed side by side, each is updated and removed without one byte of the other changing, and nobody's courses or data are touched", () => {
    const pc = computer();
    // Courses and data of both, where each program keeps them.
    const mine: Record<string, string> = {
      "Documents/Course Builder/Courses/course-a/course.json": '{"id":"course-a"}', "Documents/Course Builder/Published/A course/index.html": "<!doctype html>",
      "Documents/Slide Builder/Slide courses/abcd1234ef/course.slides.json": '{"format":"slides"}', "Documents/Slide Builder/Published/A slide course/index.html": "<!doctype html>",
      ".config/Course Builder/settings.json": "{}", ".config/Course Builder/Courses not kept/course-a.json": "{}",
      ".config/Slide Builder/settings.json": "{}", ".config/Slide Builder/Courses not kept/abcd1234ef.json": "{}",
    };
    for (const [name, words] of Object.entries(mine)) { mkdirSync(join(pc.home, name, ".."), { recursive: true }); writeFileSync(join(pc.home, name), words); }
    const kept = () => ({ ...everything(pc.documents), ...everything(pc.data) });
    const before = kept();

    expect(pc.install(course, "0.1.0", ["-Runtime", pc.runtime]).code).toBe(0);
    expect(pc.install(slides, "0.1.0").code).toBe(0);
    expect(readdirSync(pc.programs).sort()).toEqual(["Course Builder", "Course Builder runtime", "Slide Builder", "Slide Builder runtime"]);
    let theirs = own(pc, course), ours = own(pc, slides);

    // An update of each leaves the other as it was.
    const slideUpdate = pc.install(slides, "0.2.0");
    expect(slideUpdate.said).toContain("Slide Builder was updated to version 0.2.0.");
    expect(slideUpdate.code, slideUpdate.said).toBe(0);
    expect(own(pc, course)).toEqual(theirs);
    ours = own(pc, slides);
    const courseUpdate = pc.install(course, "0.2.0");
    expect(courseUpdate.said).toContain("Course Builder was updated to version 0.2.0.");
    expect(courseUpdate.code, courseUpdate.said).toBe(0);
    expect(own(pc, slides)).toEqual(ours);
    expect(note(pc.at(slides), slides).version).toBe("0.2.0");
    expect(note(pc.at(course), course).version).toBe("0.2.0");
    theirs = own(pc, course);

    // Removing Slide Builder leaves Course Builder whole, with its runtime.
    const slidesGone = pc.uninstall(slides);
    expect(slidesGone.said).toContain("Slide Builder was removed.");
    expect(slidesGone.said).toContain("It holds a copy of a course that could not be kept when Slide Builder last closed");
    expect(slidesGone.code, slidesGone.said).toBe(0);
    expect(readdirSync(pc.programs).sort()).toEqual(["Course Builder", "Course Builder runtime"]);
    expect(own(pc, course)).toEqual(theirs);

    // And the other way: with both installed again, removing Course Builder leaves Slide Builder whole, with its runtime.
    expect(pc.install(slides, "0.2.0").code).toBe(0);
    ours = own(pc, slides);
    const courseGone = pc.uninstall(course);
    expect(courseGone.said).toContain("Course Builder was removed.");
    expect(courseGone.code, courseGone.said).toBe(0);
    expect(readdirSync(pc.programs).sort()).toEqual(["Slide Builder", "Slide Builder runtime"]);
    expect(own(pc, slides)).toEqual(ours);
    expect(pc.uninstall(slides).code).toBe(0);
    expect(readdirSync(pc.programs)).toEqual([]);

    expect(kept()).toEqual(before);
  }, 480_000);

  it("Slide Builder's scripts refuse a folder named for Course Builder, installed or not, and change nothing in it or beside it", () => {
    const pc = computer();
    expect(pc.install(course, "0.1.0", ["-Runtime", pc.runtime]).code).toBe(0);
    const before = everything(pc.programs);
    const refused = (done: { code: number | null; said: string }, words: string, last: string) => {
      expect(done.said).toContain(words);
      expect(done.said).toContain(last);
      expect(done.code, done.said).toBe(1);
      expect(everything(pc.programs)).toEqual(before);
    };
    for (const name of ["Course Builder", "course builder", "Course Builder runtime", "Course Builder old 0123abcd"]) {
      const into = join(pc.programs, name);
      refused(pc.install(slides, "0.1.0", ["-InstallTo", into, "-Runtime", pc.runtime]), "that name is Course Builder's, and Course Builder is another program.", "Slide Builder was not installed.");
      refused(pc.uninstall(slides, ["-InstallTo", into]), "is Course Builder's by its name, and Course Builder is another program: its own uninstall script removes it. Nothing was removed.", "Slide Builder was not removed, or not all of it.");
    }
    // The same where Course Builder's own folder is gone and only the runtime it kept is left: that file is not Slide Builder's to remove.
    rmSync(pc.at(course), { recursive: true });
    const left = everything(pc.programs);
    const gone = pc.uninstall(slides, ["-InstallTo", pc.at(course)]);
    expect(gone.code).toBe(1);
    expect(everything(pc.programs)).toEqual(left);
    expect(existsSync(pc.kept(course))).toBe(true);
    // A folder that only has "Course Builder" somewhere else in its name is an ordinary folder.
    const done = pc.install(slides, "0.1.0", ["-InstallTo", join(pc.programs, "My Course Builder tools"), "-Runtime", pc.runtime]);
    expect(done.code, done.said).toBe(0);
  }, 480_000);

  it("Course Builder's scripts, which are as they were, refuse Slide Builder's install folder too, and change nothing in it", () => {
    const pc = computer();
    expect(pc.install(slides, "0.1.0", ["-Runtime", pc.runtime]).code).toBe(0);
    const before = everything(pc.programs);
    const installed = pc.install(course, "0.1.0", ["-InstallTo", pc.at(slides), "-Runtime", pc.runtime]);
    expect(installed.said).toContain("already holds something that is not Course Builder. Choose another folder with -InstallTo. Nothing was changed.");
    expect(installed.code).toBe(1);
    expect(everything(pc.programs)).toEqual(before);
    const removed = pc.uninstall(course, ["-InstallTo", pc.at(slides)]);
    expect(removed.said).toContain("does not look like a Course Builder install");
    expect(removed.said).toContain("Nothing was removed.");
    expect(removed.code).toBe(1);
    expect(everything(pc.programs)).toEqual(before);
  }, 240_000);

  it("neither installer installs the other program's payload", () => {
    const pc = computer();
    const wrongForSlides = pc.run(slides.scripts[0], [...pc.payload(course, "0.1.0"), "-NoShortcuts", "-Runtime", pc.runtime]);
    expect(wrongForSlides.said).toContain('The payload is not Slide Builder (it calls itself "Course Builder"). Nothing was changed.');
    expect(wrongForSlides.said).toContain("Slide Builder was not installed.");
    expect(wrongForSlides.code).toBe(1);
    const wrongForCourse = pc.run(course.scripts[0], [...pc.payload(slides, "0.1.0"), "-NoShortcuts", "-Runtime", pc.runtime]);
    expect(wrongForCourse.said).toContain('The payload is not Course Builder (it calls itself "Slide Builder"). Nothing was changed.');
    expect(wrongForCourse.said).toContain("Course Builder was not installed.");
    expect(wrongForCourse.code).toBe(1);
    // Neither program is there, and no unfinished folder was left: only the runtime each installer was handed, kept for next time.
    expect(readdirSync(pc.programs).sort()).toEqual(["Course Builder runtime", "Slide Builder runtime"]);
  }, 240_000);

  it("a folder named Slide courses in the install folder stops an update and a removal, as Courses and Published do", () => {
    const pc = computer();
    const target = join(pc.home, "Local Apps", "Slide Builder");
    expect(pc.install(slides, "0.1.0", ["-InstallTo", target, "-Runtime", pc.runtime]).code).toBe(0);
    mkdirSync(join(target, "Slide courses", "abcd1234ef"), { recursive: true });
    writeFileSync(join(target, "Slide courses", "abcd1234ef", "course.slides.json"), '{"format":"slides"}');
    const before = everything(join(pc.home, "Local Apps"));
    const update = pc.install(slides, "0.2.0", ["-InstallTo", target]);
    expect(update.said).toContain(`holds courses: ${join(target, "Slide courses")}.`);
    expect(update.said).toContain("Your courses are still there, exactly as they were.");
    expect(update.said).toContain('(for example into "Slide Builder" in your Documents folder), or choose another folder with -InstallTo.');
    expect(update.said).toContain("Slide Builder was not installed.");
    expect(update.code).toBe(1);
    expect(everything(join(pc.home, "Local Apps"))).toEqual(before);
    const removal = pc.uninstall(slides, ["-InstallTo", target]);
    expect(removal.said).toContain(`holds courses: ${join(target, "Slide courses")}.`);
    expect(removal.said).toContain("Nothing was removed.");
    expect(removal.code).toBe(1);
    expect(everything(join(pc.home, "Local Apps"))).toEqual(before);
    // Course Builder's own scripts know nothing of that folder's name: it is Slide Builder's to guard, and it does.
    expect(text(course.scripts[0])).not.toContain("Slide courses");
  }, 240_000);

  it.skipIf(process.platform !== "linux")("each program's scripts stop only while that program is open: the other one being open stops nothing", async () => {
    const pc = computer();
    /** A program that goes by this name, as the installed one does on Windows. */
    const open = (name: string) => {
      const at = join(pc.root, name);
      copyFileSync("/bin/sleep", at);
      spawnSync("chmod", ["+x", at]);
      return spawn(at, ["120"], { stdio: "ignore" });
    };
    const courseBuilder = open("Course Builder");
    try {
      await new Promise(resolve => setTimeout(resolve, 300));
      const installed = pc.install(slides, "0.1.0", ["-Runtime", pc.runtime]);
      expect(installed.said).toContain("Slide Builder 0.1.0 is installed.");
      expect(installed.code, installed.said).toBe(0);
      const removed = pc.uninstall(slides);
      expect(removed.said).toContain("Slide Builder was removed.");
      expect(removed.code, removed.said).toBe(0);
    } finally {
      courseBuilder.kill("SIGKILL");
    }
    const slideBuilder = open("Slide Builder");
    try {
      await new Promise(resolve => setTimeout(resolve, 300));
      const installed = pc.install(course, "0.1.0", ["-Runtime", pc.runtime]);
      expect(installed.said).toContain("Course Builder 0.1.0 is installed.");
      expect(installed.code, installed.said).toBe(0);
      // Slide Builder's own installer does stop: it is the one that is open.
      const stopped = pc.install(slides, "0.1.0", ["-Runtime", pc.runtime]);
      expect(stopped.said).toContain("Slide Builder is open. Close it, then run this again. Nothing was changed.");
      expect(stopped.code).toBe(1);
      const removed = pc.uninstall(course);
      expect(removed.said).toContain("Course Builder was removed.");
      expect(removed.code, removed.said).toBe(0);
    } finally {
      slideBuilder.kill("SIGKILL");
    }
  }, 240_000);
});
