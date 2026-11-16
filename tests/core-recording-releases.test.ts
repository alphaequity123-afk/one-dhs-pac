import { describe, expect, it } from "vitest";
import { TRAININGS } from "../lib/trainings/catalog.generated";
import { MEDIA_MANIFESTS } from "../lib/media/manifest";
import { checkCoreReleases, coreContentHash, type CoreRelease } from "../scripts/media/check-core-releases";

function fixture() {
  const trainings = structuredClone(TRAININGS);
  const manifests = structuredClone(MEDIA_MANIFESTS);
  for (const manifest of manifests.filter(m => ["cultural-humility", "psychological-safety"].includes(m.course))) {
    for (const part of manifest.parts) part.ready = false;
  }
  const training = trainings.find(t => t.id === "cultural-humility")!;
  const part = manifests.find(m => m.course === training.id)!.parts[0];
  part.ready = true;
  const prefix = "/media/cultural-humility/v1/";
  Object.assign(part, { video: prefix + "video.mp4", audio: prefix + "audio.mp3", captions: prefix + "captions.vtt",
    transcript: prefix + "transcript.txt", poster: prefix + "poster.png" });
  part.chapters = training.segments.slice(0, 3).map((s, i) => ({ title: s.title, start: 11 + i * 100 }));
  const row: CoreRelease = {
    course: "cultural-humility", sourceContentSha256: coreContentHash(training, 1), sourceFingerprint: "a".repeat(64),
    profileId: "one-dsd-selected-preview-podcast-voices-v1", wordReview: "accepted", part: structuredClone(part),
    files: ["video.mp4", "audio.mp3", "captions.vtt", "transcript.txt", "poster.png", "chapters.json"]
      .map(name => ({ name, sha256: "b".repeat(64), bytes: 10, liveVerified: true })),
  };
  return { trainings, manifests, training, part, row };
}
describe("core recording publication", () => {
  it("allows current release manifests and an isolated fully bound accepted fixture", () => {
    expect(() => checkCoreReleases(TRAININGS)).not.toThrow();
    const f = fixture();
    expect(() => checkCoreReleases(f.trainings, f.manifests, [f.row])).not.toThrow();
  });
  it("rejects ready media without acceptance", () => {
    const f = fixture();
    expect(() => checkCoreReleases(f.trainings, f.manifests, [])).toThrow("lacks acceptance");
  });
  it.each(["narration", "figure", "on_screen"])("rejects changed %s after acceptance", field => {
    const f = fixture();
    const scene = f.training.segments[0].scenes[0];
    if (field === "narration") scene.narration += " Changed words.";
    else if (field === "figure") scene.figure = "C1";
    else scene.on_screen.push("Changed slide");
    expect(() => checkCoreReleases(f.trainings, f.manifests, [f.row])).toThrow("source has changed");
  });
  it("rejects duplicated companion names and mixed revisions", () => {
    const f = fixture();
    f.row.files[5].name = "video.mp4";
    expect(() => checkCoreReleases(f.trainings, f.manifests, [f.row])).toThrow("Missing core companion");
    f.row.files[5].name = "chapters.json";
    f.part.audio = f.row.part.audio = "/media/cultural-humility/v2/audio.mp3";
    expect(() => checkCoreReleases(f.trainings, f.manifests, [f.row])).toThrow("different revisions");
  });
  it("includes closing words in the second part only", () => {
    const f = fixture();
    const before = [1, 2].map(p => coreContentHash(f.training, p));
    f.training.closing.narration += " Changed closing.";
    expect(coreContentHash(f.training, 1)).toBe(before[0]);
    expect(coreContentHash(f.training, 2)).not.toBe(before[1]);
  });
});
