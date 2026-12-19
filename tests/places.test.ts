import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { allowedPlace, changePlace, readPlaces, type Place } from "../public/places.js";
import { practiceExamples } from "../lib/flow-examples";

const meeting: Place = { href: practiceExamples[0].href, kind: "guide", position: [1], detail: "Planning meeting" };
const notice: Place = { ...meeting, href: practiceExamples[1].href, detail: "Notice" };

describe("returning to a place by choice", () => {
  const data = new Map<string, string>();
  beforeEach(() => {
    data.clear();
    vi.stubGlobal("window", new EventTarget());
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
      removeItem: (key: string) => data.delete(key),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("keeps both examples separately, updates their order and isolates each application", () => {
    expect(readPlaces("dsd")).toEqual([]);
    expect(data.size).toBe(0);
    changePlace("dsd", meeting.href, meeting);
    changePlace("dsd", notice.href, notice);
    changePlace("dhs", notice.href, notice);
    const later = { ...meeting, position: [2] };
    changePlace("dsd", later.href, later);
    expect(readPlaces("dsd")).toEqual([later, notice]);
    expect(readPlaces("dhs")).toEqual([notice]);
    changePlace("dsd", later.href);
    changePlace("dsd", notice.href);
    expect(data.has("one-dsd-places-v1")).toBe(false);
    expect(readPlaces("dhs")).toEqual([notice]);
  });

  it("limits the list to the three most recent activities", () => {
    for (const href of [meeting.href, notice.href, "/practice-tracks", "/culture-navigator"])
      changePlace("dhs", href, { ...meeting, href });
    expect(readPlaces("dhs").map(p => p.href)).toEqual(["/culture-navigator", "/practice-tracks", notice.href]);
  });

  it("keeps published learning context and rejects untrusted destinations or private queries", () => {
    for (const href of ["/learn?task=engage-community&family=managers", "/r/assertive-communication--part-2?path=engage-community", "/trainings/cultural-humility?version=all-staff", "/learn/leadership/courses/lo-c01", "/learn/leadership?full=1"])
      expect(allowedPlace(href)).toBe(true);
    for (const href of ["//bad.invalid", "javascript:alert(1)", "/r/../../manage", "/r/%2f%2fbad", "/ask", "/manage/login", "/work-packets?context=notes", "/learn?q=names", "/work-through?example=meeting&note=private", "/r/course?path=demo#text", "/library?search=x"]) {
      expect(allowedPlace(href)).toBe(false);
      expect(changePlace("dhs", href, { ...meeting, href })).toBe(false);
    }
    expect(readPlaces("dhs")).toEqual([]);
  });

  it("fails safely when stored values are malformed or storage is blocked", () => {
    const key = "one-dhs-places-v1";
    data.set(key, "{");
    expect(readPlaces("dhs")).toEqual([]);
    data.set(key, JSON.stringify([null, {}, { ...meeting, position: [1, "notes"] }, { ...notice, position: [-2] }, notice]));
    expect(readPlaces("dhs")).toEqual([notice]);
    vi.stubGlobal("localStorage", { getItem: () => { throw Error(); }, setItem: () => { throw Error(); } });
    expect(readPlaces("dhs")).toEqual([]);
    expect(changePlace("dhs", meeting.href, meeting)).toBe(false);
  });
});
