/**
 * How the tests read a course's files, as an application on a person's own computer would.
 *
 * An author's own file ("bucket:<sha256>.<ending>") is looked up by its whole name in what the test holds: the name
 * is never used as a path. Every other file is read by the one guarded reader the repository ships (readMediaFile in
 * lib/slides/media-files.ts), which gives nothing for a path that would leave its folders. No test reads a file by
 * joining a course's own words onto a folder.
 */
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { BUCKET_SRC, readMediaFile } from "../lib/slides/media-files";
import type { ReadFile } from "../lib/slides/publish";

export const PUBLIC = join(process.cwd(), "public");
export const FILES = join(process.cwd(), "tests/fixtures/slides/files");

/** Every file under a folder, as a course names it: "/folder/name.ext". */
function under(folder: string, at = ""): string[] {
  return readdirSync(join(folder, at), { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? under(folder, `${at}/${entry.name}`) : entry.isFile() ? [`${at}/${entry.name}`] : []);
}

/** The application's own files: what a course may name beside the files that were added to it. */
export const APPLICATION_FILES: ReadonlySet<string> = new Set([...under(PUBLIC), ...under(FILES)]);

/** Reads a course's files. `asked` is told each name it is asked for. */
export const courseReader = (own: ReadonlyMap<string, Uint8Array>, asked: string[] = []): ReadFile => async item => {
  asked.push(item.src!);
  if (BUCKET_SRC.test(item.src!)) return own.get(item.src!);
  return readMediaFile(item, { folders: [FILES], publicFolder: PUBLIC, bucket: null });
};
