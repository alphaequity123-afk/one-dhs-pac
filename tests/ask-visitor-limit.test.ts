import { beforeEach, describe, expect, it } from "vitest";
import { askAllowed, PER_INSTANCE, PER_VISITOR, resetAskLimits, visitorKey } from "@/lib/ask/visitor-limit";

describe("Ask's spending guard", () => {
  beforeEach(() => resetAskLimits());

  it("lets a busy person keep asking and stops a runaway script", () => {
    const start = 1_000_000;
    for (let i = 0; i < PER_VISITOR; i++) expect(askAllowed("a", start + i * 1000)).toBe(true);
    expect(askAllowed("a", start + PER_VISITOR * 1000)).toBe(false);
    // Someone else at another address is not affected.
    expect(askAllowed("b", start + PER_VISITOR * 1000)).toBe(true);
    // Ten minutes later the first visitor can ask again.
    expect(askAllowed("a", start + 11 * 60_000)).toBe(true);
  });

  it("caps the whole instance", () => {
    const start = 5_000_000;
    for (let i = 0; i < PER_INSTANCE; i++) expect(askAllowed(`v${i}`, start + i)).toBe(true);
    expect(askAllowed("new", start + PER_INSTANCE)).toBe(false);
  });

  it("reads the visitor's address from the first forwarded entry", () => {
    const headers: Record<string, string> = { "x-forwarded-for": "203.0.113.7, 10.0.0.1" };
    expect(visitorKey(name => headers[name] ?? null)).toBe("203.0.113.7");
    expect(visitorKey(() => null)).toBe("unknown");
  });

  it("is applied before any question is answered", async () => {
    const { readFileSync } = await import("node:fs");
    const route = readFileSync("app/api/ask/route.ts", "utf8");
    expect(route.indexOf("askAllowed(")).toBeGreaterThan(0);
    expect(route.indexOf("askAllowed(")).toBeLessThan(route.indexOf("Body.safeParse("));
  });
});
