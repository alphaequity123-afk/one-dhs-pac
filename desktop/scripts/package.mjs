// Makes the Windows delivery of Course Builder in desktop/out/ (ignored by git):
//   course-builder-app-<version>.zip          the payload: the folder an installed copy runs from (resources\app),
//                                             which is desktop/dist as scripts/build.mjs makes it
//   course-builder-app-<version>.zip.sha256   its SHA-256
//   install-course-builder.ps1                installs or updates (windows/install-course-builder.ps1)
//   uninstall-course-builder.ps1              removes (windows/uninstall-course-builder.ps1)
//   INSTALL.txt                               the steps, in plain words, with this payload's own SHA-256 in them
// The Electron runtime is not in the delivery: the installer downloads the one pinned release from the Electron
// project's release page and checks it against the SHA-256 written in the installer.
//
// The payload zip is written by the repository's own zip writer, with one fixed date, so the same files always give
// the same bytes and the same SHA-256.
// Usage: node desktop/scripts/package.mjs [folder]      (SKIP_BUILD=1 uses desktop/dist as it is)
// With a folder, the delivery is written there in place of desktop/out. That folder must be new or empty.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateRawSync } from "node:zlib";
import { zip } from "../../scripts/courses/package/zip.ts";

const desktop = join(dirname(fileURLToPath(import.meta.url)), "..");
const elsewhere = process.argv[2];
const dist = join(desktop, "dist"), out = elsewhere ? resolve(elsewhere) : join(desktop, "out"), windows = join(desktop, "windows");
// desktop/out is this script's own and is made afresh. Any other folder is only ever added to.
if (elsewhere && existsSync(out) && readdirSync(out).length) { console.error(`${out} already holds something. Give a new or empty folder.`); process.exit(1); }
const SCRIPTS = ["install-course-builder.ps1", "uninstall-course-builder.ps1"];

if (!process.env.SKIP_BUILD) {
  const built = spawnSync(process.execPath, [join(desktop, "scripts/build.mjs")], { cwd: desktop, stdio: "inherit" }).status ?? 1;
  if (built) process.exit(built);
}
if (!existsSync(join(dist, "package.json"))) { console.error("desktop/dist is not built. Run this without SKIP_BUILD."); process.exit(1); }
const about = JSON.parse(readFileSync(join(dist, "package.json"), "utf8"));

// The two scripts: plain ASCII, and the installer must install the Electron this payload was built for.
const scripts = Object.fromEntries(SCRIPTS.map(name => [name, readFileSync(join(windows, name), "utf8")]));
for (const [name, text] of Object.entries(scripts)) {
  const line = text.split("\n").findIndex(one => /[^\x09\x0a\x0d\x20-\x7e]/.test(one));
  if (line >= 0) { console.error(`${name} must be plain ASCII. Line ${line + 1} is not.`); process.exit(1); }
}
const pinned = { version: /^\$ElectronVersion = "([0-9.]+)"\r?$/m.exec(scripts[SCRIPTS[0]])?.[1], sha256: /^\$ElectronSha256 = "([0-9a-f]{64})"\r?$/m.exec(scripts[SCRIPTS[0]])?.[1] };
if (!pinned.version || !pinned.sha256) { console.error(`${SCRIPTS[0]} does not name one Electron version and its SHA-256.`); process.exit(1); }
if (pinned.version !== about.electronVersion) {
  console.error(`${SCRIPTS[0]} installs Electron ${pinned.version}, and the application is built for Electron ${about.electronVersion} (desktop/package.json).\nChange the version in the installer, and its SHA-256, from the release's own SHASUMS256.txt, so the two agree.`);
  process.exit(1);
}

// The payload: every file of desktop/dist, by name, in one order.
const names = [];
const walk = folder => { for (const entry of readdirSync(join(dist, folder), { withFileTypes: true })) { const name = folder ? `${folder}/${entry.name}` : entry.name; if (entry.isDirectory()) walk(name); else names.push(name); } };
walk("");
names.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
const entries = names.map(name => ({ name, data: new Uint8Array(readFileSync(join(dist, name))) }));
const payload = Buffer.from(zip(entries, { deflate: data => deflateRawSync(data, { level: 9 }), crc32: data => crc32(data) }));
const sha256 = createHash("sha256").update(payload).digest("hex");
const payloadName = `course-builder-app-${about.version}.zip`;
const unpacked = entries.reduce((sum, entry) => sum + entry.data.length, 0);

