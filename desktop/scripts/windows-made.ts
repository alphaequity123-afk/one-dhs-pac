/**
 * Slide Builder's Windows files, made from Course Builder's.
 *
 * Course Builder's install script, its uninstall script and the test that runs the two (desktop/windows,
 * desktop/tests/unit/windows-scripts.test.ts) are written by hand and are the source. Slide Builder's are those same
 * three files with the changes listed here, and nothing else: so every safety the scripts have, and every check the
 * test makes, holds for both programs, and a fix to Course Builder's reaches Slide Builder's the next time they are
 * made (node desktop/scripts/windows-scripts.mjs). A test fails while the made files are not what the source now
 * makes (tests/unit/slides-windows-made.test.ts).
 *
 * A change names the exact words it replaces. One that finds nothing to replace stops the making: Course Builder's
 * file has changed there, and the list must be read again by a person.
 *
 * The words of INSTALL.txt are made the same way (scripts/package.mjs).
 *
 * This file is loaded by plain Node (the scripts) and by the tests alike: its imports are Node's own.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { desktop, PROGRAMS } from "./programs.ts";

/** One change: the exact words, and what takes their place. They are in the text once, unless `every` says otherwise. */
export type Change = { what: string; from: string; to: string; every?: true };

/** A text with each change made, in the order written, each on what the ones before it left. */
export function remake(source: string, changes: readonly Change[], name: string): string {
  let text = source;
  for (const change of changes) {
    const pieces = text.split(change.from);
    if (pieces.length === 1) throw new Error(`${name}: nothing to change for "${change.what}". The file it is made from has changed there. Read desktop/scripts/windows-made.ts again.`);
    if (pieces.length > 2 && !change.every) throw new Error(`${name}: ${pieces.length - 1} places to change for "${change.what}", where one was expected. Read desktop/scripts/windows-made.ts again.`);
    text = pieces.join(change.to);
  }
  return text;
}

const course = PROGRAMS["course-builder"], slides = PROGRAMS["slide-builder"];
const listed = (names: readonly string[]) => names.map(name => `"${name}"`).join(", ");
const named = (names: readonly string[]) => `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`;

/** The names: made first, so every change after them is written in Slide Builder's words. */
const NAMES: Change[] = [
  { what: "the program's name", from: course.name, to: slides.name, every: true },
  { what: "the names of its files", from: course.key, to: slides.key, every: true },
];

/** The folders courses are kept in: an install folder that holds one of them is never replaced or removed. */
const FOLDERS: Change = {
  what: "the folders courses are kept in",
  from: `foreach ($name in @(${listed(course.courseFolders)})) {`,
  to: `foreach ($name in @(${listed(slides.courseFolders)})) {`,
};

/** Course Builder is another program: a folder with its name, or a name that starts with it, is refused by name. */
const OTHER = `($leaf -ieq "${course.name}") -or ($leaf -like "${course.name} *")`;

