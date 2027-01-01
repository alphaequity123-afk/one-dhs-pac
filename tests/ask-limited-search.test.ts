import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const db = vi.hoisted(() => Object.assign(vi.fn(async () => []), { unsafe: vi.fn(async () => []) }));
vi.mock("@/lib/db", () => ({ databaseConfigured: () => true, sql: () => db }));
import { ask } from "@/lib/ask/ask";
import { aiConfigured } from "@/lib/ask/openai";
import { searchLibrary } from "@/lib/kb/library-search";

describe("Temporary local search", () => {
  beforeEach(() => {
    vi.stubEnv("PAC_LIMITED_SEARCH", "1");
    vi.stubEnv("AI_PROVIDER", "openai");
    vi.stubEnv("OPENAI_API_KEY", "unused-test-credential");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Unexpected external request")));
    db.mockClear();
  });
  afterEach(() => {
    try { expect(fetch).not.toHaveBeenCalled(); }
    finally { vi.unstubAllGlobals(); vi.unstubAllEnvs(); }
  });

  it("keeps published dashboard evidence and citations, even with a configured provider", async () => {
    expect(aiConfigured()).toBe(false);
    const answer = await ask("Employment First data dashboards");
    expect(answer.outcome).toBe("answered");
    expect(answer.citations[0].slug).toBe("agency-metric-employment-first-data-dashboards");
    expect(answer.answer.length).toBeGreaterThan(30);
    vi.stubEnv("PAC_LIMITED_SEARCH", "0");
    expect(aiConfigured()).toBe(true);
  });

  it("uses local keyword search and handles an empty result without calling the writer", async () => {
    expect(await searchLibrary("zzzxrwqv")).toEqual([]);
    expect(db).toHaveBeenCalled();
    const result = await ask("zzzxrwqv", [], () => {});
    expect(result.outcome).toBe("no_evidence");
    expect(result.citations).toEqual([]);
    expect(result.answer).toContain("Library");
  });

  it("does not present private page or file text as a published answer", async () => {
    const screen = { path: "/work/equity-data", title: "Fixture label", text: "Fixture body" };
    for (const result of [
      await ask("Explain this chart", [], undefined, { screen }),
      await ask("Summarize this page", [], undefined, { spoken: true }),
      await ask("What does my file say?", [], undefined, { attachment: screen }),
    ]) {
      expect(result.outcome).toBe("unavailable");
      expect(result.citations).toEqual([]);
      expect(JSON.stringify(result)).not.toContain("Fixture");
    }
  });
});
