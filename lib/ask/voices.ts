/**
 * The approved reading voices (owner, 2026-12-04). A voice route must read in the voice it was asked for or say
 * plainly that it cannot: it never substitutes another voice without saying so.
 */
export const APPROVED_VOICES = ["kelly", "john", "geffen"] as const;
export type ApprovedVoice = (typeof APPROVED_VOICES)[number];

export type VoiceChoice = { ok: true; voice: ApprovedVoice } | { ok: false; error: string };

/** Reads the `voice` field of a request body. Missing means Kelly; anything else must be an approved voice name. */
export function chooseVoice(requested: unknown, available: readonly ApprovedVoice[] = APPROVED_VOICES): VoiceChoice {
  if (requested === undefined || requested === null || requested === "") return available.includes("kelly") ? { ok: true, voice: "kelly" } : { ok: false, error: "Choose a voice to hear the answer." };
  const name = typeof requested === "string" ? requested.trim().toLowerCase() : "";
  const label = (v: string) => v.charAt(0).toUpperCase() + v.slice(1);
  const list = available.map(label).join(", ").replace(/, ([^,]*)$/, " or $1");
  if (!(APPROVED_VOICES as readonly string[]).includes(name)) return { ok: false, error: `The voice "${String(requested).slice(0, 40)}" is not available. Choose ${list}.` };
  if (!available.includes(name as ApprovedVoice)) return { ok: false, error: `${label(name)}'s voice is not available here. Choose ${list}.` };
  return { ok: true, voice: name as ApprovedVoice };
}