const INSTALL: Change[] = [
  ...NAMES,
  { what: "the command that makes the payload", from: '"npm run desktop:package"', to: `"npm run ${slides.npm}:package"` },
  {
    what: "what -Runtime says when it is left out",
    from: "#                         downloaded once from the Electron project's own release page, and kept for the next update.\n",
    to: `#                         copied from the runtime ${course.name} keeps, if that program is installed and has it, or
#                         downloaded once from the Electron project's own release page. It is kept for the next update.
`,
  },
  {
    what: "the folders named in step 1",
    from: `(a folder named\n#      ${named(course.courseFolders)}): an update replaces everything in the install folder, so courses are never kept there.\n`,
    to: `(a folder named\n#      ${named(slides.courseFolders)}): an update replaces everything in the install folder, so courses are never\n#      kept there.\n`,
  },
  {
    what: "step 2, which may copy the runtime Course Builder keeps",
    from: '#      written in this file, and keeps a copy in "<install folder> runtime" so an update needs no download.\n',
    to: `#      written in this file, and keeps a copy in "<install folder> runtime" so an update needs no download.
#      ${course.name} runs on the same runtime. Where it is installed in its usual place and keeps that file, the
#      file is copied from there in place of a download, after the same check.
`,
  },
  {
    what: "what the script touches",
    from: "# the folder your courses are kept in, or anything else on the computer.\n",
    to: `# the folder your courses are kept in, or anything else on the computer.
# ${course.name} is another program: this script reads one file of it at most, and changes nothing of it.
`,
  },
  {
    what: "the copy of the runtime Course Builder keeps",
    from: '$building = ""\n$installed = $false\ntry {\n',
    to: `# ${course.name} is another program, and it runs on the same Electron runtime. Where it is installed in its usual
# place it keeps that file in "Programs\\${course.name} runtime" in your local application data folder. When the file
# there is the one this installer installs (its SHA-256 says so), a copy is taken in place of a download. The file is
# only read. If anything about it is not as expected, it is left alone and the runtime is downloaded instead.
function Copy-CourseBuilderRuntime([string] $Into, [string] $As) {
  try {
    $data = [System.Environment]::GetFolderPath([System.Environment+SpecialFolder]::LocalApplicationData)
    if (-not $data) { return $false }
    $theirs = Join-Path -Path (Join-Path -Path (Join-Path -Path $data -ChildPath "Programs") -ChildPath "${course.name} runtime") -ChildPath $ElectronFile
    if (-not (Test-Path -LiteralPath $theirs -PathType Leaf)) { return $false }
    if ((Get-Sha256 $theirs) -ne $ElectronSha256) { return $false }
    if (-not (Test-Path -LiteralPath $Into)) { New-Item -ItemType Directory -Path $Into -Force | Out-Null }
    $part = $As + ".part"
    if (Test-Path -LiteralPath $part) { Remove-Item -LiteralPath $part -Force }
    Copy-Item -LiteralPath $theirs -Destination $part -Force
    if ((Get-Sha256 $part) -ne $ElectronSha256) { Remove-Item -LiteralPath $part -Force; return $false }
    Move-Item -LiteralPath $part -Destination $As -Force
    return $true
  } catch {
    return $false
  }
}

$building = ""
$installed = $false
try {
`,
  },
  {
    what: "the refusal of a folder named for Course Builder",
    from: `  if ((-not $parent) -or (-not $leaf)) { throw "${slides.name} cannot be installed into ""$InstallTo"". Choose a folder inside another folder." }\n`,
    to: `  if ((-not $parent) -or (-not $leaf)) { throw "${slides.name} cannot be installed into ""$InstallTo"". Choose a folder inside another folder." }
  # ${course.name} is another program. A folder with its name, or a name that starts with it, is never installed into.
  if (${OTHER}) { throw "${slides.name} cannot be installed into ""$target"": that name is ${course.name}'s, and ${course.name} is another program. Leave -InstallTo out, or choose another folder. Nothing was changed." }
`,
  },
  {
    what: "where to move courses found in the install folder",
    from: `(for example into ""${slides.name}"" in your Documents folder; in ${slides.name}, File, Where courses are kept, then shows them from there)`,
    to: `(for example into ""${slides.name}"" in your Documents folder)`,
  },
  FOLDERS,
  {
    what: "the heading of the runtime's part",
    from: "  # ---- The Electron runtime: the kept copy, the one handed over, or a download --------------------------------------\n",
    to: `  # ---- The Electron runtime: the one handed over, the kept copy, the copy ${course.name} keeps, or a download ----------\n`,
  },
  {
    what: "the runtime taken from Course Builder's kept copy before any download",
    from: `    Say "The Electron $ElectronVersion runtime kept from last time was checked (SHA-256 matches). Nothing needs downloading."
  } else {
`,
    to: `    Say "The Electron $ElectronVersion runtime kept from last time was checked (SHA-256 matches). Nothing needs downloading."
  } elseif (Copy-CourseBuilderRuntime $runtimeFolder $kept) {
    Say "The Electron $ElectronVersion runtime that ${course.name} keeps on this computer was checked (SHA-256 matches) and copied. Nothing needs downloading. The copy is kept in $runtimeFolder"
  } else {
`,
  },
];

const UNINSTALL: Change[] = [
  ...NAMES,
  {
    what: "the folders named at the top, and that Course Builder is left alone",
    from: `(a folder named\n# ${named(course.courseFolders)}): it says where they are, and removes nothing until they have been moved somewhere else. It\n# needs no administrator rights.\n`,
    to: `(a folder named
# ${named(slides.courseFolders)}): it says where they are, and removes nothing until they have been moved
# somewhere else. It needs no administrator rights.
#
# ${course.name} is another program: this script leaves it, the runtime it keeps and its shortcuts as they are.
`,
  },
  FOLDERS,
  {
    what: "the refusal of a folder named for Course Builder",
    from: `  if ((-not $parent) -or (-not $leaf)) { throw """$InstallTo"" is not a folder ${slides.name} could have been installed in. Nothing was removed." }\n`,
    to: `  if ((-not $parent) -or (-not $leaf)) { throw """$InstallTo"" is not a folder ${slides.name} could have been installed in. Nothing was removed." }
  # ${course.name} is another program. A folder with its name, or a name that starts with it, is never removed from here.
  if (${OTHER}) { throw """$target"" is ${course.name}'s by its name, and ${course.name} is another program: its own uninstall script removes it. Nothing was removed." }
`,
  },
];

