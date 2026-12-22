/**
 * Ids for everything in a slide course, and the permanent slide numbers (docs/SLIDE-FORMAT.md).
 *
 * Every section, slide, panel, object, choice, card, sort item, group, value, look, download and media item has a
 * random id: a small letter, then seven to fifteen small letters and numbers. Ids are kept through edits, moves and
 * reordering, and a new id is never one the course has used before. Review comments, actions, reading order and saved
 * progress all point at ids, never at positions.
 *
 * Each slide also has a permanent number, handed out from `course.nextNumber`. It is only the slide's place in the
 * learner's saved list of viewed slides, so adding or moving slides never confuses a saved place.
 *
 * Imports here are relative, so scripts can load this file with Node as it is.
 */

export const ID_PATTERN = /^[a-z][a-z0-9]{7,15}$/;

/** Values the player keeps itself. Text can show them; no course may use these ids for anything else. */
export const BUILT_IN_VALUES = {
  slidenumber: "Slide number",
  slidecount: "Slides in the course",
  slidesviewed: "Slides viewed",
} as const;
export type BuiltInValue = keyof typeof BUILT_IN_VALUES;
export const isBuiltInValue = (id: string): id is BuiltInValue => Object.hasOwn(BUILT_IN_VALUES, id);

const LETTERS = "abcdefghijklmnopqrstuvwxyz";
const CHARACTERS = LETTERS + "0123456789";

/** A random whole number below `limit`, from the platform's secure source when there is one. */
function randomBelow(limit: number): number {
  const crypto = globalThis.crypto;
  if (crypto?.getRandomValues) {
    const value = new Uint32Array(1);
    // Rejection keeps every character equally likely.
    const ceiling = Math.floor(0x1_0000_0000 / limit) * limit;
    do crypto.getRandomValues(value); while (value[0] >= ceiling);
    return value[0] % limit;
  }
  return Math.floor(Math.random() * limit);
}

/**
 * A new id, ten characters long, that is not in `used`. Pass every id the course holds now and every id it has
 * held before (the editor keeps those), so an id is never given out twice.
 */
export function newId(used: ReadonlySet<string> = new Set(), random: (limit: number) => number = randomBelow): string {
  for (let tries = 0; tries < 1000; tries++) {
    let id = LETTERS[random(LETTERS.length)];
    for (let i = 1; i < 10; i++) id += CHARACTERS[random(CHARACTERS.length)];
    if (!used.has(id) && !isBuiltInValue(id)) return id;
  }
  throw new Error("Could not make a new id. Check that the random source is working.");
}

/** Whether a text is a well-formed id. */
export const isId = (value: unknown): value is string => typeof value === "string" && ID_PATTERN.test(value);

type Node = { id?: unknown } & Record<string, unknown>;

/**
 * Every id in a course, with the path where it was found, in document order. Works on any value, so it can be used
 * on a course that does not fit the format yet.
 */
export function collectIds(value: unknown, path: (string | number)[] = []): { id: string; path: (string | number)[] }[] {
  const found: { id: string; path: (string | number)[] }[] = [];
  const visit = (item: unknown, at: (string | number)[]) => {
    if (Array.isArray(item)) item.forEach((entry, index) => visit(entry, [...at, index]));
    else if (item && typeof item === "object") {
      const node = item as Node;
      if (typeof node.id === "string") found.push({ id: node.id, path: at });
      for (const [key, entry] of Object.entries(node)) if (key !== "id" && entry && typeof entry === "object") visit(entry, [...at, key]);
    }
  };
  visit(value, path);
  return found;
}

/** The next permanent slide number, and the course's `nextNumber` after handing it out. */
export function takeSlideNumber(course: { nextNumber: number }): { number: number; nextNumber: number } {
  return { number: course.nextNumber, nextNumber: course.nextNumber + 1 };
}
