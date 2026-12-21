import { FOLLOW_UP_HEADING } from "./compose";

/**
 * Words on the screen as soon as they are written, and only words that have passed Ask's checks (December 21, 2026).
 *
 * Until now an answer that needed checking before display (one that cites the DHS Equity Policy, or promises a time to
 * hear back) was held until the whole of it was written, so the reader saw nothing for 7 to 10 seconds; other answers
 * streamed unchecked text that the finished answer later replaced. Now every answer streams through this sink: as
 * each sentence is completed, everything completed so far goes through the same checks as the finished answer (see
 * `display` in lib/ask/ask.ts) and the page receives what changed. The checks work sentence by sentence, so what was
 * already shown almost always stays as it is and only new words are added. When a later check does change earlier
 * words, the page is told to start over ("restart") and receives the checked text whole, so the screen never keeps
 * words the checks removed. `finish` hands over the finished answer the same way.
 *
 * Nothing here is stored or logged.
 */
export type StreamedEvent = { type: "text"; delta: string } | { type: "restart" };
export type CheckedSink = ((event: StreamedEvent) => void) & { flush: () => void; finish: (answer: string) => void; shown: () => string };

/** Where a reader can safely stop: after a sentence and its citation marks, or at the end of a line. */
const BOUNDARY = /[.!?]["”’)*_]*(?:[ \t]*\[\d+(?:\s*[,;]\s*\d+)*\])*[ \t]+(?=[^\s[])|\n/g;

/** The end of the last complete sentence or line in the text written so far, before any suggested questions. */
export function settledLength(raw: string): number {
  const heading = new RegExp(FOLLOW_UP_HEADING.source, "im").exec(raw);
  const text = heading ? raw.slice(0, heading.index) : raw;
  // Once the suggested questions begin, the answer above them is complete.
  if (heading) return text.length;
  let end = 0;
  for (const match of text.matchAll(BOUNDARY)) end = (match.index ?? 0) + match[0].length;
  return end;
}

export function checkedStream(send: (event: StreamedEvent) => void, display: (settled: string) => string): CheckedSink {
  let raw = "", settled = 0, shown = "";
  const show = (text: string) => {
    if (text === shown) return;
    if (text.startsWith(shown)) send({ type: "text", delta: text.slice(shown.length) });
    else {
      send({ type: "restart" });
      if (text) send({ type: "text", delta: text });
    }
    shown = text;
  };
  const sink = ((event: StreamedEvent) => {
    if (event.type === "restart") {
      raw = ""; settled = 0;
      if (shown) { shown = ""; send({ type: "restart" }); }
      return;
    }
    raw += event.delta;
    const end = settledLength(raw);
    if (end <= settled) return;
    settled = end;
    const checked = display(raw.slice(0, end));
    // Nothing is taken back while the answer is still being written unless a check changed it.
    if (checked.trim()) show(checked);
  }) as CheckedSink;
  // The writer's own "flush" adds nothing: the finished answer arrives through `finish`, after the final checks.
  sink.flush = () => undefined;
  sink.finish = answer => show(answer);
  sink.shown = () => shown;
  return sink;
}
