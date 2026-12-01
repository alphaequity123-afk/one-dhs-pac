import { kellyVoice } from "@/lib/ask/kelly-voice";
import { currentUnit } from "@/lib/unit";

export const dynamic = "force-dynamic";

/** Whether read aloud in Kelly's voice is available on this site (no secrets). */
export function GET() {
  return Response.json({ unit: currentUnit().id, kellyVoice: Boolean(kellyVoice()) }, { headers: { "cache-control": "no-store" } });
}
