import { describe, expect, it } from "vitest";
import { checkIntroductionReleases, introductionFor, introductionUnpublished, type IntroductionRelease } from "../lib/media/training-introductions";

const trainings = [{ id: "cultural-humility", simulations: [{ version: "supervisors", intro: "I review the evidence with you.", intro_by: "C7" }] }];
const base = "/media/cultural-humility-intro-supervisors/v1/";
const fixture = (): IntroductionRelease => ({
  course: "cultural-humility", version: "supervisors", figure: "C7", script: trainings[0].simulations[0].intro,
  sourceFingerprint: "a".repeat(64), profileId: "one-dsd-selected-preview-podcast-voices-v1", wordReview: "accepted",
  part: { part: 1, lesson_slug: "cultural-humility-intro-supervisors", ready: true,
    video: base + "video.mp4", audio: base + "audio.mp3", captions: base + "captions.vtt", transcript: base + "transcript.txt", poster: base + "poster.png",
    chapters: [{ title: "About this version", start: 0 }] },
  files: ["video.mp4", "audio.mp3", "captions.vtt", "transcript.txt", "poster.png", "chapters.json"].map(name => ({ name, sha256: "b".repeat(64), bytes: 100, liveVerified: true })),
});

describe("recorded role introductions", () => {
  it("returns only the selected role with matching spoken text and cast", () => {
    const row = fixture();
    expect(() => checkIntroductionReleases(trainings, [row])).not.toThrow();
    expect(introductionFor(row.course, row.version, row.script, row.figure, [row])).toBe(row);
    expect(introductionFor(row.course, "managers", row.script, row.figure, [row])).toBeUndefined();
    expect(introductionFor(row.course, row.version, "Changed script", row.figure, [row])).toBeUndefined();
    expect(introductionFor(row.course, row.version, row.script, "C1", [row])).toBeUndefined();
  });
  it("rejects a release after the canonical script or cast changes", () => {
    const row = fixture(); row.script = "A different statement.";
    expect(() => checkIntroductionReleases(trainings, [row])).toThrow("reviewed role");
    const cast = fixture(); cast.figure = "C1";
    expect(() => checkIntroductionReleases(trainings, [cast])).toThrow("reviewed role");
  });
  it("rejects duplicated roles and missing companion files", () => {
    const row = fixture();
    expect(() => checkIntroductionReleases(trainings, [row, row])).toThrow("Duplicate");
    row.files[5] = row.files[4];
    expect(() => checkIntroductionReleases(trainings, [row])).toThrow("companion file");
  });
  it("rejects a wrong role URL, nested path or mixed revision", () => {
    for (const url of [base.replace("supervisors", "managers") + "audio.mp3", base + "nested/audio.mp3", base.replace("/v1/", "/v2/") + "audio.mp3"]) {
      const row = fixture(); row.part.audio = url;
      expect(() => checkIntroductionReleases(trainings, [row])).toThrow();
    }
  });
  // A part that is not ready is never shown. Owner decision 2026-12-20: a complete release can be unpublished that
  // way (its version then shows no role introduction at all); it is still checked in full so it can return unchanged.
  it("hides an unpublished release and still checks it in full", () => {
    const row = fixture(); row.part.ready = false;
    expect(introductionFor(row.course, row.version, row.script, row.figure, [row])).toBeUndefined();
    expect(introductionUnpublished(row.course, row.version, [row])).toBe(true);
    expect(introductionUnpublished(row.course, row.version, [fixture()])).toBe(false);
    expect(() => checkIntroductionReleases(trainings, [row])).not.toThrow();
    row.part.chapters = [{ title: "About this version", start: 4 }];
    expect(() => checkIntroductionReleases(trainings, [row])).toThrow("complete single clip");
  });
});
