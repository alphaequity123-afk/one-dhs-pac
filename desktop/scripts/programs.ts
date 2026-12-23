/**
 * The two programs built from desktop/: Course Builder, for page courses, and Slide Builder, for slide courses. They
 * are separate programs on a person's computer: each has its own name, program file, install folder, data, courses
 * folder and shortcuts, and neither touches the other's. They share this repository, the tools in desktop/node_modules
 * and the one Electron those tools pin.
 *
 * Every script in this folder takes the program as its first argument (`course-builder` or `slide-builder`). With
 * none it means Course Builder, and does exactly what it did before there were two.
 *
 * This file is loaded by plain Node (the scripts) and by the tests alike: its imports are Node's own.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** The desktop/ folder, and the repository's root. */
export const desktop = join(dirname(fileURLToPath(import.meta.url)), "..");
export const root = join(desktop, "..");

export type ProgramKey = "course-builder" | "slide-builder";

export type Program = {
  /** How the program is named to a script, and what its delivery files are named after. */
  key: ProgramKey;
  /** Its name on screen. Its program file is this with ".exe", and its install folder and shortcuts carry it too. */
  name: string;
  /** The folder its package.json, main/, preload/, renderer/ and assets/ are in. Electron is started on this folder. */
  folder: string;
  /** Where it is built (scripts/build.mjs), and where its delivery is written (scripts/package.mjs). */
  dist: string;
  out: string;
  /** Its icon, as icon.png and icon.ico (scripts/icons.mjs draws them). */
  assets: string;
  /** Its payload's file name in a delivery. */
  payload(version: string): string;
  /** Its install and uninstall scripts, by their names in desktop/windows/ and in a delivery. */
  scripts: [install: string, uninstall: string];
  /** The file that marks a folder as an install of this program. */
  marker: string;
  /** Its own typecheck, unit tests and end-to-end run. */
  tsconfig: string;
  vitest: string;
  journey: string;
  /** What its commands start with in the repository's package.json: "npm run <npm>:build". */
  npm: string;
  /**
   * The folders it keeps courses in, inside its courses folder. An install folder that holds one of them is never
   * replaced or removed (the install and uninstall scripts stop, and say where the courses are).
   */
  courseFolders: string[];
};

const course: Program = {
  key: "course-builder",
  name: "Course Builder",
  folder: desktop,
  dist: join(desktop, "dist"),
  out: join(desktop, "out"),
  assets: join(desktop, "assets"),
  payload: version => `course-builder-app-${version}.zip`,
  scripts: ["install-course-builder.ps1", "uninstall-course-builder.ps1"],
  marker: "course-builder-install.json",
  tsconfig: join(desktop, "tsconfig.json"),
  vitest: join(desktop, "vitest.config.mts"),
  journey: join(desktop, "tests/e2e/journey.ts"),
  npm: "desktop",
  courseFolders: ["Courses", "Published"],
};

const slides: Program = {
  key: "slide-builder",
  name: "Slide Builder",
  folder: join(desktop, "slides"),
  dist: join(desktop, "slides/dist"),
  out: join(desktop, "slides/out"),
  assets: join(desktop, "slides/assets"),
  payload: version => `slide-builder-app-${version}.zip`,
  scripts: ["install-slide-builder.ps1", "uninstall-slide-builder.ps1"],
  marker: "slide-builder-install.json",
  tsconfig: join(desktop, "slides/tsconfig.json"),
  vitest: join(desktop, "slides/vitest.config.mts"),
  journey: join(desktop, "tests/e2e/slides-journey.ts"),
  npm: "slide-builder",
  courseFolders: ["Courses", "Slide courses", "Published"],
};

export const PROGRAMS: Record<ProgramKey, Program> = { "course-builder": course, "slide-builder": slides };

/**
 * The program a script was asked for, and the rest of its arguments. A program's name counts only as the first
 * argument; anything else there (a folder for package.mjs, an argument for Electron or for Vitest) is passed on, and
 * the program is Course Builder. The arguments given are not changed.
 */
export function asked(args: readonly string[]): { program: Program; rest: string[] } {
  const first = args[0];
  if (first !== undefined && Object.hasOwn(PROGRAMS, first)) return { program: PROGRAMS[first as ProgramKey], rest: args.slice(1) };
  return { program: course, rest: [...args] };
}

/**
 * What a program's own package.json says of it, and the one Electron both programs are built for and tested on
 * (desktop/package.json pins it; the Windows installers install exactly that one).
 */
export function about(program: Program): { name: string; productName: string; version: string; description: string; electronVersion: string } {
  const { name, productName, version, description } = JSON.parse(readFileSync(join(program.folder, "package.json"), "utf8"));
  if (productName !== program.name) throw new Error(`${join(program.folder, "package.json")} must name the program "${program.name}", not "${productName}".`);
  const electronVersion = JSON.parse(readFileSync(join(desktop, "package.json"), "utf8")).devDependencies.electron;
  if (!/^\d+\.\d+\.\d+$/.test(electronVersion)) throw new Error(`desktop/package.json must name one exact Electron version, not "${electronVersion}".`);
  return { name, productName, version, description, electronVersion };
}
