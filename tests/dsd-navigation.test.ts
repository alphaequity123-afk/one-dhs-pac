import { describe, expect, it } from "vitest";
import { mainLinks, currentSection, programLinks } from "../lib/essentials/navigation";
import { render } from "../lib/essentials/render";
import { views } from "../lib/essentials/content";

describe("One DSD shared navigation", () => {
  it("uses the same primary links on every compact hub and full page", () => {
    expect(mainLinks.map(([name]) => name)).toEqual([
      "Home", "Your work", "Across DHS", "Learn", "Leadership", "Workplace", "Communities", "Topics A–Z",
    ]);
    for (const view of views) {
      const html = render(view);
      const header = html.split('<nav aria-label="Main navigation">')[1].split('</nav>')[0];
      expect([...header.matchAll(/href="([^"]+)"/g)].map(m => m[1])).toEqual(mainLinks.map(([,url]) => url));
      expect(header.match(/aria-current/g)?.length ?? 0).toBeLessThanOrEqual(1);
    }
    expect(programLinks.map(([,url]) => url)).toEqual(expect.arrayContaining(["/start", "/culture-navigator", "/audio-library", "/library", "/support"]));
  });
  it.each([
    ["/learn/leadership/styles", "/learn/leadership"],
    ["/learn/tools", "/learn"],
    ["/courses/basics", "/learn"],
    ["/program-integrity", "/learn"],
    ["/r/dhs-equity-analysis-toolkit", "/learn"],
    ["/document-review", "/work"],
    ["/work-packets", "/work"],
    ["/minnesota-communities/latino", "/minnesota-communities"],
    ["/r/community-african-american", "/minnesota-communities"],
    ["/one-dsd/amplify/inside-dsd", "/one-dsd/workplace"],
    ["/workplace-notes", undefined],
  ])("highlights the parent of %s", (path, expected) => {
    expect(currentSection(path)).toBe(expected);
  });
});
