/**
 * What the slide builder adds to the application's files (scripts/build.mjs calls this):
 *
 *   slide-canvas.html, slide-canvas.css     the page the editor's canvas draws a slide in
 *   slide-preview.html, slide-preview.js    the owner's preview: the learner player's own page
 *   slide-player/ and the rest of the kit   the learner player those two pages load, and every fixed file a published
 *                                           slide course holds, at the addresses they have in the websites
 *
 * The player is being worked on, so its files are not listed here one by one. The build brings the player's folder
 * (public/slide-player/) as it finds it, so a file added to the player comes along without a change here. What must
 * be there is said by the code that needs it: every file the packager puts in a published copy (SLIDE_KIT), and every
 * file the two pages load. When one of those is missing the build stops and names it (bringFiles).
 *
 * Imports are relative and name their files, so build.mjs loads this with Node as it is.
 */
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { previewPageOptions, slidePageAddresses, slidePageFiles } from "../../lib/slides/preview.ts";
import { APPLICATIONS } from "../../lib/slides/publish.ts";
import { playerPage, SLIDE_KIT } from "../../scripts/courses/package/slides.ts";

/**
 * The two framed pages and their files, by name. The preview is the player's page as a published copy has it, so it
 * says whose course it is and its links to the application lead to that application's own address.
 */
export const slidePages = (): Record<string, string> => slidePageFiles(playerPage(previewPageOptions(APPLICATIONS.dsd)));

/** Writes the pages beside the builder's page. Gives the names written. */
export function writeSlidePages(app: string): string[] {
  const pages = slidePages();
  for (const [name, words] of Object.entries(pages)) writeFileSync(join(app, name), words);
  return Object.keys(pages);
}

/**
 * The addresses that must be in public/ for the slide builder to work: every file a published slide course holds
 * beside the course, and every file the canvas page and the preview page load.
 */
export const SLIDE_MUST_HAVE: string[] = [...new Set([...Object.values(SLIDE_KIT), ...slidePageAddresses(slidePages())])];

/** The player's folder in public/. */
const PLAYER_FOLDER = "slide-player";
/** What a computer puts in a folder by itself. Not part of the player. */
const NOT_THE_PLAYERS = /^(\..*|thumbs\.db|desktop\.ini)$/i;

/** Every file in the player's folder as it is now, as addresses. Nothing when the folder is not there. */
export function playerFolder(publicFolder: string): string[] {
  const found: string[] = [];
  const walk = (folder: string, address: string) => {
    for (const entry of readdirSync(folder, { withFileTypes: true }).sort((a, b) => a.name < b.name ? -1 : 1)) {
      if (NOT_THE_PLAYERS.test(entry.name)) continue;
      if (entry.isDirectory()) walk(join(folder, entry.name), `${address}/${entry.name}`);
      else if (entry.isFile()) found.push(`${address}/${entry.name}`);
    }
  };
  if (existsSync(join(publicFolder, PLAYER_FOLDER))) walk(join(publicFolder, PLAYER_FOLDER), `/${PLAYER_FOLDER}`);
  return found;
}

/** The addresses to bring for the slide builder: the ones that must be there, then whatever else the player's folder holds. */
export const slideKit = (publicFolder: string): string[] => [...new Set([...SLIDE_MUST_HAVE, ...playerFolder(publicFolder)])];

/**
 * Copies each wanted address from public/ to the same address in the application's files. Stops when any is not
 * there, naming every one that is missing. Gives the number of files brought.
 */
export function bringFiles(publicFolder: string, app: string, wanted: Iterable<string>): number {
  const missing: string[] = [];
  let brought = 0;
  for (const address of new Set(wanted)) {
    const from = join(publicFolder, address), to = join(app, address);
    if (!statSync(from, { throwIfNoEntry: false })?.isFile()) { missing.push(address); continue; }
    mkdirSync(dirname(to), { recursive: true });
    cpSync(from, to);
    brought++;
  }
  if (missing.length) throw new Error(`The application needs files that are not in public/:\n${missing.join("\n")}`);
  return brought;
}
