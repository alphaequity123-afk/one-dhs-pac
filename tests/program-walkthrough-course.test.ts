import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AuthoredLessonSchema, authoredLessonProblems } from "../lib/kb/authored-courses";
import { APPLICATION_PAGES, ONE_DSD_FRONT_DOOR_PAGES, isApplicationPage } from "../lib/kb/application-pages";
import { paths as frontDoorPaths } from "../lib/essentials/content";
import { INTRODUCTION_PATH, nextIntroductionPart } from "../components/introduction-path";
import { WALKTHROUGH_PATH, walkthrough, walkthroughHrefs, walkthroughLinks, walkthroughNav, walkthroughStop, walkthroughStops } from "../lib/program/walkthrough";
import { blockStrings } from "../lib/rise/text";
import { sections as weeklySections } from "../lib/essentials/featured";

/**
 * "A walk through the program": One DSD's front page in twelve stops, the second of the four parts that
 * introduce the program. It is shown in the Rise view from its own file and is not a catalog record.
 */
const source = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const text = (stop: (typeof walkthroughStops)[number]) => [stop.title, stop.summary, ...stop.blocks.flatMap(block => blockStrings(block))].join("\n").replace(/<[^>]+>/g, " ");
const all = [walkthrough.summary, ...walkthrough.description, ...walkthrough.outcomes, ...walkthroughStops.map(text)].join("\n");

describe("the walk through the program", () => {
  it("is twelve stops in three parts, each a valid lesson in the Rise format", () => {
    expect(walkthrough.sections.map(section => [section.title, section.lessons.length])).toEqual([["The front door", 5], ["The ten doors", 4], ["What it adds up to", 3]]);
    expect(walkthroughStops).toHaveLength(12);
    for (const stop of walkthroughStops) expect(AuthoredLessonSchema.safeParse(stop).success, stop.id).toBe(true);
    expect(authoredLessonProblems(walkthroughStops.map(stop => AuthoredLessonSchema.parse(stop)))).toEqual([]);
    expect(new Set(walkthroughStops.map(stop => stop.id)).size).toBe(12);
    for (const stop of walkthroughStops) expect(stop.id, stop.title).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  });

  it("gives every stop its four scenes, one practice situation, three points to keep and something to try", () => {
    for (const stop of walkthroughStops) {
      const kinds = stop.blocks.map(block => block.kind);
      expect(kinds, stop.id).toEqual(["html", "html", "html", "html", "html", "statement", "continue", "scenario", "numbered", "html"]);
      const scenario = stop.blocks.find(block => block.kind === "scenario")!;
      expect(scenario.options, stop.id).toHaveLength(4);
      expect(scenario.options.filter(option => option.best), stop.id).toHaveLength(1);
      expect(new Set(scenario.options.map(option => option.feedback)).size, stop.id).toBe(4);
      const points = stop.blocks.find(block => block.kind === "numbered")!;
      expect(points.heading === "Keep these in mind" && points.items.length === 3, stop.id).toBe(true);
      const last = stop.blocks.at(-1)!;
      expect(last.kind === "html" && last.heading, stop.id).toBe("Try it");
    }
    // The recommended response is not always in the same place.
    const places = walkthroughStops.map(stop => stop.blocks.find(block => block.kind === "scenario")!.options.findIndex(option => option.best));
    expect(new Set(places).size).toBe(4);
  });

  it("is voluntary and unscored, and says only what the application does about privacy", () => {
    expect(all).toContain("Nothing is scored.");
    expect(all.replace("Nothing is scored.", "")).not.toMatch(/\b(?:scor(?:ed|es|ing)|grad(?:e|es|ing)|quiz|required|mandatory|certificate|your result|track(?:ed|ing))\b/i);
    expect(all).not.toMatch(/—/);
    // The page visit totals (AGENTS.md): pages are counted by month, people never.
    expect(all).toContain("It counts pages. It never counts people.");
    expect(all).toContain("There’s no account behind that greeting. No sign-in.");
    expect(all).not.toMatch(/\bpilot\b|\bworkgroup\b|\bIT\b/);
  });

  it("names the eight parts of the weekly picks and who each is for, and none of the picks, which change every Monday", () => {
    const parts = weeklySections("dsd");
    expect(parts).toHaveLength(8);
    const stop = text(walkthroughStop("whats-here-for-you")!);
    const lower = (value: string) => value[0].toLowerCase() + value.slice(1);
    for (const part of parts) {
      expect(stop, part.name).toContain(`${part.name}, ${lower(part.who)}`);
      // A part with one standing pick (Begin with equity, Communities) may be described by it; a rotating pick is never named at this stop.
      if (part.picks.length > 1) for (const pick of part.picks) expect(stop, pick.title).not.toContain(pick.title);
    }
  });

  it("links only to pages of the application or to published records, and every link is followed", () => {
    const hrefs = [...new Set(walkthroughStops.flatMap(stop => walkthroughHrefs(stop.blocks)))];
    expect(hrefs.length).toBeGreaterThan(30);
    for (const href of hrefs) expect(isApplicationPage(href) || /^\/r\/[a-z0-9-]+$/.test(href), href).toBe(true);
    for (const stop of walkthroughStops) expect(Object.keys(walkthroughLinks(stop.blocks)).sort(), stop.id).toEqual(walkthroughHrefs(stop.blocks).sort());
    // Every stop but the first two parts of the page that have no page of their own ends with something to open.
    for (const stop of walkthroughStops) expect(walkthroughHrefs(stop.blocks).length, stop.id).toBeGreaterThanOrEqual(1);
  });

  it("has a page for the course and one for each stop, under the introduction, for One DSD only", () => {
    expect(walkthroughNav.href).toBe(WALKTHROUGH_PATH);
    expect(walkthroughNav.lessons.map(lesson => lesson.href)).toEqual(walkthroughStops.map(stop => `/program-introduction/walkthrough/${stop.id}`));
    expect(walkthroughNav.lessons.every(lesson => lesson.tracked)).toBe(true);
    for (const page of ["app/program-introduction/walkthrough/page.tsx", "app/program-introduction/walkthrough/[stop]/page.tsx"]) {
      const code = source(page);
      expect(code, page).toContain('if (unitId() !== "dsd") notFound();');
      expect(code, page).toMatch(/Rise(?:CourseOverview|LessonView)/);
    }
    expect(source("app/program-introduction/walkthrough/[stop]/page.tsx")).toContain("generateStaticParams");
  });
});

