import type { CheckedSink, StreamedEvent } from "./checked-stream";

/**
 * The first sentence or two of an answer that is being read aloud (owner, 2026-12-22: John is heard within seconds).
 *
 * An answer normally waits up to five seconds for the public web before a word is written. When the person is
 * listening and the library already holds enough to answer from, the opening is written from the library while the
 * web search finishes; the rest of the answer then continues from it with every source in hand. The opening goes
 * through the same checks as the rest and cites the same passage numbers. An answer that is not read aloud, asks for
 * current or outside information, or rests on the DHS Equity Policy or Tribal guidance is written in one piece as before.
 */
export const OPENING_GUIDANCE = `
Write only the opening of the answer now: two complete sentences, about 30 to 45 words together, that answer the question directly from the numbered passages, with citations as the rules say. Keep the first sentence to 14 words or fewer, a complete and useful answer by itself, because the person hears it first. It is read aloud while further sources are being checked, so leave out anything a current outside source could change, such as figures, dates, office holders and contact details. Use no heading, list or introduction, do not say that more is coming, and leave out the "Questions to explore next" block.`;

export const CONTINUE_GUIDANCE = `
The opening of this answer, given after the question, has already been shown and read aloud to the person. Write only what follows it, beginning with the next point. Do not repeat, reword or refer to the opening. If the passages contradict or narrow it, say so plainly in your first sentence. The length guidance covers the opening and what follows together.`;

export const openingGiven = (opening: string) => `\n\nOpening already given to the person:\n${opening}`;

export type OpeningChoice = { aloud: boolean; streaming: boolean; writer: boolean; waiting: boolean; enoughFromLibrary: boolean; asksOutside: boolean; ownRules: boolean; attachment: boolean };
/** Only when it saves the listener a wait and the library alone can answer. */
export const opensFirst = (c: OpeningChoice) => c.aloud && c.streaming && c.writer && c.waiting && c.enoughFromLibrary && !c.asksOutside && !c.ownRules && !c.attachment;

/** Writes after the opening. When an attempt is abandoned and starts again, the opening stays in front. */
export function afterOpening(sink: CheckedSink, opening: string): CheckedSink {
  const lead = opening + "\n\n";
  const continued = ((event: StreamedEvent) => {
    sink(event);
    if (event.type === "restart") sink({ type: "text", delta: lead });
  }) as CheckedSink;
  continued.flush = sink.flush; continued.finish = sink.finish; continued.shown = sink.shown;
  return continued;
}
