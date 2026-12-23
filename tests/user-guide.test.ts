import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MENU } from "@/lib/menu";

/** "How to use One DSD" names buttons, sections and pages. Each name has to be the one staff see. */
const guide = readFileSync("app/user-guide/dsd-guide.tsx", "utf8");
const read = (file: string) => readFileSync(file, "utf8");

describe("How to use One DSD", () => {
  it("opens with what changed, then what staff need", () => {
    expect(guide.indexOf('id="whats-new"')).toBeGreaterThan(-1);
    expect(guide.indexOf('id="whats-new"')).toBeLessThan(guide.indexOf('id="doorways-title"'));
  });

  it("maps every place in the menu", () => {
    const map = guide.slice(guide.indexOf("const MAP"), guide.indexOf("const SCENARIOS"));
    for (const [, label] of MENU) expect(map, label).toContain(`title: "${label}"`);
  });

  it("uses the names Ask shows", () => {
    expect(guide).not.toMatch(/You might also ask|Copy answer/);
    const ask = read("components/ask-form.tsx");
    for (const name of ["Supporting excerpt", "Copy", "Share"]) expect(ask, name).toContain(name);
  });

  it("uses the names on the work plan, the main pages and the page feedback", () => {
    const plan = read("components/equity-toolkit/equity-goal-experience.tsx");
    for (const name of ["Three-goal work plan", "Download Word document"]) {
      expect(plan, name).toContain(name);
      expect(guide, name).toContain(name);
    }
    expect(read("components/quality-feedback.tsx")).toContain("Help improve");
    expect(read("lib/essentials/render.ts")).toContain(">Saved<");
  });

  it("sends people looking for a role to the role finder", () => {
    expect(guide).toContain('href="/support/right-person"');
    expect(existsSync("app/support/right-person/page.tsx")).toBe(true);
  });

  it("does not claim more than has been checked", () => {
    expect(guide).not.toMatch(/Every page works with a keyboard and a screen reader|two-minute/);
  });
});
