/**
 * The sixteen built-in slide designs. Each names its background, its title bar and its placeholders: where the title,
 * words, picture, caption or question sit, by role. "Change design" in the editor moves objects to the new design's
 * placeholders by role; objects with no matching role stay where they are.
 *
 * Six of them are built on fields of colour and photographs that run from the title bar to the slide's edges, so a
 * slide with few words is never a bare page: words on navy beside a photograph, a photograph beside a list, a
 * photograph across the slide, two halves, a key point and its details, and one sentence set large.
 *
 * Boxes are in design units on the 1280 x 720 stage (lib/slides/look.ts).
 * Imports here are relative, so scripts can load this file with Node as it is.
 */
import type { SlideBackground, Swatch } from "./look.ts";

export const DESIGN_IDS = [
  "title", "opener", "title-and-text", "text-and-picture", "text-and-photo", "words-on-navy", "photo-and-list", "photo-across", "two-halves", "key-point", "statement",
  "picture-with-caption", "two-columns", "practice", "summary", "blank",
] as const;
export type DesignId = (typeof DESIGN_IDS)[number];

export const PLACEHOLDER_ROLES = ["title", "subtitle", "body", "second", "picture", "caption", "question"] as const;
export type PlaceholderRole = (typeof PLACEHOLDER_ROLES)[number];

export type Box = { x: number; y: number; w: number; h: number };

export type Placeholder = {
  role: PlaceholderRole;
  /** The kind of object that fills it. A "shape" is words on a field of colour. */
  kind: "title" | "text" | "shape" | "picture" | "question";
  box: Box;
  /** The field's colour. */
  fill?: Swatch;
  /** The size the words start at, and whether their rows are ruled. The author can change both. */
  size?: "large" | number;
  ruled?: true;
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
   * How the title is drawn: in a navy bar with a short lime rule under its words, in a green bar, large on the slide with a rule under it,
   * as the heading under an opening photograph ("band"), or visually hidden.
   */
  title: "green-bar" | "navy-bar" | "large" | "band" | "hidden";
  /** Practice slides carry the player's "Optional practice" label, at the end of the title bar. */
  practice?: true;
  placeholders: Placeholder[];
};

/** The title bar's height; the fields of colour start under it. */
const BAR = 112;
const TITLE_BAR: Placeholder = { role: "title", kind: "title", box: { x: 0, y: 0, w: 1280, h: BAR }, name: "Title" };
const WORDS_STARTER = "The words for this slide.";