describe("the four parts that introduce the program", () => {
  it("are in the owner's order, and each leads to the next", () => {
    expect(INTRODUCTION_PATH.map(part => [part.id, part.href])).toEqual([
      ["introduction", "/program-introduction"],
      ["walkthrough", "/program-introduction/walkthrough"],
      ["way-we-work", "/r/what-brings-us-here"],
      ["community-briefs", "/minnesota-communities#directory"],
    ]);
    expect(nextIntroductionPart("introduction")?.id).toBe("walkthrough");
    expect(nextIntroductionPart("walkthrough")?.id).toBe("way-we-work");
    expect(nextIntroductionPart("community-briefs")).toBeUndefined();
  });

  it("are shown on the introduction, for One DSD, outside the narrated segments", () => {
    const page = source("app/program-introduction/page.tsx");
    expect(page).toContain('{unit.id === "dsd" ? <IntroductionPath current="introduction" /> : null}');
    expect(page.indexOf("<IntroductionPath")).toBeLessThan(page.indexOf("<ProgramIntroduction />"));
    expect(page).toContain("Next: {next.title}");
    // The walk through says where it sits, too, and the last stop hands off to the part that follows.
    expect(source("app/program-introduction/walkthrough/page.tsx")).toContain('<IntroductionPath current="walkthrough" />');
    expect(text(walkthroughStop("where-would-you-like-to-begin")!)).toContain("Next is What Brings Us Here");
  });

  it("names a course the catalog publishes", () => {
    const file = "data/kb/resources.jsonl";
    if (!existsSync(file)) return;
    const rows = readFileSync(file, "utf8").split("\n").filter(Boolean).map(line => JSON.parse(line) as { slug: string; status: string });
    expect(rows.some(row => row.slug === "what-brings-us-here" && row.status === "published")).toBe(true);
  });
});

describe("pages of the application a lesson may link to", () => {
  it("each exist: a page file under app/, or a front-door page", () => {
    const frontDoor = new Set<string>(Object.values(frontDoorPaths));
    for (const path of APPLICATION_PAGES) {
      const file = ["page.tsx", "route.ts"].some(name => existsSync(new URL(`../app${path}/${name}`, import.meta.url)));
      expect(file || frontDoor.has(path) || ONE_DSD_FRONT_DOOR_PAGES.includes(path), path).toBe(true);
    }
    expect([...APPLICATION_PAGES]).toEqual([...APPLICATION_PAGES].sort());
    for (const path of ONE_DSD_FRONT_DOOR_PAGES) expect(APPLICATION_PAGES as readonly string[], path).toContain(path);
    // The two releases hold different front doors. On One DSD's, those pages are served by it.
    if (frontDoor.has("/across-dhs")) for (const path of ONE_DSD_FRONT_DOOR_PAGES) expect(frontDoor.has(path), path).toBe(true);
    else expect(frontDoor.has("/areas")).toBe(true);
  });

  it("follows a listed page, with or without a fragment, and nothing else", () => {
    expect(isApplicationPage("/learn")).toBe(true);
    expect(isApplicationPage("/minnesota-communities#directory")).toBe(true);
    for (const href of ["/", "/learn/", "/learn?view=role", "/learnx", "/manage", "//evil.example/learn", "https://example.com/learn", "/learn#a b", "/Learn", "/learn/../manage", "javascript:alert(1)"]) expect(isApplicationPage(href), href).toBe(false);
  });

  it("leaves catalog lessons as they were: only a published record's address is followed there", () => {
    const rich = source("components/rise/rich.tsx");
    expect(rich).toContain('current.startsWith("/r/") || isApplicationPage(current)');
    // The catalog page builds its links from published records alone (lib/kb/source-links.ts).
    const catalog = source("app/r/[slug]/page.tsx");
    expect(catalog).toContain("links={sourceLinks}");
    expect(catalog).not.toContain("application-pages");
  });
});
