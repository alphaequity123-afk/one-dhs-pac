/** WebVTT cue parsing and the active-cue arithmetic the synced transcripts share. Moved from the original application (lib/learning/vtt.ts). */
export type Cue = { start: number; end: number; text: string };
export type Chapter = { title: string; start: number };

/** "00:01:02.500", "01:02.500" or "62.5" to seconds; NaN when the text is not a timestamp. */
export function parseTimestamp(text: string): number {
  const parts = text.trim().split(":");
  if (parts.length < 1 || parts.length > 3 || parts.some(part => !/^\d+(\.\d+)?$/.test(part))) return NaN;
  return parts.reduce((total, part) => total * 60 + Number(part), 0);
}

/** Cues in file order. Cue identifiers, NOTE and STYLE blocks and inline voice tags are dropped. */
export function parseVtt(text: string): Cue[] {
  const cues: Cue[] = [];
  for (const block of text.replace(/\r\n?/g, "\n").split(/\n{2,}/)) {
    const lines = block.split("\n").map(line => line.trim()).filter(Boolean);
    const timing = lines.findIndex(line => line.includes("-->"));
    if (timing < 0) continue;
    const [from, to] = lines[timing].split("-->").map(part => part.trim().split(/\s+/)[0]);
    const start = parseTimestamp(from), end = parseTimestamp(to);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) continue;
    const body = lines.slice(timing + 1).join(" ").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    if (body) cues.push({ start, end, text: body });
  }
  return cues;
}

/** Joins consecutive caption fragments until a sentence ends, so the transcript highlights whole sentences. */
export function groupCuesIntoSentences(cues: Cue[]): Cue[] {
  const sentences: Cue[] = [];
  let open: Cue | null = null;
  for (const cue of cues) {
    open = open ? { start: open.start, end: cue.end, text: `${open.text} ${cue.text}` } : { ...cue };
    if (/[.!?]["')\]]?$/.test(open.text)) { sentences.push(open); open = null; }
  }
  if (open) sentences.push(open);
  return sentences;
}

/**
 * Index of the item playing at `time`: the one whose range contains it, otherwise the last one that has started (so
 * the highlight stays through a pause between cues). -1 before the first item.
 */
export function activeIndex(items: { start: number }[], time: number): number {
  let active = -1;
  for (let index = 0; index < items.length; index++) {
    if (items[index].start > time) break;
    active = index;
  }
  return active;
}

/** Cue index at which each chapter begins: the first cue starting at or after the chapter start. */
export function chapterBoundaries(cues: Cue[], chapters: Chapter[]): Map<number, number> {
  const map = new Map<number, number>();
  chapters.forEach((chapter, position) => {
    let cue = cues.findIndex(item => item.start >= chapter.start - 0.05);
    if (cue < 0 && cues.length) cue = cues.length - 1;
    if (cue >= 0 && !map.has(cue)) map.set(cue, position);
  });
  return map;
}

export function formatTime(seconds: number): string {
  const total = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const hours = Math.floor(total / 3600), minutes = Math.floor((total % 3600) / 60), rest = total % 60;
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}` : `${minutes}:${String(rest).padStart(2, "0")}`;
}
