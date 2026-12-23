// MADE, NOT WRITTEN. This file is windows-scripts.test.ts with Course Builder's names changed to Slide Builder's, so
// every check of Course Builder's two scripts is a check of Slide Builder's as well. Do not change it here: change
// windows-scripts.test.ts, or the list of changes in desktop/scripts/windows-made.ts, and then run
// node desktop/scripts/windows-scripts.mjs. What only Slide Builder's scripts do is tested in
// slides-windows-together.test.ts.
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { crc32, deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { zip } from "@/scripts/courses/package/zip";
import { scratch } from "./help";

// The two scripts that install and remove Slide Builder on Windows (desktop/windows). They are written for Windows
// PowerShell 5.1. What can be checked without Windows is checked here: always, that they are plain ASCII, use nothing
// newer than 5.1, and install the Electron the application is built for; and, where PowerShell 7 is at hand (PWSH names
// it, or pwsh is on the PATH), that they parse and that an install, an update, each refusal and a removal do what they
// say, against a small stand-in for the Electron zip. The shortcuts, curl.exe and Windows itself are not reached here.
const windows = join(import.meta.dirname, "../../windows");
const INSTALL = "install-slide-builder.ps1", UNINSTALL = "uninstall-slide-builder.ps1";
const text = (name: string) => readFileSync(join(windows, name), "utf8");
const folder = scratch();

// On Windows itself these are not run: there the scripts ask Windows, and not the environment, where a person's folders
// are, so they would install into the computer's own Programs folder, and remove from it.
const found = process.platform === "win32" ? "" : process.env.PWSH || (spawnSync("pwsh", ["-NoProfile", "-Command", "exit 0"], { stdio: "ignore" }).status === 0 ? "pwsh" : "");
const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const TOOLS = { deflate: (data: Uint8Array) => deflateRawSync(data), crc32: (data: Uint8Array) => crc32(data) };
const zipOf = (files: Record<string, string>) => zip(Object.entries(files).map(([name, data]) => ({ name, data: new TextEncoder().encode(data) })), TOOLS);

/** The code of a script alone: no comments, and nothing that is inside a quoted string. */
const codeOf = (script: string) => script.split("\n").map(line => line.replace(/"(?:[^"]|"")*"/g, '""').replace(/#.*$/, "")).join("\n");

describe("the Windows scripts, as text", () => {
  it.each([INSTALL, UNINSTALL])("%s is plain ASCII, so Windows PowerShell 5.1 reads it the same whatever the computer's code page", name => {
    const at = text(name).split("\n").findIndex(line => /[^\x09\x0d\x20-\x7e]/.test(line));
    expect(at, `line ${at + 1} of ${name}`).toBe(-1);
  });

  it.each([INSTALL, UNINSTALL])("%s uses nothing newer than Windows PowerShell 5.1: no &&, no ||, no ?: and no ?? or ?.", name => {
    const code = codeOf(text(name));
    expect(code).not.toMatch(/&&|\|\|/);
    // Outside strings and comments, 5.1 has one use for a question mark (a short name for Where-Object), and the scripts do not use it.
    expect(code).not.toContain("?");
  });

  it("the installer installs exactly the Electron the application is built and tested with, from the Electron project's own release page", () => {
    const script = text(INSTALL);
    const version = /^\$ElectronVersion = "([^"]+)"\r?$/m.exec(script)?.[1];
    expect(version).toBe(JSON.parse(readFileSync(join(windows, "../package.json"), "utf8")).devDependencies.electron);
    expect(script).toMatch(/^\$ElectronSha256 = "[0-9a-f]{64}"\r?$/m);
    expect(script).toContain('$ElectronFile = "electron-v${ElectronVersion}-win32-x64.zip"');
    expect(script).toContain('$ElectronUrl = "https://github.com/electron/electron/releases/download/v${ElectronVersion}/${ElectronFile}"');
    expect(script).toContain("[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12");
    expect(script).toMatch(/& \$curl --fail --location --proto "=https" --proto-redir "=https" --tlsv1\.2 /);
  });

  it.each([INSTALL, UNINSTALL])("%s asks for no administrator rights, runs no text as code, and asks Windows where the Desktop is", name => {
    const code = codeOf(text(name));
    expect(code).not.toMatch(/RunAs|Invoke-Expression|\biex\b|Invoke-WebRequest|Invoke-RestMethod|Start-Process|HKLM|HKCU|Set-ExecutionPolicy|\$env:USERPROFILE|\$HOME\b/i);
    expect(code).toContain("[System.Environment]::GetFolderPath([System.Environment+SpecialFolder]::DesktopDirectory)");
    expect(code).toContain("[System.Environment]::GetFolderPath([System.Environment+SpecialFolder]::Programs)");
  });

  it.each([INSTALL, UNINSTALL])("%s names every file and folder it reads or removes exactly as it is, spaces and brackets included", name => {
    // -LiteralPath takes a path as it is. -Path would read [ and ] in a folder's name as a pattern.
    for (const line of codeOf(text(name)).split("\n")) {
      if (/\b(Test-Path|Remove-Item|Get-ChildItem|Get-Content|Set-Content|Copy-Item|Move-Item|Rename-Item|Resolve-Path|Get-FileHash)\b/.test(line)) expect(line, line.trim()).toMatch(/-LiteralPath /);
    }
  });
});

