import { renderToStaticMarkup } from "react-dom/server";
import { existsSync, readFileSync } from "node:fs";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ databaseConfigured: () => false, sql: () => { throw new Error("no database in tests"); } }));
import Hub, { metadata as hubTitle } from "@/app/learn/equity-toolkit/resources/page";
import { GET as toolkit } from "@/app/learn/equity-toolkit/route";
import Goals, { generateMetadata as goalsTitle } from "@/app/learn/equity-toolkit/goals/page";
import Practice from "@/app/learn/equity-toolkit/practice/page";
import Apply from "@/app/learn/equity-toolkit/apply/page";
import PolicyReview from "@/app/learn/equity-toolkit/policy-review/page";
import Curriculum from "@/app/learn/equity-toolkit/curriculum/page";
import Lesson from "@/app/learn/equity-toolkit/curriculum/[lesson]/page";
import InPractice from "@/app/learn/equity-in-practice/page";
import Communities from "@/app/minnesota-communities/page";
import CommunityPart from "@/app/minnesota-communities/[id]/[part]/page";
import FullCalendar, { generateMetadata as calendarTitle } from "@/app/minnesota-communities/calendar/page";
import About, { generateMetadata as aboutTitle } from "@/app/about/page";
import SiteMap from "@/app/site-map/page";
import Charter from "@/app/program-foundation/page";
import Structural from "@/app/equity-review/structural/page";
import WorkingGroup from "@/app/equity-review/working-group-plan/page";
import { siteMapGroups } from "@/lib/site-map";
import { calendarIcs, publishedCalendar } from "@/lib/communities/cultural-calendar";

afterEach(() => vi.unstubAllEnvs());

type Unit = "dhs" | "dsd";
const as = (unit: Unit) => vi.stubEnv("PAC_UNIT", unit);
const html = async (page: ReactElement | Promise<ReactElement>) => renderToStaticMarkup(await page);
const redirectOf = async (run: () => unknown) => {
  try { await run(); } catch (error) { return String((error as { digest?: string }).digest ?? error); }
  return "";
};
/** Owner rules: the site is never called a program, and One DHS pages never carry One DSD branding. */
const noProgramNaming = (text: string, name = "") => {
  // Calendar entries describe festivals' programs of events ("announces the program each year"); that is not the site.
  if (name === "full calendar") return;
  if(name==="hub") text=text.replace(/<details><summary>Read the transcript<\/summary>[\s\S]*?<\/details>/gi,"");
  const found = /\b(?:this|the|our) program\b(?! (?:area|staff|leadership))/i.exec(text);
  expect(found ? text.slice(Math.max(0, found.index - 100), found.index + 40) : null, name).toBeNull();
};

const pages = (): Array<[string, () => Promise<string>]> => [
  ["hub", () => html(Hub({}))],
  ["goals", () => html(Goals())],
  ["practice", () => html(Practice())],
  ["policy review", () => html(PolicyReview())],
  ["curriculum", () => html(Curriculum())],
  ["lesson", () => html(Lesson({ params: Promise.resolve({ lesson: "01" }) }))],
  ["equity in practice", () => html(InPractice())],
  ["full calendar", () => html(FullCalendar({ searchParams: Promise.resolve({ month: "all" }) }))],
  ["about", () => html(About())],
  ["site map", () => html(SiteMap())],
  ["structural", () => html(Structural())],
  ["working group", () => html(WorkingGroup({ searchParams: Promise.resolve({ view: "complete" }) }))],
];

