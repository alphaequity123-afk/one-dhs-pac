import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Owner rule: the leadership program does not use the MMB leader-competency labels, article counts or DEI wording.
const RETIRED = /Leading Self|Leading Others|Leading the Organization|Leading Outside the Organization|Getting Work Done|Leading with DE[AI]+|\b51 articles/;
const FILES = [
  "app/learn/leadership/page.tsx", "app/learn/leadership/courses/page.tsx", "app/learn/leadership/courses/deep-course.tsx",
  "app/learn/leadership/courses/[slug]/page.tsx", "app/learn/leadership/courses/feature/[part]/page.tsx", "app/learn/page.tsx",
  "app/library/page.tsx", "components/leadership-search-results.tsx", "lib/kb/leadership-resources.ts", "lib/workforce/matrix.ts",
  "data/leadership/source.json", "lib/leadership/collection/leadership.json", "lib/leadership/collection/feature.json",
  "lib/leadership/collection/films.json", "lib/leadership/deep/courses.json", "data/leadership/practice.json", "data/blocks/_taxonomy.json",
];

describe("leadership wording", () => {
  it.each(FILES)("%s uses the program's own area names", file => {
    const text = readFileSync(file, "utf8").replace(/^\s*(\/\/|\*).*$/gm, "");
    expect(text.match(RETIRED)?.[0]).toBeUndefined();
  });
});

describe("leadership films", () => {
  // Owner rule: films are named by subject, never numbered ("Film 2", "Film 3 of 4").
  it.each(["app/learn/leadership/courses/page.tsx", "app/learn/leadership/courses/feature/[part]/page.tsx", "lib/leadership/collection/films.json"])("%s does not number the films", file => {
    const text = readFileSync(file, "utf8");
    expect(text.match(/\bFilm \d|Film \{|of \{series\.length\}|Leadership film \$|Style \d+ ·/)?.[0]).toBeUndefined();
  });
});
