"use client";

import { createContext, useContext } from "react";
import type { Action, Draft } from "@/lib/courses/builder/draft";
import type { Media } from "@/lib/courses/builder/checks";
import type { FileKind } from "@/lib/courses/builder/in-file";

export type Outcome = { ok: boolean; message: string; draft: Draft };

/** A photograph, recording or document kept with the open course, with an address this page can show it at. */
export type OwnFile = { file: string; type: string; name: string; size: number; url: string };
/** A file an author has just added: its name in the course, and what was read from it. */
export type Added = { ok: true; file: string; name: string; width?: number; height?: number; seconds?: number; pages?: number; bytes?: number } | { ok: false; message: string };

/** What every part of the builder can reach: the course, the one way to change it, and the line that announces what happened. */
export type Builder = {
  draft: Draft;
  media: Media;
  /** Make a change. It is refused, with the reason, when the course would no longer fit the format. */
  edit: (action: Action) => Outcome;
  /** Tell the author what just happened, in the status line a screen reader reads. */
  say: (message: string) => void;
  /** The files kept with the open course, by their name under /course-media/in-file/. */
  files: Record<string, OwnFile>;
  /** Keep a file the author chose with the course: readied, and named by its bytes. */
  addOwn: (chosen: File, kind: FileKind) => Promise<Added>;
  /** A copy for review is open: its words are shown, not edited, and notes can be added (notes.tsx). */
  review?: boolean;
};

export const BuilderContext = createContext<Builder | null>(null);
export function useBuilder(): Builder {
  const value = useContext(BuilderContext);
  if (!value) throw new Error("This part belongs inside the course builder.");
  return value;
}

/**
 * Move keyboard focus once the page has been redrawn: the first of these that is on the page. Its start is brought
 * into sight as well. The keyboard arriving does not move the page when part of a tall screen is already showing, so
 * without this a lesson opened from far down the list of lessons would show its middle, not its title.
 */
export function focusSoon(...selectors: string[]) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    for (const selector of selectors) {
      const found = document.querySelector<HTMLElement>(selector);
      if (!found) continue;
      found.focus();
      const { top } = found.getBoundingClientRect();
      if (top < 0 || top > window.innerHeight - 48) found.scrollIntoView({ block: "start" });
      return;
    }
  }));
}
