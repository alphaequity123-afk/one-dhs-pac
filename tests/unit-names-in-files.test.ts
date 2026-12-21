import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { calendarFile, type FollowUp } from "../lib/manual-companion/automation";

vi.mock("next/link", () => ({ default: ({ href, children }: { href: string; children: ReactNode }) => createElement("a", { href }, children) }));

const item: FollowUp = { id: "a", page: "Case management", area: "Access", question: "Confirm the interpreter", finding: "", owner: "", status: "Open", note: "", due: "2026-12-04" };

describe("each application names itself in files and help links", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

  for (const [unit, short] of [["dhs", "One DHS"], ["dsd", "One DSD"]] as const) {
    it(`${short}: structural review download names`, async () => {
      vi.stubEnv("PAC_UNIT", unit);
      const { structuralFileName } = await import("../components/equity-toolkit/structural-review-workspace");
      const prefix = short.replace(" ", "-");
      expect(structuralFileName("report-word")).toBe(`${prefix}-Structural-Review.docx`);
      expect(structuralFileName("report-html")).toBe(`${prefix}-Structural-Review.html`);
      expect(structuralFileName("working-copy")).toBe(`${prefix}-Structural-Review-Working-Copy.json`);
      expect(structuralFileName("notes")).toBe(`${prefix.toLowerCase()}-structural-review-notes.txt`);
    });
    it(`${short}: the Support page links to its own guide by name`, async () => {
      vi.stubEnv("PAC_UNIT", unit);
      const { default: Support } = await import("../app/support/page");
      const html = renderToStaticMarkup(createElement(Support));
      expect(html).toContain(`How to use ${short}</a>`);
      if (unit === "dhs") expect(html).not.toContain("How to use One DSD");
    });
    it(`${short}: the follow-up calendar file names the application that made it`, () => {
      vi.stubEnv("PAC_UNIT", unit);
      expect(calendarFile([item])).toContain(`PRODID:-//${short}//Practice Companion//EN`);
    });
  }

  it("does not point to a workspace this application does not have", () => {
    const source = readFileSync(new URL("../components/equity-toolkit/structural-review-workspace.tsx", import.meta.url), "utf8");
    expect(source).not.toContain("Consultant Workspace");
    expect(source).not.toMatch(/"One-DSD-|"one-dsd-structural-review-notes/);
  });
});
