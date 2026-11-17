import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { leadershipResourceHref } from "../lib/agency/leadership-resource-links";
import source from "../data/leadership/source.json";
import { LeadershipSearchResults } from "../components/leadership-search-results";

describe("leadership resource connections", () => {
  it("connects every directory label to a distinct catalog resource and each crosswalk resource to a destination", () => {
    const hrefs = new Set<string>();
    let crosswalkEntries = 0;
    for (const page of source.pages) {
      for (const block of page.blocks) {
        if (block.style !== "Directoryitem") continue;
        const label = block.spans.map(span => span.text).join("");
        if (/^[LGR]\d+\s*·/u.test(label)) {
          const href = leadershipResourceHref(label);
          expect(href, label).toMatch(/^\/r\/.+/);
          hrefs.add(href!);
        } else if (page.id.startsWith("crosswalk")) {
          const resources = label.split("·")[1].split(" / ").map(title => title.trim());
          for (const title of resources) expect(leadershipResourceHref(title), title).toBeTruthy();
          crosswalkEntries++;
        }
      }
    }
    expect(hrefs.size).toBe(211);
    expect(crosswalkEntries).toBe(51);
    expect(leadershipResourceHref("unrecognized title")).toBeUndefined();
  });

  it("locates rewritten articles by original title as well as the new wording", () => {
    for (const query of ["mindset shift", "different starting point"]) {
      expect(renderToStaticMarkup(LeadershipSearchResults({ query }))).toContain('href="/learn/leadership/read/article_01"');
    }
    expect(renderToStaticMarkup(LeadershipSearchResults({ query: "unrelated-zzzzz" }))).toBe("");
  });
});