const TEST: Change[] = [
  ...NAMES,
  {
    what: "the note at the top of the made test",
    from: 'import { spawn, spawnSync } from "node:child_process";\n',
    to: `// MADE, NOT WRITTEN. This file is windows-scripts.test.ts with ${course.name}'s names changed to ${slides.name}'s, so
// every check of ${course.name}'s two scripts is a check of ${slides.name}'s as well. Do not change it here: change
// windows-scripts.test.ts, or the list of changes in desktop/scripts/windows-made.ts, and then run
// node desktop/scripts/windows-scripts.mjs. What only ${slides.name}'s scripts do is tested in
// slides-windows-together.test.ts.
import { spawn, spawnSync } from "node:child_process";
`,
  },
  // The test writes two lists of names in the order they sort in. Slide Builder's names sort in another order.
  { what: "the order of the names in an installed copy", from: '"resources/app/preload.cjs", "version",\n    ]);', to: '"resources/app/preload.cjs", "version",\n    ].sort());' },
  { what: "the order of the folders beside an installed copy", from: '"Other program"]);', to: '"Other program"].sort());', every: true },
];

/**
 * Slide Builder's INSTALL.txt, from the words written for Course Builder (scripts/package.mjs writes them with the
 * program's own file names already in place).
 */
const INSTALL_TEXT: Change[] = [
  ...NAMES,
  {
    what: "the runtime copied from Course Builder's kept copy",
    from: "\nYou do not need administrator rights. Nothing here touches the folder your courses are kept in.\n",
    to: `
If ${course.name} is installed on this computer and keeps that same file, the installer copies it from there in
place of downloading it, after the same check. Nothing of ${course.name}'s is changed.

You do not need administrator rights. Nothing here touches the folder your courses are kept in.
`,
  },
  {
    what: "what the self-check does",
    from: "It writes a small course, keeps a version of it, publishes it and opens it again,\n  in a new folder of its own.",
    to: "It writes a small slide course, keeps it, publishes it and opens it again, in a\n  new folder of its own.",
  },
  {
    what: "that a removal leaves Course Builder alone",
    from: "  It removes the installed copy, the kept Electron file and the two shortcuts. Your courses stay where they are.\n",
    to: `  It removes the installed copy, the kept Electron file and the two shortcuts. Your courses stay where they are.
  ${course.name}, if it is installed too, is another program and is left exactly as it is.
`,
  },
  {
    what: "the folders courses are kept in",
    from: `if they find a folder named ${named(course.courseFolders).replace(" or ", " or\n  ")} in it.`,
    to: `if they find a folder named ${slides.courseFolders[0]},\n  ${named(slides.courseFolders.slice(1))} in it.`,
  },
  { what: "the column of the list of places", from: `  ${slides.name}       %LOCALAPPDATA%`, to: `  ${slides.name}        %LOCALAPPDATA%` },
];

/** INSTALL.txt for a program, from the words written for Course Builder. Course Builder's are those words as they are. */
export function installText(program: { key: string }, written: string): string {
  return program.key === course.key ? written : remake(written, INSTALL_TEXT, "INSTALL.txt");
}

/**
 * INSTALL.txt without the part that says how the installed copy checks itself, for a payload that has no self-check:
 * a delivery never describes a check its program cannot make.
 */
export function withoutSelfCheck(text: string): string {
  const part = /^To check that the installed copy works\n[\s\S]*?\n {2}folder it is in can be deleted afterwards\.\n\n/m;
  if (!part.test(text)) throw new Error("INSTALL.txt: the part about the self-check was not found, so it could not be left out.");
  return text.replace(part, "");
}

/** Slide Builder's made files as the sources make them now: each by its place in desktop/, with its text. */
export function made(): Record<string, string> {
  const read = (name: string) => readFileSync(join(desktop, name), "utf8");
  return {
    [`windows/${slides.scripts[0]}`]: remake(read(`windows/${course.scripts[0]}`), INSTALL, slides.scripts[0]),
    [`windows/${slides.scripts[1]}`]: remake(read(`windows/${course.scripts[1]}`), UNINSTALL, slides.scripts[1]),
    "tests/unit/slides-windows-scripts.test.ts": remake(read("tests/unit/windows-scripts.test.ts"), TEST, "slides-windows-scripts.test.ts"),
  };
}
