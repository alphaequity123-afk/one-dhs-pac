import { describe, expect, it } from "vitest";
import { applyLinkRepairs, type LinkRepair } from "../lib/kb/link-repairs";
import type { ImportResource } from "../scripts/kb/build-import";
import bundle from "../data/editorial/link-repairs.json";

const row = (over: Partial<ImportResource>) => ({ slug: "a", body: "", summary: "", source_url: null, ...over }) as ImportResource;
const repair: LinkRepair = { before: "https://old.example/page", after: "https://new.example/page", review: { status: "accepted", date: "2026-11-15", evidence: "Fetched; 200." } };

describe("dead link repairs", () => {
  it("replaces the exact address in the text and the source link, and counts each replacement", () => {
    const { resources, replaced } = applyLinkRepairs([row({ body: "See https://old.example/page and https://old.example/page.", source_url: "https://old.example/page" }), row({ slug: "b", body: "Unrelated." })], [repair]);
    expect(resources[0].body).toBe("See https://new.example/page and https://new.example/page.");
    expect(resources[0].source_url).toBe("https://new.example/page");
    expect(resources[1].body).toBe("Unrelated.");
    expect(replaced[repair.before]).toBe(3);
  });
  it("refuses an unreviewed, unsafe or duplicate repair", () => {
    expect(() => applyLinkRepairs([], [{ ...repair, review: { ...repair.review, status: "pending" } }])).toThrow("Unreviewed");
    expect(() => applyLinkRepairs([], [{ ...repair, after: "http://new.example/page" }])).toThrow("Unsafe");
    expect(() => applyLinkRepairs([], [repair, repair])).toThrow("Duplicate");
  });
  it("ships only accepted repairs", () => {
    expect(() => applyLinkRepairs([], bundle.repairs)).not.toThrow();
    expect(bundle.repairs.length).toBeGreaterThan(0);
  });
});
