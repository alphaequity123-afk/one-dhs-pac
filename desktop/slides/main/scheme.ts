/**
 * Slide Builder's own address: slide-builder://app/. Every page, script, style, picture and recording its page shows
 * is read through this one handler, never from the network and never by a file: address. It is Course Builder's
 * handler (main/scheme.ts) told which program it serves: the same check of an address, the same answer for a file
 * (whole, or the part a recording's player asks for), the same look inside the folder a file is served from.
 *
 *   slide-builder://app/...                           a file of the program (the payload the build makes)
 *   slide-builder://app/slide-kept/<course>/<name>    a file an author added to a slide course, from the courses folder
 *   slide-builder://app/chosen/<token>                a course file the person just chose in the system's Open window, once
 *
 * A kept file is named by the id of a slide course and a name the program itself gave it (the SHA-256 of its bytes
 * and an ending a slide course takes). No other name is looked for: a path, another course's folder or a file of any
 * other kind is refused before the disk is touched, and the place it resolves to must still lie inside the course's
 * own folder.
 */
import { ID_PATTERN } from "../../../lib/slides/ids";
import { FILE_POLICY, fileResponse, mayShow as mayShowAt, PAGE_POLICY, partsOf, plain, typeOf, within } from "../../main/scheme";
import { SCHEME, SLIDE_CHOSEN, SLIDE_FILE, SLIDE_KEPT } from "../shared/bridge";
import { isSlideFrame, slidePolicy } from "./slide-pages";

export { SCHEME };
export const ORIGIN = `${SCHEME}://app`;

/** The policy a file of the program is served with: the stricter one for the two framed slide pages, the builder's page's for the rest. */
export const policyFor = (file: string) => slidePolicy(file) ?? PAGE_POLICY;

/**
 * Whether the window, or a frame in it, may go to an address. The window stays on the builder's page; a frame shows
 * the page the canvas draws in, the preview, or a page of the builder's own making (blob:), and nothing else.
 */
export const mayShow = (address: string, top: boolean, alsoTop: string[] = []) => mayShowAt(address, top, alsoTop, { scheme: SCHEME, frame: isSlideFrame });

export type Located =
  | { status: 400 | 404 | 405 }
  | { kind: "app"; file: string }
  | { kind: "kept"; course: string; file: string }
  | { kind: "chosen"; token: string };

const KEPT = SLIDE_KEPT.replace(/\//g, ""), CHOSEN = SLIDE_CHOSEN.replace(/\//g, "");

/** What an address asks for, or why it is refused. Nothing on the disk is touched here. */
export function locate(address: string, method = "GET"): Located {
  const parts = partsOf(address, method, SCHEME);
  if (!Array.isArray(parts)) return parts;
  if (!parts.length) return { kind: "app", file: "index.html" };
  if (parts[0] === KEPT) return parts.length === 3 && ID_PATTERN.test(parts[1]) && SLIDE_FILE.test(parts[2]) ? { kind: "kept", course: parts[1], file: parts[2] } : { status: 404 };
  if (parts[0] === CHOSEN) return parts.length === 2 && /^[a-f0-9]{32}$/.test(parts[1]) ? { kind: "chosen", token: parts[1] } : { status: 404 };
  // Course Builder keeps its courses' files at /kept/: that is no address of this program.
  if (parts[0] === "kept") return { status: 404 };
  return { kind: "app", file: parts.join("/") };
}

export type Places = {
  /** The folder of the program's own files. */
  app: string;
  /** Where a file kept with a slide course is, by the course's id and the file's name there. Both have been checked. */
  kept(course: string, file: string): string | undefined | Promise<string | undefined>;
  /** The course file a token stands for, handed over once. */
  chosen(token: string): { path: string; name: string } | undefined;
};

/** Answers one request to Slide Builder's address. */
export async function respond(request: { url: string; method: string; headers: Headers }, places: Places): Promise<Response> {
  const located = locate(request.url, request.method);
  if ("status" in located) return plain(located.status, located.status === 405 ? "Only reading is allowed." : "Not found.");
  if (located.kind === "kept") {
    const path = await places.kept(located.course, located.file);
    return path ? fileResponse(path, request, located.file, FILE_POLICY, typeOf(located.file).replace(/;.*$/, "")) : plain(404, "Not found.");
  }
  if (located.kind === "chosen") {
    const file = places.chosen(located.token);
    return file ? fileResponse(file.path, request, file.name, FILE_POLICY, file.name.toLowerCase().endsWith(".json") ? "application/json; charset=utf-8" : "application/zip") : plain(404, "Not found.");
  }
  const path = await within(places.app, located.file);
  return path ? fileResponse(path, request, located.file, policyFor(located.file)) : plain(404, "Not found.");
}
