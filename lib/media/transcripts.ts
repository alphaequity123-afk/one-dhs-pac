import recording from "../../data/media/transcripts/assertive-communication-v3.json" with { type: "json" };
import type { MediaPart } from "./manifest";
import type { AddedPart } from "../kb/added-courses";

/** Use the spoken transcript only for the recording it belongs to. */
export function transcriptFor(part: MediaPart | undefined): AddedPart["sections"] | undefined {
  return part?.ready && part.transcript === recording.url ? recording.sections : undefined;
}
