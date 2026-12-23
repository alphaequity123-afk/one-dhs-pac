// Makes the Windows delivery of Course Builder in desktop/out/ (ignored by git):
//   course-builder-app-<version>.zip          the payload: the folder an installed copy runs from (resources\app),
//                                             which is desktop/dist as scripts/build.mjs makes it
//   course-builder-app-<version>.zip.sha256   its SHA-256
//   install-course-builder.ps1                installs or updates (windows/install-course-builder.ps1)
//   uninstall-course-builder.ps1              removes (windows/uninstall-course-builder.ps1)
//   INSTALL.txt                               the steps, in plain words, with this payload's own SHA-256 in them
// With "slide-builder" as its first argument it makes Slide Builder's delivery in desktop/slides/out/ in the same way,
// from desktop/slides/dist: slide-builder-app-<version>.zip, its .sha256, install-slide-builder.ps1,
// uninstall-slide-builder.ps1 and INSTALL.txt. The two deliveries share no file, and neither installs the other.
// The Electron runtime is not in the delivery: the installer downloads the one pinned release from the Electron
// project's release page and checks it against the SHA-256 written in the installer.
//
// The payload zip is written by the repository's own zip writer, with one fixed date, so the same files always give
// the same bytes and the same SHA-256.
// Usage: node desktop/scripts/package.mjs [program] [folder]      (SKIP_BUILD=1 uses the program's dist as it is)
// With a folder, the delivery is written there in place of the program's out folder. That folder must be new or empty.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { crc32, deflateRawSync } from "node:zlib";
import { zip } from "../../scripts/courses/package/zip.ts";
import { installWords } from "./install-text.ts";
import { asked, desktop, root } from "./programs.ts";
import { installText, made, withoutSelfCheck } from "./windows-made.ts";

const { program, rest } = asked(process.argv.slice(2));
const elsewhere = rest[0];
const dist = program.dist, out = elsewhere ? resolve(elsewhere) : program.out, windows = join(desktop, "windows");
// The program's own out folder is this script's and is made afresh. Any other folder is only ever added to.
if (elsewhere && existsSync(out) && readdirSync(out).length) { console.error(`${out} already holds something. Give a new or empty folder.`); process.exit(1); }
const SCRIPTS = program.scripts;

// The build is always started from desktop/, so the same files give the same bytes wherever this is run from.
if (!process.env.SKIP_BUILD) {
  const built = spawnSync(process.execPath, [join(desktop, "scripts/build.mjs"), program.key], { cwd: desktop, stdio: "inherit" }).status ?? 1;
  if (built) process.exit(built);
}
if (!existsSync(join(dist, "package.json"))) { console.error(`${relative(root, dist)} is not built. Run this without SKIP_BUILD.`); process.exit(1); }
const about = JSON.parse(readFileSync(join(dist, "package.json"), "utf8"));
if (about.productName !== program.name) { console.error(`${relative(root, dist)} holds ${about.productName}, not ${program.name}. Build ${program.name} first.`); process.exit(1); }

// The two scripts: plain ASCII, and the installer must install the Electron this payload was built for.
const scripts = Object.fromEntries(SCRIPTS.map(name => [name, readFileSync(join(windows, name), "utf8")]));
// Slide Builder's two are made from Course Builder's. A delivery never carries ones that are behind their source.
if (program.key === "slide-builder") {
  const now = made(), behind = SCRIPTS.filter(name => scripts[name] !== now[`windows/${name}`]);
  if (behind.length) { console.error(`${behind.join(" and ")} ${behind.length === 1 ? "is" : "are"} not what Course Builder's ${behind.length === 1 ? "script makes" : "scripts make"} now. Run node desktop/scripts/windows-scripts.mjs, then this again.`); process.exit(1); }
}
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

// The payload: every file of the program's dist, by name, in one order.
const names = [];
const walk = folder => { for (const entry of readdirSync(join(dist, folder), { withFileTypes: true })) { const name = folder ? `${folder}/${entry.name}` : entry.name; if (entry.isDirectory()) walk(name); else names.push(name); } };
walk("");
names.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
const entries = names.map(name => ({ name, data: new Uint8Array(readFileSync(join(dist, name))) }));
const payload = Buffer.from(zip(entries, { deflate: data => deflateRawSync(data, { level: 9 }), crc32: data => crc32(data) }));
const sha256 = createHash("sha256").update(payload).digest("hex");
const payloadName = program.payload(about.version);
const unpacked = entries.reduce((sum, entry) => sum + entry.data.length, 0);

const electronFile = `electron-v${pinned.version}-win32-x64.zip`;
const electronUrl = `https://github.com/electron/electron/releases/download/v${pinned.version}/${electronFile}`;
// The words are written for Course Builder (scripts/install-text.ts). Slide Builder's are those with the changes
// scripts/windows-made.ts lists.
const written = installWords({ name: program.name, version: about.version, payload: payloadName, sha256, scripts: SCRIPTS, electron: { version: pinned.version, url: electronUrl, sha256: pinned.sha256 } });
// A payload that cannot check itself gets no instructions for a check it cannot make.
const checksItself = names.includes("app/self-check.html");
const install = checksItself ? installText(program, written) : withoutSelfCheck(installText(program, written));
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
if (!checksItself) console.log(`  This payload has no self-check (app/self-check.html), so INSTALL.txt does not describe one.`);