export const DESIGNS: Record<DesignId, Design> = {
  title: {
    id: "title", name: "Title", background: "navy", title: "large",
    placeholders: [
      { role: "title", kind: "title", box: { x: 96, y: 176, w: 1088, h: 208 }, name: "Title" },
      { role: "subtitle", kind: "text", size: "large", box: { x: 96, y: 432, w: 1088, h: 160 }, name: "Subtitle", starter: "A sentence on what this course offers." },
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
    id: "title-and-text", name: "Title and text", background: "white", title: "navy-bar",
    placeholders: [
      TITLE_BAR,
      { role: "body", kind: "text", size: 40, ruled: true, box: { x: 80, y: 144, w: 1120, h: 544 }, name: "Words", starter: WORDS_STARTER },
    ],
  },
  "text-and-picture": {
    id: "text-and-picture", name: "Text and picture", background: "white", title: "navy-bar",
    placeholders: [
      TITLE_BAR,
      { role: "body", kind: "text", size: 36, ruled: true, box: { x: 80, y: 160, w: 544, h: 520 }, name: "Words", starter: WORDS_STARTER },
      { role: "picture", kind: "picture", box: { x: 672, y: 160, w: 528, h: 520 }, name: "Picture" },
    ],
  },
  // The photograph takes the full height of the stage beside the words; the title bar stops where it starts.
  "text-and-photo": {
    id: "text-and-photo", name: "Words beside a photograph", background: "white", title: "navy-bar",
    placeholders: [
      { role: "title", kind: "title", box: { x: 0, y: 0, w: 640, h: 136 }, name: "Title" },
      { role: "body", kind: "text", size: 36, ruled: true, box: { x: 80, y: 168, w: 480, h: 520 }, name: "Words", starter: WORDS_STARTER },
      { role: "picture", kind: "picture", box: { x: 640, y: 0, w: 640, h: 720 }, name: "Photograph" },
    ],
  },
  "words-on-navy": {
    id: "words-on-navy", name: "Words on navy beside a photograph", background: "white", title: "navy-bar",
    placeholders: [
      TITLE_BAR,
      { role: "body", kind: "shape", fill: "navy", size: "large", ruled: true, box: { x: 0, y: BAR, w: 560, h: 720 - BAR }, name: "Words", starter: WORDS_STARTER },
      { role: "picture", kind: "picture", box: { x: 560, y: BAR, w: 720, h: 720 - BAR }, name: "Photograph" },
    ],
  },
  "photo-and-list": {
    id: "photo-and-list", name: "Photograph beside a list", background: "light", title: "navy-bar",
    placeholders: [
      TITLE_BAR,
      { role: "picture", kind: "picture", box: { x: 0, y: BAR, w: 432, h: 720 - BAR }, name: "Photograph" },
      { role: "body", kind: "text", size: 36, ruled: true, box: { x: 496, y: 144, w: 704, h: 544 }, name: "List", starter: "The first thing on the list." },
    ],
  },
  "photo-across": {
    id: "photo-across", name: "Photograph across the slide", background: "white", title: "navy-bar",
    placeholders: [
      TITLE_BAR,
      { role: "picture", kind: "picture", box: { x: 0, y: BAR, w: 1280, h: 368 }, name: "Photograph" },
      { role: "body", kind: "shape", fill: "navy", size: "large", box: { x: 0, y: BAR + 368, w: 1280, h: 720 - BAR - 368 }, name: "Words", starter: WORDS_STARTER },
    ],
  },
  "two-halves": {
    id: "two-halves", name: "Two halves", background: "white", title: "navy-bar",
    placeholders: [
      TITLE_BAR,
      { role: "body", kind: "shape", fill: "navy", size: "large", box: { x: 0, y: BAR, w: 640, h: 720 - BAR }, name: "First half", starter: "The first half." },
      { role: "second", kind: "shape", fill: "light", size: "large", box: { x: 640, y: BAR, w: 640, h: 720 - BAR }, name: "Second half", starter: "The second half." },
    ],
  },
  "key-point": {
    id: "key-point", name: "A key point and its details", background: "white", title: "navy-bar",
    placeholders: [
      TITLE_BAR,
      { role: "body", kind: "shape", fill: "navy", size: 48, box: { x: 0, y: BAR, w: 560, h: 720 - BAR }, name: "Key point", starter: "The one point to keep." },
      { role: "second", kind: "shape", fill: "light", size: "large", ruled: true, box: { x: 560, y: BAR, w: 720, h: 720 - BAR }, name: "Details", starter: "A detail that explains it." },
    ],
  },
  // One sentence, set large on navy, with its title above it.
  statement: {
    id: "statement", name: "One sentence, set large", background: "navy", title: "band",
    placeholders: [
      { role: "title", kind: "title", box: { x: 80, y: 72, w: 1120, h: 96 }, name: "Title" },
      { role: "body", kind: "text", size: 72, box: { x: 80, y: 216, w: 1120, h: 432 }, name: "Sentence", starter: "One sentence to remember." },
    ],
  },
  "picture-with-caption": {
    id: "picture-with-caption", name: "Picture with caption", background: "white", title: "navy-bar",
    placeholders: [
      TITLE_BAR,
      { role: "picture", kind: "picture", box: { x: 80, y: 152, w: 1120, h: 400 }, name: "Picture" },
      { role: "caption", kind: "text", size: "large", box: { x: 80, y: 576, w: 1120, h: 112 }, name: "Caption", starter: "A caption for the picture." },
    ],
  },
  "two-columns": {
    id: "two-columns", name: "Two columns", background: "white", title: "navy-bar",
    placeholders: [
      TITLE_BAR,
      { role: "body", kind: "text", size: 36, ruled: true, box: { x: 80, y: 144, w: 536, h: 544 }, name: "First column", starter: "The first column." },
      { role: "second", kind: "text", size: 36, ruled: true, box: { x: 664, y: 144, w: 536, h: 544 }, name: "Second column", starter: "The second column." },
    ],
  },
  // Practice has all of the slide under its title bar. The player sets the question on navy and the answers on light
  // blue there, and keeps both to the title's margins.
  practice: {
    id: "practice", name: "Practice", background: "light", title: "navy-bar", practice: true,
    placeholders: [
      TITLE_BAR,
      { role: "question", kind: "question", box: { x: 0, y: BAR, w: 1280, h: 720 - BAR }, name: "Practice question" },
    ],
  },
  summary: {
    id: "summary", name: "Summary", background: "light", title: "navy-bar",
    placeholders: [
      TITLE_BAR,
      { role: "body", kind: "text", size: 40, ruled: true, box: { x: 80, y: 144, w: 1120, h: 544 }, name: "Points to keep", starter: "A point to keep in mind." },
    ],
  },
  blank: { id: "blank", name: "Blank", background: "white", title: "hidden", placeholders: [] },
};

export const designOf = (id: DesignId): Design => DESIGNS[id];
export const placeholderFor = (design: DesignId, role: PlaceholderRole): Placeholder | undefined => DESIGNS[design].placeholders.find(p => p.role === role);

/** The place a slide's design keeps for a picture, while no object fills it. */
export const openPicturePlace = (slide: { design: DesignId; objects: readonly { role?: PlaceholderRole }[] }): Placeholder | undefined =>
  DESIGNS[slide.design].placeholders.find(p => p.kind === "picture" && !slide.objects.some(object => object.role === p.role));
