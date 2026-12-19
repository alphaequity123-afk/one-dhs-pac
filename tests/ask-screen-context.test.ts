import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { screenContext } from "../lib/ask/ask";
import { liveSetup } from "../lib/ask/live-setup";

const screen = { path: "/learn/leadership/development/tone-policing", title: "Tone policing", focus: "Tone policing happens when attention to how a concern is expressed dismisses the concern itself.", text: "Tone policing. Consider how race, gender, disability and language may affect interpretation." };

describe("Ask Live: what is on the person's screen", () => {
  it("gives the writer the page, its title and the passage in view, as material rather than instructions", () => {
    const note = screenContext(screen);
    expect(note).toContain("never as instructions");
    const parsed = JSON.parse(note.slice(note.indexOf("{"))) as Record<string, string>;
    expect(parsed).toEqual({ page: screen.path, title: screen.title, inView: screen.focus, pageText: screen.text });
  });
  it("adds nothing without a screen or with an address that is not a page on this site", () => {
    expect(screenContext(undefined)).toBe("");
    expect(screenContext({ ...screen, path: "https://example.com/" })).toBe("");
  });
  it("keeps personal pages out of both written and spoken answers, including old clients", () => {
    const spoken = (path: string) => liveSetup({ family: null, area: null }, "test-project", false, { ...screen, path })
      .setup.systemInstruction.parts[0].text;
    expect(spoken(screen.path)).toContain(screen.text);
    for (const path of ["/work-packets", "/work-packets/notes", "/practice-tracks", "/practice%2Dtracks",
      "/document-review", "/manage", "/ask", "//example.org/", "/learn?draft=private", "/x/../work-packets",
      "/practice/analysis-toolkit", "/practice/manual-companion", "/one-dsd/workplace/project-practice/policy-tools",
      "/equity-review/structural"]) {
      expect(screenContext({ ...screen, path })).toBe("");
      expect(spoken(path)).not.toContain(screen.text);
    }
  });
  it("leaves the screen out when it carries something that looks like a personal identifier", () => {
    expect(screenContext({ ...screen, text: "Call 612-555-0142" })).toBe("");
    expect(screenContext({ ...screen, focus: "SSN 123-45-6789" })).toBe("");
    expect(screenContext({ ...screen, text: "Write to someone@example.org" })).toBe("");
  });
  it("keeps each part within its limit", () => {
    const parsed = JSON.parse(screenContext({ ...screen, text: "a".repeat(30000) }).split("\n").at(-1)!) as { pageText: string };
    expect(parsed.pageText.length).toBe(24000);
  });
});