const PARSE = `param([string] $File)
$tokens = $null; $errors = $null
[System.Management.Automation.Language.Parser]::ParseFile($File, [ref] $tokens, [ref] $errors) | Out-Null
$newer = @($tokens | Where-Object { @("AndAnd", "OrOr", "QuestionQuestion", "QuestionDot", "QuestionLBracket", "QuestionMark", "QuestionQuestionEquals") -contains $_.Kind.ToString() })
foreach ($e in $errors) { Write-Host "ERROR line $($e.Extent.StartLineNumber): $($e.Message)" }
foreach ($t in $newer) { Write-Host "NEWER line $($t.Extent.StartLineNumber): $($t.Text)" }
Write-Host "errors=$($errors.Count) newer=$($newer.Count) tokens=$($tokens.Count)"
`;

describe.skipIf(!found)("the Windows scripts, run by PowerShell 7 against a stand-in for the Electron zip", () => {
  // What stands in for Electron: the few files the installer acts on, under their real names.
  const runtime = zipOf({ "electron.exe": "stand-in for electron.exe", "resources/default_app.asar": "the stock application", "locales/en-US.pak": "words", LICENSE: "license", version: "45.8.2" });
  const payloadOf = (version: string, change: Record<string, string | undefined> = {}) => {
    const electronVersion = /^\$ElectronVersion = "([^"]+)"/m.exec(text(INSTALL))![1];
    const files: Record<string, string | undefined> = {
      "package.json": JSON.stringify({ name: "slide-builder", productName: "Slide Builder", version, main: "main.cjs", electronVersion }),
      "main.cjs": `// main ${version}`, "preload.cjs": "// preload", "icon.ico": "icon", "icon.png": "icon", "app/index.html": "<!doctype html>", "app/app.js": "// screens", ...change,
    };
    return zipOf(Object.fromEntries(Object.entries(files).filter((entry): entry is [string, string] => entry[1] !== undefined)));
  };

  /** One computer: a home folder, the scripts, the runtime and a payload, all under names with spaces in them. */
  const computer = () => {
    const root = folder(), home = join(root, "home of one person"), files = join(root, "the files");
    mkdirSync(join(home, ".local/share"), { recursive: true });
    // The person's Documents folder, where Slide Builder keeps courses: the scripts ask the system where it is.
    mkdirSync(join(home, "Documents"));
    mkdirSync(files);
    // The installer as it is, but for one line: the SHA-256 it expects is the stand-in's, since the stand-in is not Electron.
    const real = text(INSTALL), pinned = /^\$ElectronSha256 = "([0-9a-f]{64})"/m.exec(real)![1];
    writeFileSync(join(files, INSTALL), real.replace(pinned, sha256(runtime)));
    writeFileSync(join(files, "the real installer.ps1"), real);
    copyFileSync(join(windows, UNINSTALL), join(files, UNINSTALL));
    writeFileSync(join(files, "electron stand-in.zip"), runtime);
    const put = (name: string, bytes: Uint8Array) => { writeFileSync(join(files, name), bytes); return { path: join(files, name), sha256: sha256(bytes) }; };
    const run = (script: string, args: string[]) => {
      const env: NodeJS.ProcessEnv = { ...process.env, HOME: home }; delete env.XDG_DATA_HOME; delete env.XDG_CONFIG_HOME;
      const done = spawnSync(found, ["-NoProfile", "-NonInteractive", "-File", join(files, script), ...args], { env, cwd: files, encoding: "utf8", timeout: 120_000 });
      return { code: done.status, said: `${done.stdout}${done.stderr}` };
    };
    const programs = join(home, "Local Apps", "Programs"), target = join(programs, "Slide Builder");
    return {
      root, home, files, programs, target, put, run, runtime: join(files, "electron stand-in.zip"),
      install: (payload: { path: string; sha256: string }, more: string[] = []) => run(INSTALL, ["-Payload", payload.path, "-PayloadSha256", payload.sha256, "-InstallTo", target, "-NoShortcuts", ...more]),
      uninstall: (more: string[] = ["-InstallTo", target]) => run(UNINSTALL, more),
    };
  };

  /** Every file under a folder with what is in it, so "nothing was changed" can be checked to the byte. */
  const everything = (root: string) => {
    const seen: Record<string, string> = {};
    const walk = (at: string, name: string) => {
      for (const entry of readdirSync(at, { withFileTypes: true })) {
        const inside = name ? `${name}/${entry.name}` : entry.name;
        if (entry.isDirectory()) { seen[`${inside}/`] = ""; walk(join(at, entry.name), inside); }
        // The install's own note holds the minute it was made, so only its presence is compared.
        else seen[inside] = entry.name === "slide-builder-install.json" ? "(the note)" : sha256(readFileSync(join(at, entry.name)));
      }
    };
    if (existsSync(root)) walk(root, "");
    return seen;
  };
  const note = (target: string) => JSON.parse(readFileSync(join(target, "slide-builder-install.json"), "utf8")) as { application: string; version: string; electron: string };

  it("both parse with no errors, and the parser finds no operator newer than Windows PowerShell 5.1", () => {
    const at = folder(), parse = join(at, "parse.ps1");
    writeFileSync(parse, PARSE);
    for (const name of [INSTALL, UNINSTALL]) {
      const done = spawnSync(found, ["-NoProfile", "-NonInteractive", "-File", parse, "-File", join(windows, name)], { encoding: "utf8", timeout: 120_000 });
      expect(done.stdout, name).toMatch(/errors=0 newer=0 tokens=\d{3,}/);
    }
  }, 240_000);

  it("a first install, an update, and a removal: the copy is whole, named Slide Builder.exe, has no stock application, and nothing beside it is touched", () => {
    const pc = computer();
    // Things that are not Slide Builder's, right beside where it is installed. None of them may change.
    const bystanders = { "Slide Builder courses/First course/course.json": "a course", "Slide Builder old notes/notes.txt": "notes", "Slide Builder old 0123abcd/mine.txt": "named like a leftover, but not one", "Other program/program.exe": "another program" };
    for (const [name, words] of Object.entries(bystanders)) { mkdirSync(join(pc.programs, name, ".."), { recursive: true }); writeFileSync(join(pc.programs, name), words); }
    const others = () => Object.fromEntries(Object.entries(everything(pc.programs)).filter(([name]) => !/^Slide Builder( runtime)?\//.test(name)));
    const before = others();

    const first = pc.install(pc.put("slide-builder-app-0.1.0.zip", payloadOf("0.1.0")), ["-Runtime", pc.runtime]);
    expect(first.said).toContain("Slide Builder 0.1.0 is installed.");
    expect(first.said).toContain("Your courses were not touched.");
    expect(first.said).toContain("No shortcuts were made, as asked.");
    expect(first.code, first.said).toBe(0);
    expect(Object.keys(everything(pc.target)).sort()).toEqual([
      "Slide Builder.exe", "LICENSE", "slide-builder-install.json", "locales/", "locales/en-US.pak", "resources/", "resources/app/", "resources/app/app/", "resources/app/app/app.js",
      "resources/app/app/index.html", "resources/app/icon.ico", "resources/app/icon.png", "resources/app/main.cjs", "resources/app/package.json", "resources/app/preload.cjs", "version",
    ].sort());
    expect(readFileSync(join(pc.target, "Slide Builder.exe"), "utf8")).toBe("stand-in for electron.exe");
    expect(note(pc.target)).toMatchObject({ application: "Slide Builder", version: "0.1.0" });
    expect(readdirSync(join(pc.programs, "Slide Builder runtime"))).toEqual([/^\$ElectronFile = "([^"]+)"/m.exec(text(INSTALL))![1].replace("${ElectronVersion}", note(pc.target).electron)]);
    expect(others()).toEqual(before);

    // An update: no -Runtime, so the kept copy is used and nothing is downloaded. The old copy is replaced whole.
    writeFileSync(join(pc.target, "resources/app/left-from-0.1.0.js"), "a file the new version no longer has");
    const second = pc.install(pc.put("slide-builder-app-0.2.0.zip", payloadOf("0.2.0")));
    expect(second.said).toContain("kept from last time was checked (SHA-256 matches). Nothing needs downloading.");
    expect(second.said).toContain("Slide Builder was updated to version 0.2.0.");
    expect(second.code, second.said).toBe(0);
    expect(note(pc.target).version).toBe("0.2.0");
    expect(readFileSync(join(pc.target, "resources/app/main.cjs"), "utf8")).toBe("// main 0.2.0");
    expect(existsSync(join(pc.target, "resources/app/left-from-0.1.0.js"))).toBe(false);
    expect(readdirSync(pc.programs).sort()).toEqual(["Slide Builder", "Slide Builder courses", "Slide Builder old 0123abcd", "Slide Builder old notes", "Slide Builder runtime", "Other program"].sort());
    expect(others()).toEqual(before);

    const removed = pc.uninstall();
    expect(removed.said).toContain("Slide Builder was removed.");
    expect(removed.said).toContain("Your courses were not touched.");
    expect(removed.code, removed.said).toBe(0);
    expect(readdirSync(pc.programs).sort()).toEqual(["Slide Builder courses", "Slide Builder old 0123abcd", "Slide Builder old notes", "Other program"].sort());
    expect(others()).toEqual(before);

    const again = pc.uninstall();
    expect(again.said).toContain("is not installed in");
    expect(again.code, again.said).toBe(0);
    expect(others()).toEqual(before);
  }, 240_000);

  it("with no -InstallTo it installs into Programs, in Slide Builder, under the person's own local application data folder", () => {
    const pc = computer();
    const payload = pc.put("slide-builder-app-0.1.0.zip", payloadOf("0.1.0"));
    const done = pc.run(INSTALL, ["-Payload", payload.path, "-PayloadSha256", payload.sha256, "-Runtime", pc.runtime, "-NoShortcuts"]);
    expect(done.said).toContain("The payload was checked (SHA-256 matches).");
    expect(done.code, done.said).toBe(0);
    expect(existsSync(join(pc.home, ".local/share/Programs/Slide Builder/Slide Builder.exe"))).toBe(true);
    const removed = pc.uninstall([]);
    expect(removed.code, removed.said).toBe(0);
    expect(readdirSync(join(pc.home, ".local/share/Programs"))).toEqual([]);
  }, 240_000);

  it("a payload is never installed unchecked: without -PayloadSha256 the installer stops, and the .sha256 file beside the payload counts only as a check for damage, when asked for", () => {
    const pc = computer();
    const payload = pc.put("slide-builder-app-0.1.0.zip", payloadOf("0.1.0"));
    writeFileSync(`${payload.path}.sha256`, `${payload.sha256}  slide-builder-app-0.1.0.zip\r\n`);
    // The .sha256 file comes from the same place as the payload, so it is not a check that the payload is the one meant.
    const bare = pc.run(INSTALL, ["-Payload", payload.path, "-InstallTo", pc.target, "-Runtime", pc.runtime, "-NoShortcuts"]);
    expect(bare.said).toContain("No SHA-256 was given for the payload, so it cannot be checked and was not installed.");
    expect(bare.said).toContain("-PayloadSha256");
    expect(bare.said).toContain("Nothing was changed.");
    expect(bare.said).toContain("Slide Builder was not installed.");
    expect(bare.code).toBe(1);
    expect(existsSync(pc.programs)).toBe(false);
    // Asked for in so many words, the file beside the payload is used, and the installer says what that does and does not show.
    const asked = pc.run(INSTALL, ["-Payload", payload.path, "-PayloadNotChecked", "-InstallTo", pc.target, "-Runtime", pc.runtime, "-NoShortcuts"]);
    expect(asked.said).toContain("The payload is not damaged: it matches the .sha256 file beside it. It was not checked against a SHA-256 of your own (-PayloadNotChecked).");
    expect(asked.code, asked.said).toBe(0);
    // A wrong line in that file still stops an install.
    writeFileSync(`${payload.path}.sha256`, `${"0".repeat(64)}  slide-builder-app-0.1.0.zip\r\n`);
    const wrong = pc.run(INSTALL, ["-Payload", payload.path, "-PayloadNotChecked", "-InstallTo", pc.target, "-NoShortcuts"]);
    expect(wrong.said).toContain("is not the file expected");
    expect(wrong.code).toBe(1);
    // With no file beside it either, the installer says the payload was not checked, and what its SHA-256 is.
    const alone = pc.put("alone.zip", payloadOf("0.2.0"));
    const unchecked = pc.run(INSTALL, ["-Payload", alone.path, "-PayloadNotChecked", "-InstallTo", pc.target, "-NoShortcuts"]);
    expect(unchecked.said).toContain(`The payload was not checked, as asked (-PayloadNotChecked), and no .sha256 file is beside it. Its SHA-256 is ${alone.sha256}`);
    expect(unchecked.code, unchecked.said).toBe(0);
  }, 240_000);

  it("courses are never installed over or removed: the courses folder is refused as the install folder, and an install folder that holds courses is left exactly as it is", () => {
    const pc = computer();
    const good = pc.put("slide-builder-app-0.1.0.zip", payloadOf("0.1.0"));
    // Documents/Slide Builder is where the application keeps courses. Before the first course it is not there, or is empty.
    const coursesHome = join(pc.home, "Documents", "Slide Builder");
    for (const into of [coursesHome, join(coursesHome, "Program")]) {
      const done = pc.run(INSTALL, ["-Payload", good.path, "-PayloadSha256", good.sha256, "-InstallTo", into, "-Runtime", pc.runtime, "-NoShortcuts"]);
      expect(done.said).toContain("that is where Slide Builder keeps your courses");
      expect(done.said).toContain("Nothing was changed.");
      expect(done.code).toBe(1);
      expect(existsSync(coursesHome)).toBe(false);
    }
    // Courses kept beside the program, as "Where courses are kept" allowed before: an update and a removal both stop.
    expect(pc.install(good, ["-Runtime", pc.runtime]).code).toBe(0);
    mkdirSync(join(pc.target, "Courses", "course-a", "versions"), { recursive: true });
    writeFileSync(join(pc.target, "Courses", "course-a", "course.json"), '{"id":"course-a"}');
    writeFileSync(join(pc.target, "Courses", "course-a", "versions", "1.json"), '{"course":"course-a"}');
    mkdirSync(join(pc.target, "Published", "A course"), { recursive: true });
    writeFileSync(join(pc.target, "Published", "A course", "a-course.course.json"), "{}");
    const before = everything(pc.programs);
    const update = pc.install(pc.put("slide-builder-app-0.2.0.zip", payloadOf("0.2.0")));
    expect(update.said).toContain(`holds courses: ${join(pc.target, "Courses")}, ${join(pc.target, "Published")}.`);
    expect(update.said).toContain("Your courses are still there, exactly as they were.");
    expect(update.said).not.toContain("Your courses were not touched.");
    expect(update.said).toContain("Slide Builder was not installed.");
    expect(update.code).toBe(1);
    expect(everything(pc.programs)).toEqual(before);
    const removal = pc.uninstall();
    expect(removal.said).toContain(`holds courses: ${join(pc.target, "Courses")}, ${join(pc.target, "Published")}.`);
    expect(removal.said).toContain("Nothing was removed.");
    expect(removal.said).not.toContain("Your courses were not touched.");
    expect(removal.code).toBe(1);
    expect(everything(pc.programs)).toEqual(before);
    // A copy moved aside by an install that was cut short, holding courses, is not cleared away either.
    renameSync(pc.target, join(pc.programs, "Slide Builder old 89abcdef"));
    mkdirSync(pc.target);
    const fresh = pc.install(pc.put("slide-builder-app-0.3.0.zip", payloadOf("0.3.0")));
    expect(fresh.said).toContain("A folder an earlier install left behind holds courses, so it was left exactly as it is:");
    expect(fresh.code, fresh.said).toBe(0);
    expect(readFileSync(join(pc.programs, "Slide Builder old 89abcdef", "Courses", "course-a", "course.json"), "utf8")).toBe('{"id":"course-a"}');
    const gone = pc.uninstall();
    expect(gone.said).toContain("A folder an earlier install left behind holds courses, so it was left exactly as it is:");
    expect(gone.code, gone.said).toBe(0);
    expect(readFileSync(join(pc.programs, "Slide Builder old 89abcdef", "Courses", "course-a", "versions", "1.json"), "utf8")).toBe('{"course":"course-a"}');
    expect(existsSync(join(pc.programs, "Slide Builder old 89abcdef", "Published", "A course", "a-course.course.json"))).toBe(true);
    // Once the courses are moved out, the install folder is an install folder again.
    renameSync(join(pc.programs, "Slide Builder old 89abcdef", "Courses"), join(pc.home, "Documents", "Courses"));
    renameSync(join(pc.programs, "Slide Builder old 89abcdef", "Published"), join(pc.home, "Documents", "Published"));
    expect(pc.uninstall().code).toBe(0);
    expect(existsSync(join(pc.programs, "Slide Builder old 89abcdef"))).toBe(false);
  }, 480_000);

  it("the removal says when a course that could not be kept is waiting in the application's own data folder", () => {
    const pc = computer();
    expect(pc.install(pc.put("slide-builder-app-0.1.0.zip", payloadOf("0.1.0")), ["-Runtime", pc.runtime]).code).toBe(0);
    mkdirSync(join(pc.home, ".config", "Slide Builder", "Courses not kept"), { recursive: true });
    const none = pc.uninstall();
    expect(none.said).toContain("It holds no course, and you can delete it yourself.");
    expect(pc.install(pc.put("slide-builder-app-0.1.0.zip", payloadOf("0.1.0")), ["-Runtime", pc.runtime]).code).toBe(0);
    writeFileSync(join(pc.home, ".config", "Slide Builder", "Courses not kept", "course-a.json"), "{}");
    const waiting = pc.uninstall();
    expect(waiting.said).toContain("It holds a copy of a course that could not be kept when Slide Builder last closed");
    expect(waiting.said).not.toContain("It holds no course");
    expect(waiting.code, waiting.said).toBe(0);
    expect(existsSync(join(pc.home, ".config", "Slide Builder", "Courses not kept", "course-a.json"))).toBe(true);
  }, 240_000);

  it("every refusal says why in plain words, ends with a code that is not 0, and leaves the copy already installed exactly as it was", () => {
    const pc = computer();
    const good = pc.put("slide-builder-app-0.1.0.zip", payloadOf("0.1.0"));
    expect(pc.install(good, ["-Runtime", pc.runtime]).code).toBe(0);
    const before = everything(pc.programs);
    const refused = (done: { code: number | null; said: string }, words: string | RegExp) => {
      expect(done.said).toMatch(words);
      expect(done.said).toContain("Slide Builder was not installed.");
      expect(done.code, done.said).toBe(1);
      expect(everything(pc.programs)).toEqual(before);
    };
    const next = pc.put("slide-builder-app-0.2.0.zip", payloadOf("0.2.0"));
    refused(pc.install({ ...next, sha256: "f".repeat(64) }), /is not the file expected\. Its SHA-256 is [0-9a-f]{64}, and f{64} was expected\. Get the file again\. Nothing was changed\./);
    refused(pc.install({ ...next, sha256: "not a sum" }), "is not 64 letters and numbers");
    refused(pc.install({ path: join(pc.files, "no such file.zip"), sha256: next.sha256 }), "is not there. Give the Slide Builder zip file with -Payload.");
    refused(pc.install(pc.put("no-main.zip", payloadOf("0.2.0", { "main.cjs": undefined }))), "is not a Slide Builder payload: it holds no main.cjs. Nothing was changed.");
    refused(pc.install(pc.put("another.zip", payloadOf("0.2.0", { "package.json": JSON.stringify({ productName: "Something else", version: "9" }) }))), 'The payload is not Slide Builder (it calls itself "Something else"). Nothing was changed.');
    refused(pc.install(pc.put("other-electron.zip", payloadOf("0.2.0", { "package.json": JSON.stringify({ productName: "Slide Builder", version: "0.2.0", electronVersion: "1.2.3" }) }))), /This payload was built for Electron 1\.2\.3, and this installer installs Electron [0-9.]+\./);
    refused(pc.install(pc.put("half.zip", payloadOf("0.2.0").slice(0, 300))), "is not a whole zip file");
    // A zip that names a file outside the folder it is unpacked into: "aa/" below is rewritten to "../" in the zip's bytes.
    const outside = Buffer.from(payloadOf("0.2.0", { "aa/outside.txt": "this must never be written" }));
    for (let at = outside.indexOf("aa/outside.txt"); at >= 0; at = outside.indexOf("aa/outside.txt", at + 1)) outside.write("../", at, "latin1");
    refused(pc.install(pc.put("outside.zip", outside)), 'holds a file named "../outside.txt", which is not a safe name. Nothing was unpacked.');
    expect(existsSync(join(pc.programs, "outside.txt"))).toBe(false);
    // The real installer, which expects the real Electron zip, will not take the stand-in for it.
    refused(pc.run("the real installer.ps1", ["-Payload", next.path, "-PayloadSha256", next.sha256, "-InstallTo", pc.target, "-NoShortcuts", "-Runtime", pc.runtime]), "is not the file this installer installs. Its SHA-256 is");
    refused(pc.install(next, ["-Runtime", join(pc.files, "no such runtime.zip")]), "is not there. Give the file");

    // And after all of that, the copy that was there still is, and an update still goes through.
    expect(note(pc.target).version).toBe("0.1.0");
    expect(readdirSync(pc.programs).sort()).toEqual(["Slide Builder", "Slide Builder runtime"]);
    const done = pc.install(next);
    expect(done.code, done.said).toBe(0);
    expect(note(pc.target).version).toBe("0.2.0");
  }, 480_000);

  it("a folder that holds something else is never installed over or removed", () => {
    const pc = computer();
    mkdirSync(pc.target, { recursive: true });
    writeFileSync(join(pc.target, "my own file.txt"), "not Slide Builder");
    const before = everything(pc.programs);
    const installed = pc.install(pc.put("slide-builder-app-0.1.0.zip", payloadOf("0.1.0")), ["-Runtime", pc.runtime]);
    expect(installed.said).toContain("already holds something that is not Slide Builder. Choose another folder with -InstallTo. Nothing was changed.");
    expect(installed.code).toBe(1);
    expect(everything(pc.programs)).toEqual(before);
    const removed = pc.uninstall();
    expect(removed.said).toContain("does not look like a Slide Builder install");
    expect(removed.said).toContain("Nothing was removed.");
    expect(removed.code).toBe(1);
    expect(everything(pc.programs)).toEqual(before);
  }, 240_000);

  it("an install that was cut short is put right by the next run: the earlier copy is put back, and the unfinished folder is cleared away", () => {
    const pc = computer();
    const good = pc.put("slide-builder-app-0.1.0.zip", payloadOf("0.1.0"));
    expect(pc.install(good, ["-Runtime", pc.runtime]).code).toBe(0);
    const whole = everything(pc.target);
    // As a stop between the last two steps leaves things: the earlier copy moved aside, the new one not yet in place.
    renameSync(pc.target, join(pc.programs, "Slide Builder old 89abcdef"));
    mkdirSync(join(pc.programs, "Slide Builder new 11112222/resources"), { recursive: true });
    writeFileSync(join(pc.programs, "Slide Builder new 11112222/slide-builder-installing.txt"), "unfinished");
    // A folder with such a name that this installer did not make stays.
    mkdirSync(join(pc.programs, "Slide Builder new 33334444"));
    writeFileSync(join(pc.programs, "Slide Builder new 33334444/mine.txt"), "mine");

    const next = pc.put("slide-builder-app-0.2.0.zip", payloadOf("0.2.0"));
    const stopped = pc.install({ ...next, sha256: next.sha256 }, ["-Runtime", join(pc.files, "no such runtime.zip")]);
    // The installer says what it put right: the copy it put back, and the unfinished folder it cleared away.
    expect(stopped.said).toContain(`An earlier install was cut short. The copy you had before it was put back: ${pc.target}`);
    expect(stopped.said).toContain(`A folder an earlier install left unfinished was cleared away: ${join(pc.programs, "Slide Builder new 11112222")}`);
    expect(stopped.code).toBe(1);
    expect(everything(pc.target)).toEqual(whole);
    expect(readdirSync(pc.programs).sort()).toEqual(["Slide Builder", "Slide Builder new 33334444", "Slide Builder runtime"]);

    const done = pc.install(next);
    expect(done.code, done.said).toBe(0);
    expect(note(pc.target).version).toBe("0.2.0");
    expect(readdirSync(pc.programs).sort()).toEqual(["Slide Builder", "Slide Builder new 33334444", "Slide Builder runtime"]);
  }, 240_000);

  it("where a shortcut cannot be made, the install is still whole and the person is told how to start it", () => {
    // Linux has no Desktop folder for Windows to name, so this is the path a Windows computer takes when it cannot say where its Desktop is.
    const pc = computer();
    const payload = pc.put("slide-builder-app-0.1.0.zip", payloadOf("0.1.0"));
    const done = pc.run(INSTALL, ["-Payload", payload.path, "-PayloadSha256", payload.sha256, "-InstallTo", pc.target, "-Runtime", pc.runtime]);
    expect(done.said).toContain("Slide Builder 0.1.0 is installed.");
    expect(done.said).toContain("Slide Builder was installed, with one thing to put right:");
    expect(done.said).toMatch(/and works, but a shortcut could not be made: .*Open ".*Slide Builder\.exe" to start it\./s);
    expect(done.code).toBe(1);
    expect(note(pc.target).version).toBe("0.1.0");
    expect(readdirSync(pc.programs).sort()).toEqual(["Slide Builder", "Slide Builder runtime"]);
  }, 240_000);

  it.skipIf(process.platform !== "linux")("while Slide Builder is open, neither script changes anything, and each says to close it", async () => {
    const pc = computer();
    const good = pc.put("slide-builder-app-0.1.0.zip", payloadOf("0.1.0"));
    expect(pc.install(good, ["-Runtime", pc.runtime]).code).toBe(0);
    const before = everything(pc.programs);
    // A program that goes by the name Slide Builder, as the installed one does on Windows.
    const open = join(pc.root, "Slide Builder");
    copyFileSync("/bin/sleep", open);
    spawnSync("chmod", ["+x", open]);
    const running = spawn(open, ["120"], { stdio: "ignore" });
    try {
      await new Promise(resolve => setTimeout(resolve, 300));
      const installed = pc.install(pc.put("slide-builder-app-0.2.0.zip", payloadOf("0.2.0")));
      expect(installed.said).toContain("Slide Builder is open. Close it, then run this again. Nothing was changed.");
      expect(installed.code).toBe(1);
      const removed = pc.uninstall();
      expect(removed.said).toContain("Slide Builder is open. Close it, then run this again. Nothing was removed.");
      expect(removed.code).toBe(1);
      expect(everything(pc.programs)).toEqual(before);
    } finally {
      running.kill("SIGKILL");
    }
  }, 240_000);
});