describe("pages moved from the original One DSD app (zone retirement phase 1)", () => {
  it("render on One DHS without One DSD branding or program naming", async () => {
    as("dhs");
    for (const [name, render] of pages()) {
      const text = await render();
      expect(text, name).not.toMatch(/One DSD/);
      noProgramNaming(text, name);
    }
  });
  it("render on One DSD without program naming", async () => {
    as("dsd");
    for (const [name, render] of pages()) noProgramNaming(await render(), name);
  });

  it("frames the toolkit hub for each unit", async () => {
    as("dhs");
    const dhs = await html(Hub({}));
    expect(hubTitle.title).toBe("State of Minnesota Equity Analysis Tool");
    expect(dhs).toContain("Equity Analysis in Practice");
    expect(dhs).toContain("equity-analysis-toolkit.pdf#page=4");
    const agency = await (await toolkit()).text();
    // The owner's toolkit player replaced the earlier interactive toolkit here on 2026-12-20.
    expect(agency).toContain('src="/equity-toolkit-player/app.js"');
    expect(agency).toContain("One DHS · Learn");
    expect(agency).not.toContain(">Private<");
    // The earlier toolkit's files came back on 2026-12-21 only to carry the community stories (/learn/community-stories);
    // the toolkit address itself serves the player.
    expect(agency).not.toContain("/equity-analysis/");
    expect(dhs).toContain("Department of Human Services Equity Policy");
    expect(dhs).toContain('href="/learn/equity-toolkit/course"');
    expect(dhs).toContain("Find your work area");
    expect(dhs).toContain("Minnesota’s guide (PDF)");
    expect(dhs).not.toContain("14 narrated");
    expect(dhs.indexOf("Find your work area")).toBeLessThan(dhs.indexOf("Which decision are you considering?"));
    expect(dhs).toContain('href="/practice/analysis-toolkit"');
    expect(dhs).not.toContain('href="/practice/clas"');
    expect(dhs).not.toContain('href="/equity-review/toolkit"');
    as("dsd");
    const dsd = await html(Hub({}));
    expect(hubTitle.title).toBe("State of Minnesota Equity Analysis Tool");
    expect(dsd).toContain("Equity Analysis in Practice");
    expect(dsd).toContain("equity-analysis-toolkit.pdf#page=4");
    const division = await (await toolkit()).text();
    expect(division).toContain('src="/equity-toolkit-player/app.js"');
    expect(division).toContain("One DSD · Learn");
    expect(division).toContain('src="/equity-toolkit-additions/introductions.js"');
    expect(dsd).toContain('href="/learn/equity-toolkit#analysis-1"');
    expect(dsd).toContain('href="/practice/clas"');
  });

  it("serves the toolkit player without icons, with words on each control", async () => {
    // Owner rule, 2026-12-20: no icons in either application (the Ask question box controls are the one exception).
    const file = (name: string) => readFileSync(`public/equity-toolkit-player/${name}`, "utf8");
    const pictograph = /[\u2190-\u21ff\u2300-\u23ff\u25a0-\u27bf\u2900-\u297f\u2b00-\u2bff\u{1f000}-\u{1faff}]/u;
    for (const unit of ["dhs", "dsd"] as const) {
      as(unit);
      const served = await (await toolkit()).text();
      expect(served, unit).not.toContain("<svg");
      expect(served, unit).not.toMatch(pictograph);
    }
    // rise.js, rise.css and course-data-rise.js are One DSD's Rise copy of the course (tests/rise-course.test.ts).
    for (const name of ["index.html", "app.js", "style.css", "course-data.js", "briefs.js", "readings.js", "topics.js", "rise.js", "rise.css", "course-data-rise.js"]) {
      expect(file(name), name).not.toContain("<svg");
      expect(file(name), name).not.toMatch(pictograph);
    }
    for (const name of ["additions.css", "introductions.js"]) {
      const addition = readFileSync(`public/equity-toolkit-additions/${name}`, "utf8");
      expect(addition, name).not.toMatch(/<svg|background-image|mask/);
      expect(addition, name).not.toMatch(pictograph);
    }
    const app = file("app.js");
    for (const removed of ["icon(", "${tick}", "${play}", "${expand}", "${searchIcon}"]) expect(app, removed).not.toContain(removed);
    // The words that stand where the icons were.
    expect(app).toContain('aria-expanded="true">Lessons</button>');
    expect(app).toContain("?'Done':i+1}</span>");
    expect(app).toContain("isDone()?'Completed · Undo':'Mark lesson complete'");
    expect(app).toContain('<span class="finished">Completed</span>');
    expect(app).toContain('<label class="search"><span>Find a community</span><input type="search" id="filter" aria-label="Find a community"');
    expect(app).toContain('<figcaption><a href="${p.base}-3840.avif');
    expect(app).toContain("View full-size image (opens in a new tab)</a>");
    // Short scenario-line recordings were dropped (owner, 2026-12-20); the words and speaker stay on the page.
    expect(app).not.toContain("listen-line");
    expect(readFileSync("public/equity-toolkit-player/course-data.js", "utf8")).not.toContain('"id":"line-');
    expect(app).toContain("location.replace('/minnesota-communities/'+encodeURIComponent(b.slug))");
    expect(app).toContain("B.length+' briefs'");
    expect(app).not.toMatch(/Gary|Banks/);
    const style = file("style.css");
    expect(style).toContain('summary:after{content:"Show"');
    expect(style).toContain('details[open]>summary:after{content:"Hide"}');
    expect(style).not.toContain("zoom-in");
    expect(file("index.html")).toContain('<span class="private">Private</span>');
    // The import script carries every icon step and stops when a step no longer applies, so a later import keeps the rule.
    const script = readFileSync("scripts/toolkit/import-player.mjs", "utf8");
    for (let step = 1; step <= 13; step++) expect(script, `icon step ${step}`).toMatch(new RegExp(`// Icons? ${step}[ :(]`));
    expect(script).toContain("Icons 10 to 12");
    expect(script).toContain("if (count(text, find) !== expected) throw new Error");
    expect(script).toContain("still contains ${mark}");
    expect(script).toContain("which may be used as an icon");
  });

  it("presents the six goals as ADSA's on One DHS and keeps the work plan anchor on both", async () => {
    as("dhs");
    const dhs = await html(Goals());
    expect(goalsTitle().title).toBe("ADSA’s six equity goals");
    expect(dhs).toContain("not department-wide DHS goals");
    expect(dhs).toContain('id="equity-work-plan"');
    expect(dhs).not.toContain("One DSD Team");
    expect(dhs).not.toContain('href="/learn/equity-toolkit/apply"');
    as("dsd");
    const dsd = await html(Goals());
    expect(goalsTitle().title).toBe("Six equity goals and work plan");
    expect(dsd).toContain('id="equity-work-plan"');
    expect(dsd).toContain("One DSD Team");
    expect(dsd).toContain('href="/learn/equity-toolkit/apply"');
  });

  it("keeps the apply page and the Minnesota Communities page on One DSD only", async () => {
    as("dhs");
    expect(await redirectOf(() => Apply())).toContain("/learn/equity-toolkit/practice");
    expect(await redirectOf(() => Communities({ searchParams: Promise.resolve({}) }))).toContain("/library?collection=minnesota-communities");
    expect(await redirectOf(() => Charter())).toContain("/user-guide");
    as("dsd");
    expect(await html(Apply())).toContain('href="/toolkit-work/Equity-Analysis-Toolkit-HCBS-Node.html"');
    const hub = await html(Communities({ searchParams: Promise.resolve({ q: "hmong" }) }));
    expect(hub).toContain('href="/minnesota-communities/hmong"');
    expect(await html(Charter())).toContain("Article 1.");
  });

  it("labels the equity-in-practice examples as Disability Services Division examples on One DHS", async () => {
    as("dhs");
    const dhs = await html(InPractice());
    expect(dhs).toContain("Examples from the Disability Services Division");
    expect(dhs).not.toContain('href="/practice/clas"');
    expect(dhs).toContain('id="put-it-into-practice"');
    as("dsd");
    expect(await html(InPractice())).toContain('href="/practice/clas"');
  });

  it("opens a community brief from any of its former parts", async () => {
    expect(await redirectOf(() => CommunityPart({ params: Promise.resolve({ id: "somali", part: "history" }) }))).toContain("/minnesota-communities/somali");
  });

  it("names the full calendar for each site", async () => {
    as("dhs");
    expect(calendarTitle().title).toBe("DHS Culture Calendar (Minnesota Communities)");
    expect(await html(FullCalendar({ searchParams: Promise.resolve({}) }))).toContain("<h1>DHS Culture Calendar</h1>");
    as("dsd");
    expect(calendarTitle().title).toBe("One DSD Culture Calendar (Minnesota Communities)");
    const file = calendarIcs(await publishedCalendar(), "20261207T000000Z", "DHS Culture Calendar");
    expect(file).toContain("X-WR-CALNAME:DHS Culture Calendar");
    expect(file).not.toContain("One DSD");
  });

  it("names About for each site", async () => {
    as("dhs");
    expect(aboutTitle().title).toBe("About One DHS");
    expect(await html(About())).toContain("staff across the Minnesota Department of Human Services");
    as("dsd");
    expect(aboutTitle().title).toBe("About One DSD");
    expect(await html(About())).toContain('href="/program-foundation"');
  });

  it("lists only pages of this application in the site map", () => {
    for (const unit of ["dhs", "dsd"] as const) for (const group of siteMapGroups(unit)) for (const [, href] of group.links) {
      const path = href.split("?")[0];
      // A page, or a route handler that serves a complete document at that address (the toolkit player at /learn/equity-toolkit).
      expect(["page.tsx", "route.ts"].some(file => existsSync(`app${path === "/" ? "" : path}/${file}`)), `${unit} ${href}`).toBe(true);
    }
    expect(siteMapGroups("dhs").flatMap(group => group.links).some(([, href]) => href === "/program-foundation")).toBe(false);
  });

  it("serves the policy review slides and downloads from this application", async () => {
    const page = await html(PolicyReview());
    for (const file of ["/documents/program-evidence/one-dsd-equity-analysis-policy.pptx", "/documents/program-evidence/one-dsd-equity-analysis-policy.pdf", "/documents/program-evidence/policy-slides/slide-01.png"]) {
      expect(existsSync(`public${file}`), file).toBe(true);
    }
    expect(page).toContain('href="/documents/program-evidence/one-dsd-equity-analysis-policy.pptx"');
  });
});
