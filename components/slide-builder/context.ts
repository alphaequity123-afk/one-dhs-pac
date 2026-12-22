/**
 * What the editor hands to each of its parts: the course as it is now, the slide and objects being worked on, and the
 * one way to change anything (each change goes through lib/slides/draft.ts and into Undo).
 */
import type { Change } from "@/lib/slides/draft";
import type { SlideCourse, Slide } from "@/lib/slides/schema";
import type { Tried } from "./fields";

export type TabId = "properties" | "objects" | "panels" | "reading" | "narration" | "values" | "media" | "course";

export type EditorApi = {
  course: SlideCourse;
  slide: Slide;
  selection: string[];
  select: (ids: string[]) => void;
  editingPanel: string | null;
  setEditingPanel: (id: string | null) => void;
  hiddenWhileEditing: ReadonlySet<string>;
  toggleHidden: (id: string) => void;
  /** Makes one change: a step of its own in Undo, announced. */
  change: (change: Change) => Tried;
  /** Makes a change while the owner types: the typing in one field is one step, and is not announced each time. */
  typed: (change: Change, field: string) => Tried;
  /** Ends a run of typing. */
  done: () => void;
  announce: (text: string) => void;
  openSlide: (id: string) => void;
  uploads: boolean;
  /** Where the owner's browser fetches a media item's file. */
  mediaAddress: (src: string) => string;
  numbers: boolean;
  setNumbers: (on: boolean) => void;
  /** Whose narration the Narration tab shows: "" for the slide's, or a panel's id. */
  narrationTarget: string;
  setNarrationTarget: (panel: string) => void;
};
