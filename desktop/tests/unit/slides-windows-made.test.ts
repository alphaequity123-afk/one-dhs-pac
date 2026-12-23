import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { installWords } from "../../scripts/install-text";
import { PROGRAMS, type Program } from "../../scripts/programs";
import { installText, made, remake, withoutSelfCheck } from "../../scripts/windows-made";

// Slide Builder's two Windows scripts, and the test that runs them, are not written by hand: they are made from Course
// Builder's (desktop/scripts/windows-made.ts lists every change; node desktop/scripts/windows-scripts.mjs writes
// them). So a fix to Course Builder's installer reaches Slide Builder's the next time they are made, and this test
// fails until they are.
const desktop = join(import.meta.dirname, "../..");
const read = (name: string) => readFileSync(join(desktop, name), "utf8");
const course = PROGRAMS["course-builder"], slides = PROGRAMS["slide-builder"];
const [INSTALL, UNINSTALL] = slides.scripts.map(name => `windows/${name}`);

describe("Slide Builder's Windows scripts, made from Course Builder's", () => {
  it("are exactly what Course Builder's make now: after a change there, node desktop/scripts/windows-scripts.mjs makes them again", () => {
    const files = made();
    expect(Object.keys(files).sort()).toEqual([INSTALL, UNINSTALL, "tests/unit/slides-windows-scripts.test.ts"].sort());
    for (const [name, text] of Object.entries(files)) expect(existsSync(join(desktop, name)) ? read(name) : "(not written)", name).toBe(text);
  });

  it("a change that finds nothing to change stops the making, and so does one that finds more places than it was written for", () => {
    expect(remake("one two one", [{ what: "the first word", from: "one", to: "1", every: true }], "a file")).toBe("1 two 1");
    expect(remake("one two", [{ what: "the second word", from: "two", to: "2" }], "a file")).toBe("one 2");
    expect(() => remake("one two", [{ what: "a word that is gone", from: "three", to: "3" }], "a file")).toThrow('a file: nothing to change for "a word that is gone".');
    expect(() => remake("one two", [{ what: "a word that is gone", from: "three", to: "3", every: true }], "a file")).toThrow('a file: nothing to change for "a word that is gone".');
    expect(() => remake("one two one", [{ what: "the first word", from: "one", to: "1" }], "a file")).toThrow('a file: 2 places to change for "the first word", where one was expected.');
    // Changes are made in the order they are written, each on what the ones before it left.
    expect(remake("Course Builder", [{ what: "the name", from: "Course", to: "Slide" }, { what: "its end", from: "Slide Builder", to: "Slide Builder." }], "a file")).toBe("Slide Builder.");
  });

  it("leave Course Builder's own scripts as they were: those name no other program", () => {
    for (const name of course.scripts) expect(read(`windows/${name}`), name).not.toMatch(/slide/i);
  });

  it("carry Slide Builder's own names: the program, its file, its marker, and the folders its courses are kept in", () => {
    const install = read(INSTALL), uninstall = read(UNINSTALL);
    for (const script of [install, uninstall]) {
      expect(script).toContain('$AppName = "Slide Builder"');
      expect(script).toContain(`$InstallMarker = "${slides.marker}"`);
      expect(script).toContain('$BuildingMarker = "slide-builder-installing.txt"');
      expect(script).toContain(`foreach ($name in @(${slides.courseFolders.map(name => `"${name}"`).join(", ")})) {`);
      expect(script).not.toMatch(/course-builder/i);
    }
    expect(install).toContain('$ExeName = "Slide Builder.exe"');
    expect(install).toContain('"npm run slide-builder:package"');
    expect(install).toContain(".\\install-slide-builder.ps1");
    expect(uninstall).toContain(".\\uninstall-slide-builder.ps1");
    expect(slides.marker).not.toBe(course.marker);
  });

  it("install the same Electron, checked against the same SHA-256, from the same place", () => {
    const theirs = read(`windows/${course.scripts[0]}`), ours = read(INSTALL);
    for (const line of [/^\$ElectronVersion = "[0-9.]+"$/m, /^\$ElectronSha256 = "[0-9a-f]{64}"$/m, /^\$ElectronFile = .*$/m, /^\$ElectronUrl = .*$/m]) {
      expect(line.exec(ours)?.[0], String(line)).toBeTruthy();
      expect(line.exec(ours)?.[0]).toBe(line.exec(theirs)?.[0]);
    }
  });

  it("name Course Builder only to say it is another program, to refuse its folders, and to read the runtime it keeps", () => {
    for (const name of [INSTALL, UNINSTALL]) {
      const naming = read(name).split("\n").filter(line => line.includes("Course Builder"));
      expect(naming.length, name).toBeGreaterThan(0);
      for (const line of naming) expect(line, `${name}: ${line.trim()}`).toMatch(/another program|runtime|is Course Builder's/);
    }
  });

  it("the installer takes the runtime in this order: the one handed over, its own kept copy, the copy Course Builder keeps, a download", () => {
    const install = read(INSTALL);
    const order = ["  if ($Runtime) {", "  } elseif ((Test-Path -LiteralPath $kept -PathType Leaf) -and ((Get-Sha256 $kept) -eq $ElectronSha256)) {", "  } elseif (Copy-CourseBuilderRuntime $runtimeFolder $kept) {", "    & $curl --fail "].map(line => install.indexOf(line));
    expect(order.every(at => at > 0), String(order)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("Course Builder's kept runtime is only ever read: it is checked, copied and checked again, and nothing of Course Builder's is written, moved or removed", () => {
    const install = read(INSTALL);
    const body = /^function Copy-CourseBuilderRuntime\(\[string\] \$Into, \[string\] \$As\) \{\n([\s\S]*?)\n\}\n/m.exec(install)?.[1] ?? "";
    expect(body).toContain('-ChildPath "Course Builder runtime"');
    // The file is checked where it is, and the copy is checked again before it is used.
    expect(body).toMatch(/if \(\(Get-Sha256 \$theirs\) -ne \$ElectronSha256\) \{ return \$false \}/);
    expect(body).toMatch(/if \(\(Get-Sha256 \$part\) -ne \$ElectronSha256\) \{ Remove-Item -LiteralPath \$part -Force; return \$false \}/);
    // Every line that names Course Builder's file reads it. What is written is in Slide Builder's own runtime folder.
    const theirs = body.split("\n").filter(line => line.includes("$theirs") && !/^\s*\$theirs = /.test(line));
    expect(theirs.length).toBe(3);
    for (const line of theirs) expect(line, line.trim()).toMatch(/^\s*(if \(-not \(Test-Path -LiteralPath \$theirs -PathType Leaf\)\) \{ return \$false \}|if \(\(Get-Sha256 \$theirs\) -ne \$ElectronSha256\) \{ return \$false \}|Copy-Item -LiteralPath \$theirs -Destination \$part -Force)$/);
    // Nowhere else in the script is that folder named in code.
    const elsewhere = install.replace(body, "").split("\n").filter(line => !line.trimStart().startsWith("#") && line.includes("Course Builder runtime"));
    expect(elsewhere).toEqual([]);
    // A failure of any kind there is no reason to stop: the installer goes on to the download.
    expect(body).toMatch(/\} catch \{\n\s+return \$false\n\s+\}$/);
  });

  it("both scripts refuse a folder named for Course Builder before they look at anything in it", () => {
    const install = read(INSTALL), uninstall = read(UNINSTALL);
    for (const script of [install, uninstall]) {
      const guard = script.indexOf('if (($leaf -ieq "Course Builder") -or ($leaf -like "Course Builder *")) { throw ');
      expect(guard).toBeGreaterThan(0);
      for (const later of ["$runtimeFolder = ", "Get-CourseFolders $target", "Get-Process -Name $AppName"]) expect(script.indexOf(later, guard), later).toBeGreaterThan(guard);
      expect(script.slice(0, guard)).not.toMatch(/\$runtimeFolder = /);
    }
  });

  it.skipIf(!existsSync(join(slides.folder, "main/main.ts")))("the uninstall script looks for copies put aside where the main process puts them", () => {
    const folder = /\$notKept = Join-Path -Path \$data -ChildPath "([^"]+)"/.exec(read(UNINSTALL))?.[1];
    expect(folder).toBeTruthy();
    // Its main process is its own files and the shell both programs run (main/shell.ts), which is where the folder is named.
    const own = readdirSync(join(slides.folder, "main")).filter(name => name.endsWith(".ts")).map(name => readFileSync(join(slides.folder, "main", name), "utf8")).join("\n");
    expect(own).toMatch(/from "\.\.\/\.\.\/main\/shell/);
    const main = own + read("main/shell.ts");
    expect(main, `Slide Builder's main process must keep copies put aside in "${folder}" in its own data folder, or uninstall-course-builder.ps1's last lines must be changed for Slide Builder (desktop/scripts/windows-made.ts)`).toContain(`"${folder}"`);
  });
});

// INSTALL.txt is given to a person with the delivery. Its words are written once, for Course Builder
// (desktop/scripts/install-text.ts); Slide Builder's are those words with a stated list of changes.
describe("INSTALL.txt, for each program", () => {
  const sha256 = "ab".repeat(32);
  const electron = { version: "45.8.2", url: "https://github.com/electron/electron/releases/download/v45.8.2/electron-v45.8.2-win32-x64.zip", sha256: "cd".repeat(32) };
  const wordsFor = (program: Program) => installText(program, installWords({ name: program.name, version: "0.1.0", payload: program.payload("0.1.0"), sha256, scripts: program.scripts, electron }));
  const theirs = wordsFor(course), ours = wordsFor(slides);

  it("Course Builder's is the words as they are written, and names no other program", () => {
    expect(theirs).toBe(installWords({ name: course.name, version: "0.1.0", payload: course.payload("0.1.0"), sha256, scripts: course.scripts, electron }));
    expect(theirs).not.toMatch(/slide/i);
    expect(theirs.startsWith("Course Builder 0.1.0 for Windows\n================================\n")).toBe(true);
  });

  it("Slide Builder's carries its own names, its own files and its own places", () => {
    expect(ours.startsWith("Slide Builder 0.1.0 for Windows\n===============================\n")).toBe(true);
    expect(ours).not.toMatch(/course-builder/i);
    expect(ours).toContain(`powershell -NoProfile -ExecutionPolicy Bypass -File ".\\install-slide-builder.ps1" -Payload ".\\slide-builder-app-0.1.0.zip" -PayloadSha256 "${sha256}"`);
    expect(ours).toContain('powershell -NoProfile -ExecutionPolicy Bypass -File ".\\uninstall-slide-builder.ps1"');
    expect(ours).toContain('"$env:LOCALAPPDATA\\Programs\\Slide Builder\\Slide Builder.exe" -ArgumentList "--self-check"');
    expect(ours).toContain('$check = Join-Path $env:TEMP ("slide-builder-check-"');
    expect(ours).toContain("if they find a folder named Courses,\n  Slide courses or Published in it.");
    // The list of places, in one column.
    const places = ours.slice(ours.indexOf("Where things are\n")).split("\n").slice(1, 5);
    expect(places).toEqual([
      "  Slide Builder        %LOCALAPPDATA%\\Programs\\Slide Builder",
      "  The Electron file    %LOCALAPPDATA%\\Programs\\Slide Builder runtime",
      "  Your courses         Documents\\Slide Builder, unless you chose another place in Slide Builder",
      "  Its own data         %APPDATA%\\Slide Builder  (the size of its window and where your courses are kept; and,",
    ]);
    // The list of files, in one column too, whatever the length of a name.
    const files = ours.slice(ours.indexOf("What is in this folder\n")).split("\n").slice(1, 6);
    expect(files.map(line => line.slice(0, 44).trimEnd())).toEqual(["  slide-builder-app-0.1.0.zip", "  slide-builder-app-0.1.0.zip.sha256", "  install-slide-builder.ps1", "  uninstall-slide-builder.ps1", "  INSTALL.txt"]);
    expect(files.every(line => line[43] === " " && line[44] !== " ")).toBe(true);
  });

  it("Slide Builder's names Course Builder only to say the runtime may be copied from it and that it is left alone", () => {
    const naming = ours.split("\n").filter(line => line.includes("Course Builder"));
    expect(naming).toEqual([
      "If Course Builder is installed on this computer and keeps that same file, the installer copies it from there in",
      "place of downloading it, after the same check. Nothing of Course Builder's is changed.",
      "  Course Builder, if it is installed too, is another program and is left exactly as it is.",
    ]);
  });

  it("is plain ASCII, with no line of words wider than Course Builder's widest", () => {
    const words = (text: string) => text.split("\n").filter(line => !/^(powershell |\$run = |\$check = |"Code )/.test(line));
    const widest = Math.max(...words(theirs).map(line => line.length));
    for (const text of [theirs, ours]) expect(text).not.toMatch(/[^\x0a\x20-\x7e]/);
    for (const line of words(ours)) expect(line.length, line).toBeLessThanOrEqual(widest);
  });

  it("a payload that cannot check itself gets no instructions for a check: the part is left out whole, and nothing else is", () => {
    for (const text of [theirs, ours]) {
      const without = withoutSelfCheck(text);
      expect(without).not.toMatch(/self-check|check itself|\$check|\$run/);
      expect(without).toContain("it is written here, in the INSTALL.txt that was given to you with the files.\n\nTo update\n");
      // Everything else is there, line for line.
      const left = text.split("\n"), kept = without.split("\n");
      expect(left.filter(line => !kept.includes(line)).every(line => /check|Paste these three lines|time, pressing Enter|\$run|Code 0|folder it is in/.test(line))).toBe(true);
      expect(left.length - kept.length).toBe(12);
    }
    expect(() => withoutSelfCheck("Words with no such part.\n")).toThrow("INSTALL.txt: the part about the self-check was not found, so it could not be left out.");
  });
});