const electronFile = `electron-v${pinned.version}-win32-x64.zip`;
const electronUrl = `https://github.com/electron/electron/releases/download/v${pinned.version}/${electronFile}`;
const title = `Course Builder ${about.version} for Windows`;
const install = `${title}
${"=".repeat(title.length)}

What is in this folder
  ${payloadName.padEnd(42)}Course Builder itself: the application's own files.
  ${`${payloadName}.sha256`.padEnd(42)}The SHA-256 of that file, for a check that it is not damaged.
  ${SCRIPTS[0].padEnd(42)}Installs Course Builder, or updates a copy that is already installed.
  ${SCRIPTS[1].padEnd(42)}Removes it.
  ${"INSTALL.txt".padEnd(42)}This file.

Course Builder runs on Electron ${pinned.version}. The installer downloads that one file (about 160 MB) once, from the
Electron project's own release page, and checks it before using it:
  ${electronUrl}
  SHA-256 ${pinned.sha256}

You do not need administrator rights. Nothing here touches the folder your courses are kept in.

To install
  1. Put the files of this folder together in one folder on the computer, for example in Downloads.
  2. Open that folder in File Explorer. Click the address bar at the top, type  powershell  and press Enter.
     A PowerShell window opens in that folder.
  3. Copy this line, paste it into the PowerShell window, and press Enter:

powershell -NoProfile -ExecutionPolicy Bypass -File ".\\${SCRIPTS[0]}" -Payload ".\\${payloadName}" -PayloadSha256 "${sha256}"

  4. Read what it prints. It ends by saying that Course Builder ${about.version} is installed, and where.
  5. Start Course Builder from its shortcut on the Desktop or in the Start menu.

  The long row of letters and numbers at the end of that line is the SHA-256 of the application's file. The
  installer checks the file against it before it installs anything, and installs nothing without it. Use the line as
  it is written here, in the INSTALL.txt that was given to you with the files.

To check that the installed copy works
  Course Builder can check itself. It writes a small course, keeps a version of it, publishes it and opens it again,
  in a new folder of its own. It shows no window and does not touch your courses. Paste these three lines, one at a
  time, pressing Enter after each:

$check = Join-Path $env:TEMP ("course-builder-check-" + (Get-Date -Format "yyyyMMdd-HHmmss"))
$run = Start-Process -FilePath "$env:LOCALAPPDATA\\Programs\\Course Builder\\Course Builder.exe" -ArgumentList "--self-check", ('"' + $check + '"') -Wait -PassThru
"Code " + $run.ExitCode + ". The report is " + (Join-Path $check "self-check.json")

  Code 0 means every step passed. The report is a text file that lists each step and why it passed or did not. The
  folder it is in can be deleted afterwards.

To update
  Close Course Builder. Then do the same as to install, with the new files. The copy you have is replaced only when
  the new one is complete, and the Electron file is not downloaded again unless the new version needs another one.

If an install or an update was interrupted
  If the PowerShell window was closed, or the computer went to sleep or lost power, while the install line was
  running, the shortcuts can stop opening Course Builder. Nothing is lost. Run the install line again: it puts back
  the copy you had before it does anything else, says so, and then installs. Your courses are not part of this.

To remove
  Close Course Builder, then paste this line and press Enter:

powershell -NoProfile -ExecutionPolicy Bypass -File ".\\${SCRIPTS[1]}"

  It removes the installed copy, the kept Electron file and the two shortcuts. Your courses stay where they are.

Never keep courses in the folder Course Builder is installed in
  An update or a removal replaces everything in that folder. Course Builder does not let you choose it as the place
  for courses, and the install and remove lines stop, changing nothing, if they find a folder named Courses or
  Published in it. They then say where those folders are, so you can move them first.

If you want it in another folder
  Add  -InstallTo "<the folder>"  to the install line, and the same to the remove line. Not the folder your courses
  are kept in (Documents\\Course Builder), and not a folder inside it: the installer refuses those.

If the download does not work
  Download the file at the address above in a browser. Then add  -Runtime "<where you saved it>"  to the install line.

Where things are
  Course Builder       %LOCALAPPDATA%\\Programs\\Course Builder
  The Electron file    %LOCALAPPDATA%\\Programs\\Course Builder runtime
  Your courses         Documents\\Course Builder, unless you chose another place in Course Builder
  Its own data         %APPDATA%\\Course Builder  (the size of its window and where your courses are kept; and,
                       in "Courses not kept", a copy of a course it could not keep when it last closed, if any)
`;
if (/[^\x0a\x20-\x7e]/.test(install)) { console.error("INSTALL.txt must be plain ASCII."); process.exit(1); }

// Windows line endings, for Notepad and for Windows PowerShell alike.
const forWindows = text => text.replace(/\r\n/g, "\n").replace(/\n/g, "\r\n");
if (!elsewhere) rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
writeFileSync(join(out, payloadName), payload);
writeFileSync(join(out, `${payloadName}.sha256`), forWindows(`${sha256}  ${payloadName}\n`));
for (const [name, text] of Object.entries(scripts)) writeFileSync(join(out, name), forWindows(text));
writeFileSync(join(out, "INSTALL.txt"), forWindows(install));

const mb = bytes => `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
console.log(`Wrote ${out}`);
console.log(`  ${payloadName}: ${payload.length} bytes (${mb(payload.length)}), ${entries.length} files, ${mb(unpacked)} unpacked`);
console.log(`  SHA-256 ${sha256}`);
console.log(`  ${payloadName}.sha256, ${SCRIPTS.join(", ")}, INSTALL.txt`);
console.log(`  The installer installs Electron ${pinned.version} (${electronFile}, SHA-256 ${pinned.sha256}).`);
