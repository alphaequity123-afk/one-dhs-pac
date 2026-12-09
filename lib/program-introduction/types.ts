/**
 * The program introduction: the Program Requirements Document, written to be spoken, as twelve
 * segments. The written version and the recording come from this one file, so what a person reads
 * is what they hear.
 *
 * `media` is null until the recording exists. The page is complete without it — the written version
 * is the whole introduction, not a summary of a video — so the recording drops in later by setting
 * `media` and a `start` on each segment, and nothing else changes.
 */
export type IntroductionPoint = { title: string; detail: string };
export type IntroductionLink = { label: string; href: string };

export type IntroductionSegment = {
  number: number;
  title: string;
  points: IntroductionPoint[];
  narration: string;
  links: IntroductionLink[];
  /** Seconds into the recording. Present only once a recording exists. */
  start?: number;
  /** Production direction for the person recording it. Never shown to a reader. */
  delivery?: string;
  /** What is on screen while this segment is spoken. Production only. */
  onScreen?: string;
};

export type ProgramIntroduction = {
  /** Media folder for the recording, or null while there is none. */
  media: string | null;
  approxMinutes: number;
  source: string;
  segments: IntroductionSegment[];
};

/** A recording can be played only when every segment knows where it starts. */
export function isPlayable(introduction: ProgramIntroduction): boolean {
  return Boolean(introduction.media) && introduction.segments.every(s => typeof s.start === "number");
}

export function narrationWords(introduction: ProgramIntroduction): number {
  return introduction.segments.reduce((total, s) => total + s.narration.split(/\s+/).filter(Boolean).length, 0);
}
