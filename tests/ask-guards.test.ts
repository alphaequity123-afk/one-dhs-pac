import { afterEach, describe, expect, it, vi } from "vitest";
import { logGuards, observeGuard, skipGuard, type GuardReport } from "../lib/ask/guards";

afterEach(() => { vi.restoreAllMocks(); });

describe("observing a safeguard", () => {
  it("records a guard that changed the answer", () => {
    const into: GuardReport = {};
    const out = observeGuard("stated_scope", "before", "before and after", into);
    expect(out).toBe("before and after");
    expect(into.guard_stated_scope).toBe(1);
    expect(into.guard_stated_scope_chars).toBe(10);
  });

  it("records a guard that left the answer alone", () => {
    const into: GuardReport = {};
    const out = observeGuard("case_facts", "same", "same", into);
    expect(out).toBe("same");
    expect(into.guard_case_facts).toBe(0);
    expect(into).not.toHaveProperty("guard_case_facts_chars");
  });

  it("records a negative count when a guard removed text", () => {
    const into: GuardReport = {};
    observeGuard("unsupported_specifics", "ninety days", "some days", into);
    expect(into.guard_unsupported_specifics_chars).toBe(-2);
  });

  it("marks a guard that did not apply to this question", () => {
    const into: GuardReport = {};
    skipGuard("stated_scope", into);
    expect(into.guard_stated_scope).toBe(-1);
  });

  it("tells silence apart from not applying", () => {
    const into: GuardReport = {};
    observeGuard("a", "x", "x", into);
    skipGuard("b", into);
    expect(into.guard_a).toBe(0);
    expect(into.guard_b).toBe(-1);
  });
});

describe("the log line", () => {
  it("separates fired, silent and skipped", () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const into: GuardReport = {};
    observeGuard("policy_attribution", "a", "ab", into);
    observeGuard("case_facts", "a", "a", into);
    skipGuard("stated_scope", into);
    logGuards(into);
    expect(info).toHaveBeenCalledOnce();
    const logged = JSON.parse(info.mock.calls[0][0] as string);
    expect(logged.event).toBe("ask_guards");
    expect(logged.fired).toEqual(["policy_attribution"]);
    expect(logged.silent).toEqual(["case_facts"]);
    expect(logged.skipped).toEqual(["stated_scope"]);
  });

  it("carries no question or answer text", () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const into: GuardReport = {};
    observeGuard("case_facts", "a private question", "a private answer", into);
    logGuards(into);
    const line = info.mock.calls[0][0] as string;
    expect(line).not.toContain("private");
  });

  it("says nothing when no guard ran", () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    logGuards({ total_ms: 120 });
    expect(info).not.toHaveBeenCalled();
  });

  it("ignores the character counts when listing guards", () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    const into: GuardReport = {};
    observeGuard("citations", "a", "ab", into);
    logGuards(into);
    const logged = JSON.parse(info.mock.calls[0][0] as string);
    expect(logged.fired).toEqual(["citations"]);
  });
});
