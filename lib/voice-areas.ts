/**
 * Which voice speaks where (owner, 2026-12-20; Ask changed 2026-12-21). One voice for each area, in both applications:
 *
 *   Ask: live conversation and written answers read aloud       Kelly, through the program's own live voice service
 *   The cultural briefs and the Communities film                 The program owner, from the owner's own recordings
 *   The e-learning trainings                                     Kelly
 *
 * John is taken off Ask (owner, 2026-12-21). Every read-aloud control names its area, and the voice follows from this
 * table, so a page cannot ask for a different voice by accident. A voice that cannot be reached is reported to the
 * reader; it is never replaced by another voice. Existing recordings with their own approved cast (two-voice podcasts,
 * scenario roles) keep that cast: this table governs read-aloud and Ask.
 */
export const VOICE_BY_AREA = { ask: "kelly", briefs: "owner", general: "kelly" } as const;
export type VoiceArea = keyof typeof VOICE_BY_AREA;
/** Areas read by a live voice service. The briefs are read only from the owner's own recordings. */
export type LiveVoiceArea = Exclude<VoiceArea, "briefs">;
export const VOICE_NAME = { owner: "The program owner", kelly: "Kelly" } as const;
