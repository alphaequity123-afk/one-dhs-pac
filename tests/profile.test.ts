import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanName, clearDeviceDrafts, deviceDrafts, isShared, onProfileChange, placeFrom, profile, readPlace, rememberPlace,
  setProfile, suggestionFor,
} from "../public/profile.js";

// Ported from the December 2026 welcome (tests/profile.test.ts), adapted to the 2027 place memory.
const personal = { name: "  Sam  ", mode: "personal", automatic: true, tips: true } as const;

describe("a browser welcome is separate from private work", () => {
  const data = new Map<string, string>();
  const tab = new Map<string, string>();
  const store = (map: Map<string, string>) => ({
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
  });
  beforeEach(() => {
    data.clear();
    tab.clear();
    vi.stubGlobal("window", new EventTarget());
    vi.stubGlobal("document", { body: { dataset: { program: "dsd" } } });
    const local = store(data), session = store(tab);
    vi.stubGlobal("localStorage", new Proxy(local, { ownKeys: () => [...data.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) }));
    vi.stubGlobal("sessionStorage", new Proxy(session, { ownKeys: () => [...tab.keys()], getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("starts without a name or remembered place, and keeps each app separate", () => {
    expect(profile().mode).toBe("new");
    expect(profile().automatic).toBe(false);
    expect(readPlace()).toBeNull();
    expect(data.size).toBe(0);
    expect(setProfile("dsd", personal)).toBe(true);
    expect(profile().name).toBe("Sam");
    expect(profile("dhs").mode).toBe("new");
    expect(profile("dhs").name).toBe("");
    setProfile("dhs", { mode: "skip", name: "not kept" });
    expect(profile("dhs")).toEqual({ mode: "skip", name: "", automatic: false, tips: false });
    expect(profile().tips).toBe(true);
    expect([...data.keys()].sort()).toEqual(["one-dhs-welcome-v1", "one-dsd-welcome-v1"]);
  });

  it("keeps a preferred name plain: no control or direction characters, one line, 40 characters", () => {
    expect(cleanName("\u202eBetsy\u0000\n  Ann\u200b")).toBe("Betsy Ann");
    expect(cleanName("x".repeat(60))).toHaveLength(40);
    expect(Array.from(cleanName("é".repeat(50)))).toHaveLength(40);
    expect(cleanName(42)).toBe("");
    setProfile("dsd", { mode: "personal", name: "<b>Bee</b>\u2066" });
    expect(profile().name).toBe("<b>Bee</b>");
  });

  it("remembers one page by address and title only, never a query, Ask or a personal page", () => {
    setProfile("dsd", personal);
    expect(rememberPlace("dsd", "/learn/equity-in-practice", "Equity in Practice · One DSD People, Access and Culture")).toBe(true);
    expect(readPlace()).toEqual({ href: "/learn/equity-in-practice", title: "Equity in Practice" });
    for (const path of ["/", "/ask", "/journal", "/personal-settings", "/manage", "/api/ask", "/library?q=secret", "//evil.test/x", "/x/../journal", "/a b"])
      expect(placeFrom(path, "Title")).toBeNull();
    expect(placeFrom("/learn", "Page unavailable")).toBeNull();
    expect(placeFrom("/learn.html", "Learn · One DSD")).toEqual({ href: "/learn", title: "Learn" });
    expect(rememberPlace("dsd", "/library?q=a+client+name", "Library")).toBe(false);
    expect(readPlace()?.href).toBe("/learn/equity-in-practice");
    data.set("one-dsd-place-v1", JSON.stringify({ href: "javascript:alert(1)", title: "x" }));
    expect(readPlace()).toBeNull();
  });

  it("remembers nothing unless the person chose a personal device and a remembered place", () => {
    expect(rememberPlace("dsd", "/learn", "Learn")).toBe(false);
    setProfile("dsd", { mode: "skip" });
    expect(rememberPlace("dsd", "/learn", "Learn")).toBe(false);
    setProfile("dsd", { ...personal, automatic: false });
    expect(rememberPlace("dsd", "/learn", "Learn")).toBe(false);
    expect(data.has("one-dsd-place-v1")).toBe(false);
  });

  it("clears the name, the place and this tab's work in shared mode, and blocks stale writes", () => {
    const changed = vi.fn();
    const stop = onProfileChange(changed);
    setProfile("dsd", personal);
    rememberPlace("dsd", "/learn", "Learn");
    for (const key of ["racism-practice:x", "leadership-development:y:v1", "dsd-organizational-culture-workbook-v1", "one-dhs-journal-handoff-v1", "one-dhs-ask-review-draft-v1", "ask-last-screen", "unrelated"])
      tab.set(key, "private words");
    setProfile("dsd", { mode: "shared" });
    expect(isShared()).toBe(true);
    expect(profile().name).toBe("");
    expect(data.has("one-dsd-place-v1")).toBe(false);
    expect([...tab.keys()]).toEqual(["unrelated"]);
    expect(rememberPlace("dsd", "/learn", "Learn")).toBe(false);
    expect(JSON.stringify([...data.values()])).not.toContain("Sam");
    expect(changed).toHaveBeenCalledTimes(2);
    stop();
    setProfile("dsd", personal);
    expect(readPlace()).toBeNull();
    expect(changed).toHaveBeenCalledTimes(2);
  });

  it("forgetting clears the name and place and the welcome does not ask again", () => {
    setProfile("dsd", personal);
    rememberPlace("dsd", "/learn", "Learn");
    setProfile("dsd", { mode: "skip" });
    expect(profile()).toEqual({ mode: "skip", name: "", automatic: false, tips: false });
    expect(data.has("one-dsd-place-v1")).toBe(false);
    expect(JSON.stringify([...data.values()])).not.toContain("Sam");
  });

  it("lists and clears unprotected tool drafts only when asked", () => {
    for (const key of ["pac-three-goal-plan:dsd", "one-dsd-structural-review-draft", "elearning:course:1:at", "dsd-essentials-saved-v1", "one-dsd-welcome-v1"]) data.set(key, "x");
    expect(deviceDrafts().sort()).toEqual(["dsd-essentials-saved-v1", "elearning:course:1:at", "one-dsd-structural-review-draft", "pac-three-goal-plan:dsd"]);
    setProfile("dsd", { mode: "shared" });
    expect(deviceDrafts()).toHaveLength(4);
    clearDeviceDrafts();
    expect([...data.keys()]).toEqual(["one-dsd-welcome-v1"]);
  });

  it("suggests one published next step using only where the person left off", () => {
    expect(suggestionFor(null)).toBeNull();
    expect(suggestionFor({ href: "/learn/equity-in-practice", title: "x" })?.[2]).toBe("/culture-navigator");
    expect(suggestionFor({ href: "/practice/plain-language", title: "x" })?.[2]).toBe("/journal");
    expect(suggestionFor({ href: "/minnesota-communities/somali", title: "x" })?.[2]).toBe("/ask");
    expect(suggestionFor({ href: "/learner", title: "x" })).toBeNull();
    expect(suggestionFor({ href: "/glossary", title: "x" })).toBeNull();
  });

  it("leaves the page usable when data is corrupt or storage fails", () => {
    data.set("one-dsd-welcome-v1", "{");
    expect(isShared()).toBe(true);
    expect(profile().name).toBe("");
    vi.stubGlobal("localStorage", { getItem: () => { throw Error(); }, setItem: () => { throw Error(); }, removeItem: () => { throw Error(); } });
    expect(setProfile("dsd", personal)).toBe(false);
    expect(profile().mode).toBe("blocked");
    expect(rememberPlace("dsd", "/learn", "Learn")).toBe(false);
  });
});
