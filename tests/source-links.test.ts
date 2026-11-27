import { describe, it, expect } from "vitest";
import { canonicalLegacyPath, extractLegacyPaths, resolvePublishedLegacyLinks } from "../lib/kb/source-link-paths";

describe("published legacy source links", () => {
  it("extracts local source paths without capturing a path inside an external URL", () => {
    expect(extractLegacyPaths("Toolkit (/c/dhs-equity-analysis-toolkit). Visit https://example.org/c/not-local and /courses/example/lesson-one.")).toEqual(["/c/dhs-equity-analysis-toolkit", "/courses/example/lesson-one"]);
  });
  it("resolves the verified course alias and a child's actual generated slug", () => {
    const paths = ["/c/example", "/courses/example/lesson-one"];
    expect(resolvePublishedLegacyLinks(paths, [
      { legacy_href: "/courses/example", slug: "example", status: "published" },
      { legacy_href: "/courses/example/lesson-one", slug: "example-lesson-one-2", status: "published" },
    ])).toEqual({ "/c/example": "/r/example", "/courses/example/lesson-one": "/r/example-lesson-one-2" });
  });
  it("resolves current resource links only while their canonical record is published", () => {
    const paths = extractLegacyPaths("Use the [course](/r/current-course) and [old draft](/r/draft).");
    expect(resolvePublishedLegacyLinks(paths, [
      { legacy_href: "/courses/current-course", slug: "current-course", status: "published" },
      { legacy_href: "/courses/draft", slug: "draft", status: "unpublished" },
    ])).toEqual({"/r/current-course":"/r/current-course"});
  });
  it("does not guess missing, unpublished or ambiguous destinations", () => {
    expect(resolvePublishedLegacyLinks(["/courses/missing", "/courses/draft", "/minnesota-communities/example"], [
      { legacy_href: "/courses/draft", slug: "draft", status: "unpublished" },
      { legacy_href: "/minnesota-communities/example", slug: "community-example", status: "published" },
      { legacy_href: "/minnesota-communities/example", slug: "community-example-section", status: "published" },
    ])).toEqual({});
  });
  it("preserves exact fragments and rejects unsafe relative paths", () => {
    expect(canonicalLegacyPath("/c/example#part-2")).toBe("/courses/example#part-2");
    for (const path of ["//example.org/path", "/courses/../admin", "/courses/a\\b", "javascript:alert(1)"]) expect(canonicalLegacyPath(path)).toBeUndefined();
    expect(resolvePublishedLegacyLinks(["/courses/example#part-2"], [{ legacy_href: "/courses/example", slug: "example", status: "published" }])).toEqual({});
  });
});
