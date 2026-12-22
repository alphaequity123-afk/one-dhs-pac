/**
 * Two things a host that runs in an ordinary browser page does the browser's own way: saving a file through a
 * download link, and asking before the page goes away with work that is not kept. The website's host and the
 * in-memory host use them; the desktop application has its own Save window and its own way to close.
 *
 * Imports here are relative, and nothing here runs until it is called in a page.
 */
import type { FileData, OpenWork, Saved } from "./host.ts";

/** Hands a file to the browser as a download. The browser does not say what became of it. */
export function downloadInPage(name: string, type: string, data: () => FileData): Saved {
  const made = data();
  const parts = (typeof made === "string" || made instanceof Uint8Array ? [made] : [...made]) as BlobPart[];
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob(parts, { type }));
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  return { saved: true };
}

/** Has the browser ask before the page goes away while the open course has changes that are not kept. */
export function askBeforeLeavingPage(work: OpenWork): () => void {
  const leaving = (event: BeforeUnloadEvent) => { if (work.unkept()) event.preventDefault(); };
  window.addEventListener("beforeunload", leaving);
  return () => window.removeEventListener("beforeunload", leaving);
}
