import { WORKING_GROUP_NAME, namesWorkingGroup, neutralWorkingGroupName } from "@/lib/kb/working-group-wording";

/**
 * Owner rule (2026-12-21): Ask never says the formal name or acronym of the case management working group the program
 * supports, wherever the words come from: a library passage, a web result, published research or the writing model's
 * own knowledge (measured 2026-12-21: asked which working group the program works with, Ask named it from a web
 * result). Everything Ask hands a reader passes through here: the passages before the writer reads them, the words as
 * they stream, the finished answer, its sources and the suggested questions. Web addresses keep their spelling, so
 * links still open (lib/kb/working-group-wording.ts).
 */

/** Told to the writer with every answer, so a question about the group gets a natural answer rather than a corrected one. */
export const WORKING_GROUP_GUIDANCE = "\nThe statutory case management working group that the division's home and community-based services work supports is called only \"the case management working group\" in this application. Never write its formal name or its acronym, even when a passage, web result or your own knowledge gives them. If someone asks for its official name, say the application refers to it as the case management working group, then help with what they need to know about its work.";

/** A passage, citation or resource with its readable fields in neutral wording. Addresses are left alone. */
export function neutralFields<T extends object>(item: T, fields: ReadonlyArray<keyof T>): T {
  let out = item;
  for (const field of fields) {
    const value = item[field];
    if (typeof value !== "string" || !namesWorkingGroup(value)) continue;
    if (out === item) out = { ...item };
    (out as Record<keyof T, unknown>)[field] = neutralWorkingGroupName(value);
  }
  return out;
}

const PASSAGE_FIELDS = ["title", "parentTitle", "heading", "content"] as const;
const CITATION_FIELDS = ["title", "parentTitle", "excerpt"] as const;

/** Evidence before the writer reads it. */
export const neutralPassage = <T extends { title: string; content: string; parentTitle?: string | null; heading?: string }>(passage: T): T =>
  neutralFields(passage, PASSAGE_FIELDS as unknown as Array<keyof T>);

/** A web finding before it becomes a passage: its title and text, never its address. */
export const neutralFinding = <T extends { title: string; text: string }>(finding: T): T =>
  neutralFields(finding, ["title", "text"] as Array<keyof T>);

/** A source shown under an answer. */
export const neutralCitation = <T extends { title: string; excerpt: string; parentTitle?: string | null }>(citation: T): T =>
  neutralFields(citation, CITATION_FIELDS as unknown as Array<keyof T>);

/** A related reading suggested after an answer. */
export const neutralRelated = <T extends { title: string }>(resource: T): T => neutralFields(resource, ["title"] as Array<keyof T>);

/** The finished result as the reader receives it: the answer, its sources, related readings and suggested questions. */
export function neutralResult<T extends { answer: string; citations: Array<{ title: string; excerpt: string; parentTitle?: string | null }>; related: Array<{ title: string }>; followUps: string[] }>(result: T): T {
  result.answer = neutralWorkingGroupName(result.answer);
  result.citations = result.citations.map(neutralCitation);
  result.related = result.related.map(neutralRelated);
  result.followUps = result.followUps.map(neutralWorkingGroupName);
  return result;
}

/** Text events while an answer is written. */
export type StreamEvent = { type: "text"; delta: string } | { type: "restart" } | { type: string };
export type NeutralSink<E> = ((event: E) => void) & { flush: () => void };

/**
 * Longer than any spelling of the name: words this close to the end of what has arrived could still become part of
 * one, so they wait for the next words (or the end of the answer) before they are shown.
 */
const HOLD = 96;

/**
 * Wraps the page's progress callback so streamed words never show the name, even when it arrives split across
 * several pieces. Words are passed on up to a space well behind the newest text and never inside a match, so the
 * neutral wording of what was shown is always the start of the neutral wording of the whole (the wording depends only
 * on the text before a match). `flush` passes on the rest when the writing is complete; `restart` starts over.
 */
export function neutralStream<E extends StreamEvent>(onProgress?: (event: E) => void): NeutralSink<E> | undefined {
  if (!onProgress) return undefined;
  let raw = "", shown = 0;
  const pass = (upTo: number) => {
    const neutral = neutralWorkingGroupName(raw.slice(0, upTo));
    if (neutral.length > shown) onProgress({ type: "text", delta: neutral.slice(shown) } as E);
    shown = Math.max(shown, neutral.length);
  };
  const safeCut = () => {
    if (raw.length <= HOLD) return 0;
    let cut = Math.max(raw.lastIndexOf(" ", raw.length - HOLD), raw.lastIndexOf("\n", raw.length - HOLD));
    if (cut <= 0) return 0;
    for (const match of raw.matchAll(new RegExp(WORKING_GROUP_NAME.source, "gi"))) {
      const start = match.index ?? 0;
      if (start < cut && start + match[0].length > cut) cut = start;
    }
    return cut;
  };
  const sink = ((event: E) => {
    if (event.type === "restart") { raw = ""; shown = 0; onProgress(event); return; }
    if (event.type !== "text") { onProgress(event); return; }
    raw += (event as { delta: string }).delta;
    const cut = safeCut();
    if (cut > 0) pass(cut);
  }) as NeutralSink<E>;
  sink.flush = () => { if (raw.length) pass(raw.length); };
  return sink;
}
