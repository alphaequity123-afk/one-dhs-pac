"use client";

import { createContext, useContext } from "react";
import type { Action, Draft } from "@/lib/courses/builder/draft";
import type { Media } from "@/lib/courses/builder/checks";

export type Outcome = { ok: boolean; message: string; draft: Draft };

/** What every part of the builder can reach: the course, the one way to change it, and the line that announces what happened. */
export type Builder = {
  draft: Draft;
  media: Media;
  /** Make a change. It is refused, with the reason, when the course would no longer fit the format. */
  edit: (action: Action) => Outcome;
  /** Tell the author what just happened, in the status line a screen reader reads. */
  say: (message: string) => void;
};

export const BuilderContext = createContext<Builder | null>(null);
export function useBuilder(): Builder {
  const value = useContext(BuilderContext);
  if (!value) throw new Error("This part belongs inside the course builder.");
  return value;
}

/** Move keyboard focus once the page has been redrawn: the first of these that is on the page. */
export function focusSoon(...selectors: string[]) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    for (const selector of selectors) {
      const found = document.querySelector<HTMLElement>(selector);
      if (found) { found.focus(); return; }
    }
  }));
}
