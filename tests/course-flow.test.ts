import { describe, expect, it, vi } from "vitest";
import { resumeRecording } from "../components/course-flow";

function recording(ready = true) {
  const media = Object.assign(new EventTarget(), {
    isConnected: true, parentElement: null, readyState: ready ? 1 : 0,
    duration: ready ? 60 : NaN, currentTime: 0, preload: "none",
    play: vi.fn(), pause: vi.fn(), load: vi.fn(), focus: vi.fn(), scrollIntoView: vi.fn(),
  });
  return { media, element: media as unknown as HTMLMediaElement };
}

describe("returning to a course recording", () => {
  it("seeks an available recording, gives it focus and waits for the learner to play", () => {
    const { media, element } = recording();
    resumeRecording(element, 24);
    expect(media.currentTime).toBe(24);
    expect(media.focus).toHaveBeenCalledOnce();
    expect(media.pause).toHaveBeenCalledOnce();
    expect(media.play).not.toHaveBeenCalled();
    expect(media.load).not.toHaveBeenCalled();
  });

  it("waits for metadata, then leaves subsequent playback and seeking to the learner", () => {
    const { media, element } = recording(false);
    resumeRecording(element, 27);
    expect(media.load).toHaveBeenCalledOnce();
    expect(media.currentTime).toBe(0);
    media.duration = 42;
    media.dispatchEvent(new Event("loadedmetadata"));
    expect(media.currentTime).toBe(27);
    media.currentTime = 31;
    media.dispatchEvent(new Event("loadedmetadata"));
    expect(media.currentTime).toBe(31);
    expect(media.play).not.toHaveBeenCalled();
  });

  it.each([-1, 2.5, NaN, Infinity, 60, 61, 86401])("ignores an invalid or stale time (%s)", time => {
    const { media, element } = recording();
    resumeRecording(element, time);
    expect(media.currentTime).toBe(0);
    expect(media.play).not.toHaveBeenCalled();
  });
});
