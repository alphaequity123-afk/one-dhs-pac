import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { profile, setProfile, isShared, onProfileChange } from "../public/profile.js";
import { changePlace, nextIdea, readPlaces, type Place } from "../public/places.js";

const meeting: Place = { kind: "guide", href: "/work-through?example=meeting", detail: "Planning", position: [1] };
const personal = { name: "  Sam  ", mode: "personal", automatic: true, tips: true } as const;

describe("a browser welcome is separate from private work", () => {
  const data = new Map<string, string>();
  beforeEach(() => {
    data.clear();
    vi.stubGlobal("window", new EventTarget());
    vi.stubGlobal("document", { body: { dataset: { program: "dsd" } } });
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => data.set(k, v),
      removeItem: (k: string) => data.delete(k),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("starts without a name or automatic history and keeps each app separate", () => {
    expect(profile().mode).toBe("new");
    expect(profile().automatic).toBe(false);
    expect(data.size).toBe(0);
    expect(setProfile("dsd", personal)).toBe(true);
    expect(profile().name).toBe("Sam");
    expect(profile("dhs").name).toBe("");
    setProfile("dhs", { mode: "skip", name: "not kept" });
    expect(profile("dhs")).toEqual({ mode: "skip", name: "", automatic: false, tips: false });
    expect(profile().tips).toBe(true);
  });

  it("clears visible traces and blocks stale writes in shared mode", () => {
    const changed = vi.fn();
    const stop = onProfileChange(changed);
    setProfile("dsd", personal);
    expect(changePlace("dsd", meeting.href, meeting)).toBe(true);
    setProfile("dsd", { mode: "shared" });
    expect(isShared()).toBe(true);
    expect(profile().name).toBe("");
    expect(readPlaces("dsd")).toEqual([]);
    expect(changePlace("dsd", meeting.href, meeting)).toBe(false);
    expect(changed).toHaveBeenCalledTimes(2);
    stop();
    setProfile("dsd", personal);
    expect(readPlaces("dsd")).toEqual([]);
    expect(changed).toHaveBeenCalledTimes(2);
  });

  it("suggests a published next step using only the activity", () => {
    const item = { ...meeting, detail: "Test text", position: [0] };
    expect(nextIdea(item)).toEqual(nextIdea(meeting));
    expect(nextIdea(item)?.[2]).toBe("/work-packets?packet=meeting-access");
    expect(nextIdea({ ...meeting, href: "/work-through?example=notice" })?.[2]).toBe("/work-packets?packet=plain-language-notice");
    expect(nextIdea({ ...meeting, href: "/work-packets", kind: "packet" })).toBeNull();
  });

  it("leaves the page usable when data is corrupt or storage fails", () => {
    data.set("one-dsd-welcome-v1", "{");
    expect(isShared()).toBe(true);
    expect(profile().name).toBe("");
    vi.stubGlobal("localStorage", { getItem: () => { throw Error(); }, setItem: () => { throw Error(); } });
    expect(setProfile("dsd", personal)).toBe(false);
    expect(profile().mode).toBe("blocked");
  });
});
