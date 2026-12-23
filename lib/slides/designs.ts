/**
 * The ten built-in slide designs. Each names its background, its title bar and its placeholders: where the title,
 * words, picture, caption or question sit, by role. "Change design" in the editor moves objects to the new design's
 * placeholders by role; objects with no matching role stay where they are.
 *
 * Boxes are in design units on the 1280 x 720 stage (lib/slides/look.ts).
 * Imports here are relative, so scripts can load this file with Node as it is.
 */
import type { SlideBackground } from "./look.ts";

export const DESIGN_IDS = ["title", "opener", "title-and-text", "text-and-picture", "text-and-photo", "picture-with-caption", "two-columns", "practice", "summary", "blank"] as const;
export type DesignId = (typeof DESIGN_IDS)[number];

export const PLACEHOLDER_ROLES = ["title", "subtitle", "body", "second", "picture", "caption", "question"] as const;
export type PlaceholderRole = (typeof PLACEHOLDER_ROLES)[number];

export type Box = { x: number; y: number; w: number; h: number };

export type Placeholder = {
  role: PlaceholderRole;
  /** The kind of object that fills it. */
  kind: "title" | "text" | "picture" | "question";
  box: Box;
  /** The name an object gets when it fills this placeholder. */
  name: string;
  /** Starter words the editor puts in a new text placeholder. The checks list them until they are replaced. */
  starter?: string;
};

export type Design = {
  id: DesignId;
  name: string;
  /** The background a new slide of this design starts with. */
  background: SlideBackground;
  /**
   * How the title is drawn: in a green bar, in a navy bar with a lime rule, large on the slide with a rule under it,
   * as the heading under an opening photograph ("band"), or visually hidden.
   */
  title: "green-bar" | "navy-bar" | "large" | "band" | "hidden";
  /** Practice slides carry the player's "Optional practice" label, at the end of the title bar. */
  practice?: true;
  placeholders: Placeholder[];
};

const TITLE_BAR: Placeholder = { role: "title", kind: "title", box: { x: 0, y: 0, w: 1280, h: 136 }, name: "Title" };

export const DESIGNS: Record<DesignId, Design> = {
  title: {
    id: "title", name: "Title", background: "navy", title: "large",
    placeholders: [
      { role: "title", kind: "title", box: { x: 96, y: 176, w: 1088, h: 208 }, name: "Title" },
      { role: "subtitle", kind: "text", box: { x: 96, y: 432, w: 1088, h: 160 }, name: "Subtitle", starter: "A sentence on what this course offers." },
    ],
  },
  // A section opens on its photograph across the stage. The title and a line or two sit under it, on the slide's navy.
  opener: {
    id: "opener", name: "Opening photograph", background: "navy", title: "band",
    placeholders: [
      { role: "picture", kind: "picture", box: { x: 0, y: 0, w: 1280, h: 496 }, name: "Photograph" },
      { role: "title", kind: "title", box: { x: 80, y: 528, w: 1120, h: 80 }, name: "Title" },
      { role: "subtitle", kind: "text", box: { x: 80, y: 624, w: 1120, h: 64 }, name: "Subtitle", starter: "A sentence on what this section is about." },
    ],
  },
  "title-and-text": {
    id: "title-and-text", name: "Title and text", background: "white", title: "green-bar",
    placeholders: [
      TITLE_BAR,
      { role: "body", kind: "text", box: { x: 80, y: 184, w: 1120, h: 480 }, name: "Words", starter: "The words for this slide." },
    ],
  },
  "text-and-picture": {
    id: "text-and-picture", name: "Text and picture", background: "white", title: "green-bar",
    placeholders: [
      TITLE_BAR,
      { role: "body", kind: "text", box: { x: 80, y: 184, w: 544, h: 480 }, name: "Words", starter: "The words for this slide." },
      { role: "picture", kind: "picture", box: { x: 672, y: 184, w: 528, h: 480 }, name: "Picture" },
    ],
  },
  // The photograph takes the full height of the stage beside the words; the title bar stops where it starts.
  "text-and-photo": {
    id: "text-and-photo", name: "Words beside a photograph", background: "white", title: "green-bar",
    placeholders: [
      { role: "title", kind: "title", box: { x: 0, y: 0, w: 640, h: 136 }, name: "Title" },
      { role: "body", kind: "text", box: { x: 80, y: 184, w: 480, h: 480 }, name: "Words", starter: "The words for this slide." },
      { role: "picture", kind: "picture", box: { x: 640, y: 0, w: 640, h: 720 }, name: "Photograph" },
    ],
  },
  "picture-with-caption": {
    id: "picture-with-caption", name: "Picture with caption", background: "white", title: "green-bar",
    placeholders: [
      TITLE_BAR,
      { role: "picture", kind: "picture", box: { x: 80, y: 168, w: 1120, h: 384 }, name: "Picture" },
      { role: "caption", kind: "text", box: { x: 80, y: 576, w: 1120, h: 112 }, name: "Caption", starter: "A caption for the picture." },
    ],
  },
  "two-columns": {
    id: "two-columns", name: "Two columns", background: "white", title: "green-bar",
    placeholders: [
      TITLE_BAR,
      { role: "body", kind: "text", box: { x: 80, y: 184, w: 536, h: 480 }, name: "First column", starter: "The first column." },
      { role: "second", kind: "text", box: { x: 664, y: 184, w: 536, h: 480 }, name: "Second column", starter: "The second column." },
    ],
  },
  practice: {
    id: "practice", name: "Practice", background: "white", title: "green-bar", practice: true,
    placeholders: [
      TITLE_BAR,
      { role: "question", kind: "question", box: { x: 80, y: 168, w: 1120, h: 528 }, name: "Practice question" },
    ],
  },
  summary: {
    id: "summary", name: "Summary", background: "light", title: "navy-bar",
    placeholders: [
      { ...TITLE_BAR, box: { x: 0, y: 0, w: 1280, h: 136 } },
      { role: "body", kind: "text", box: { x: 80, y: 184, w: 1120, h: 480 }, name: "Points to keep", starter: "A point to keep in mind." },
    ],
  },
  blank: { id: "blank", name: "Blank", background: "white", title: "hidden", placeholders: [] },
};

export const designOf = (id: DesignId): Design => DESIGNS[id];
export const placeholderFor = (design: DesignId, role: PlaceholderRole): Placeholder | undefined => DESIGNS[design].placeholders.find(p => p.role === role);
