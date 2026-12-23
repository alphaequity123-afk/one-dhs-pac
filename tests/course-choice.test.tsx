import { existsSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CourseChoice } from "@/components/course-choice";
import data from "@/data/support/course-choice.json";

const html = (slug: string) => renderToStaticMarkup(createElement(CourseChoice, { slug }));
const courses = data.pairs.flat();

describe("choosing between similar courses", () => {
  it("shows both courses of a pair on each of them, and nothing on any other course", () => {
    for (const pair of data.pairs) for (const course of pair) {
      const page = html(course.slug);
      for (const other of pair) if (other.slug !== course.slug) expect(page).toContain(`href="/r/${other.slug}"`);
      expect(page).not.toContain(`href="/r/${course.slug}"`);
    }
    expect(html("working-with-an-interpreter")).toBe("");
  });

  it("names a course in two pairs once", () => {
    const page = html("from-noticing-to-shifting");
    expect(page.match(/<li>/g)).toHaveLength(3);
  });

  it("uses each course's own title from the Library", () => {
    const kb = "data/kb/resources.jsonl";
    if (!existsSync(kb)) return;
    const titles = new Map(readFileSync(kb, "utf8").split("\n").filter(Boolean).map(line => { const r = JSON.parse(line); return [r.slug, r.title]; }));
    for (const course of courses) expect(titles.get(course.slug), course.slug).toBe(course.title);
  });

  it("is on the course page", () => {
    expect(readFileSync("app/r/[slug]/page.tsx", "utf8")).toContain("<CourseChoice slug={resource.slug} />");
  });
});
