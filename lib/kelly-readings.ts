import { createHash } from "node:crypto";
import readings from "@/data/kelly-readings.json";

/**
 * Kelly's readings as recordings (owner, 2026-12-21). Kelly reads trainings and every read-aloud outside Ask and
 * the cultural briefs (lib/voice-areas.ts). These pages play a finished recording in her voice, so a reader hears
 * her without any voice service being reachable. The recordings were made with the program's own speech engine
 * from her approved voice, and each one was checked against her voice before it was added
 * (docs/KELLY-READINGS.md).
 *
 * A recording is offered only while the words on the page are exactly the words that were recorded. If the
 * teaching is edited, the page goes back to asking Kelly's live voice, and says so plainly if she cannot be
 * reached. It never plays a recording of different words, and never another voice.
 */
type Reading = { sha256: string; seconds: number };
const READINGS = readings as Record<string, Reading>;

export function readingFingerprint(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

/** The recording for this page's teaching, or null when there is none for these exact words. */
export function kellyRecording(id: string, text: string): string | null {
  const reading = READINGS[id];
  if (!reading || reading.sha256 !== readingFingerprint(text)) return null;
  return `/audio/kelly-readings/${id}.mp3`;
}
