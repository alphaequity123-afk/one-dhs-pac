import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import goalModel from "@/data/equity-toolkit/equity-goals.json";
import { render } from "@/lib/essentials/render";
import { sections } from "@/lib/essentials/featured";
import { hubs, paths } from "@/lib/essentials/content";
import { siteMapGroups } from "@/lib/site-map";
import { GOALS_BAND, GOALS_LINE, GOALS_PAGE, goalsBand, goalsLine } from "@/lib/essentials/goals-band";
import {
  GOAL_IDS,
  TAGS,
  goalMap,
  goalsFor,
  goalsForFeedback,
  goalsForHub,
  goalsForSection,
  goalsForSlug,
  routesFor,
  sixGoals,
  totalsByGoal,
  type Tag,
} from "@/lib/program/goal-map";

const units = ["dsd", "dhs"] as const;
const esc = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
const plain = (url: string) => url;
/** Words that would turn the goals into obligations or a scorecard (tone directive, 2026-12-21). */
const RULED_OUT = /\b(required|require|requirement|mandatory|must|comply|compliance|complete|completion|progress|assigned|tracked|score|deadline)\b|goal \d of \d/i;
const bare = (path: string) => path.split("#", 1)[0].split("?", 1)[0].replace(/\/+$/, "") || "/";
const listed = (path: string) => goalMap.routes.find((entry) => entry.path === path) ?? goalMap.routes.find((entry) => entry.path === bare(path));

/** render.ts is written for one front door on each release branch; read which one from its output. */
const branch = render("home").includes('data-program="dhs"') ? "dhs" : "dsd";
const live = branch === "dsd" ? "https://dsd.peopleaccessculture.com" : "https://dhs.peopleaccessculture.com";

describe("the landing band: what we're working toward together", () => {
  const home = render("home");
  const band = home.slice(home.indexOf('id="working-toward"'), home.indexOf("</section>", home.indexOf('id="working-toward"')));

  it("sits below the eight section cards and above the task list", () => {
    const cards = home.indexOf('class="tiles"');
    const at = home.indexOf('id="working-toward"');
    const tasks = home.indexOf('id="tasks"');
    expect(cards).toBeGreaterThan(-1);
    expect(at).toBeGreaterThan(cards);
    expect(tasks).toBeGreaterThan(at);
    // Still eight cards: the band is not a ninth card.
    expect(home.match(/class="tile section-tile"/g)?.length).toBe(8);
  });

  it("shows six plain rows with the exact goal titles, each linking to its anchor, with its line behind a plus sign", () => {
    const rows = [...band.matchAll(/<li class="link-detail"><a href="([^"]+)">([^<]+)<\/a><details><summary><span class="visually-hidden">More about ([^<]+)<\/span><\/summary><p>([^<]+)<\/p><\/details><\/li>/g)];
    expect(rows).toHaveLength(6);
    goalModel.goals.forEach((goal, i) => {
      expect(rows[i][1]).toBe(`${GOALS_PAGE}#${goal.id}`);
      expect(rows[i][2]).toBe(esc(goal.title));
      expect(rows[i][3]).toBe(rows[i][2]);
      expect(rows[i][4].length).toBeGreaterThan(20);
    });
    expect(band).toContain(`<a href="${GOALS_PAGE}">See the six goals and the work plan</a>`);
    expect(band).not.toMatch(/<img/);
  });

  it("has a lead for each unit: the division's plan on One DSD, one administration's worked example on One DHS", () => {
    expect(band).toContain(esc(GOALS_BAND[branch].title));
    expect(band).toContain(esc(GOALS_BAND[branch].lead));
    expect(GOALS_BAND.dsd.lead).toContain("our division has made them its plan");
    const dhs = goalsBand("dhs", plain, esc);
    expect(dhs).toContain(esc(GOALS_BAND.dhs.title));
    expect(GOALS_BAND.dhs.lead).toContain("one administration");
    expect(GOALS_BAND.dhs.lead).toContain("worked example");
    expect(GOALS_BAND.dhs.lead).not.toMatch(/our division|DHS-wide|department-wide goals/);
  });

  it("invites rather than obliges", () => {
    for (const unit of units) {
      const text = goalsBand(unit, plain, esc).replace(/<[^>]+>/g, " ");
      expect(text).not.toMatch(RULED_OUT);
      expect(`${GOALS_LINE[unit].before}${GOALS_LINE[unit].label}${GOALS_LINE[unit].after}`).not.toMatch(RULED_OUT);
    }
    for (const goal of sixGoals()) expect(goal.inYourWork).not.toMatch(RULED_OUT);
  });

  it("appears only on the landing page", () => {
    for (const view of ["learn", "work", "start", "communities", "leadership"] as const) expect(render(view)).not.toContain('id="working-toward"');
  });

  it("links to the goals page anchors the goals page actually renders", () => {
    const source = readFileSync("components/equity-toolkit/equity-goal-experience.tsx", "utf8");
    expect(source).toContain("<article id={goal.id}");
    expect(goalModel.goals.map((goal) => goal.id)).toEqual(GOAL_IDS);
  });

  it("keeps working in the portable copy, pointing at the live site", () => {
    expect(render("home", { portable: true })).toContain(`${live}${GOALS_PAGE}#equity-goal-1`);
  });
});

describe("the goals page moves up", () => {
  it("is listed under Start as the six goals and work plan, not with the review tools", () => {
    for (const unit of units) {
      const groups = siteMapGroups(unit);
      const start = groups.find((group) => group.title === "Start")!;
      const entry = start.links.find(([, href]) => href === GOALS_PAGE);
      expect(entry?.[0]).toBe(unit === "dsd" ? "Six goals and work plan" : "ADSA’s six goals and work plan");
      expect(start.links.findIndex(([, href]) => href === GOALS_PAGE)).toBe(start.links.findIndex(([, href]) => href === "/start") + 1);
      const elsewhere = groups.filter((group) => group.title !== "Start").flatMap((group) => group.links).filter(([, href]) => href === GOALS_PAGE);
      expect(elsewhere).toEqual([]);
      expect(JSON.stringify(groups)).not.toContain("goals planner");
    }
  });

  it("has one plain line under the Begin with equity, Learn and Act introductions, and nowhere else", () => {
    for (const view of ["start", "learn", "work"] as const) {
      const html = render(view);
      const hero = html.slice(html.indexOf('<div class="intro">'), html.indexOf('<div class="picture">'));
      expect(hero, view).toContain(`<p class="goals-line">`);
      expect(hero, view).toContain(`<a href="${GOALS_PAGE}">${esc(GOALS_LINE[branch].label)}</a>`);
    }
    for (const view of ["home", "communities", "leadership", "workplace", "library", "topics", "amplify", "inside", "practice", "areas"] as const)
      expect(render(view), view).not.toContain('class="goals-line"');
    expect(goalsLine("learn", "dhs", plain, esc)).toContain("one administration");
  });

  it("links from /start, /about and /program-introduction outside the narrated text", () => {
    for (const file of ["app/start/page.tsx", "app/about/page.tsx", "app/program-introduction/page.tsx"])
      expect(readFileSync(file, "utf8"), file).toContain("<SixGoalsLine");
    // The narrated introduction is fingerprinted; this line lives on the page, not in the narration.
    expect(readFileSync("data/program-introduction.json", "utf8")).not.toContain("Six goals and work plan");
  });
});

describe("the quiet goal map", () => {
  const isTag = (tag: string): tag is Tag => (TAGS as string[]).includes(tag);

  it("uses only the six goal ids from equity-goals.json, plus growth and general", () => {
    expect(goalMap.goals.map((goal) => goal.id)).toEqual(GOAL_IDS);
    for (const goal of goalMap.goals) {
      expect(goal.inYourWork.length, goal.id).toBeGreaterThan(20);
      expect(goal.adsaActions.length, goal.id).toBeGreaterThan(0);
    }
    const all = [
      ...goalMap.routes.flatMap((entry) => entry.goals),
      ...goalMap.sections.flatMap((entry) => entry.goals),
      ...Object.values(goalMap.hubs).flat(),
      ...goalMap.libraryPatterns.flatMap((entry) => entry.goals),
      ...Object.values(goalMap.evalQuestions.goals).flat(),
    ];
    for (const tag of all) expect(isTag(tag), tag).toBe(true);
    for (const entry of goalMap.routes) {
      expect(entry.goals.length, entry.path).toBeGreaterThan(0);
      expect(["stated", "inferred"]).toContain(entry.basis);
      expect(entry.units.length, entry.path).toBeGreaterThan(0);
    }
    expect(new Set(goalMap.routes.map((entry) => entry.path)).size).toBe(goalMap.routes.length);
  });

  it("tags every site-map route on both units", () => {
    for (const unit of units)
      for (const [, href] of siteMapGroups(unit).flatMap((group) => group.links)) {
        const entry = listed(href);
        expect(entry, `${unit} ${href}`).toBeDefined();
        expect(entry!.units, `${unit} ${href}`).toContain(unit);
        expect(goalsFor(href, unit).length, href).toBeGreaterThan(0);
      }
  });

  it("tags every featured section and every featured pick on both units", () => {
    for (const unit of units)
      for (const section of sections(unit)) {
        expect(goalsForSection(section.name, unit).length, `${unit} ${section.name}`).toBeGreaterThan(0);
        for (const pick of section.picks) {
          expect(listed(pick.href), `${unit} ${pick.href}`).toBeDefined();
          // A section's paths come from this branch's own addresses, so the unit list is not checked here.
          expect(goalsFor(pick.href).length, pick.href).toBeGreaterThan(0);
        }
      }
  });

  it("tags every hub, by name and by address", () => {
    for (const view of Object.keys(hubs)) {
      expect(goalsForHub(view).length, view).toBeGreaterThan(0);
      expect(listed(paths[view as keyof typeof paths]), view).toBeDefined();
    }
  });

  it("tags every Ask evaluation question", () => {
    const ids = Object.keys(goalMap.evalQuestions.goals);
    expect(ids.length).toBeGreaterThanOrEqual(48);
    for (const id of ids) expect(goalMap.evalQuestions.goals[id].length, id).toBeGreaterThan(0);
    // The questions live on main (scripts/orchestrator/ask-evals.json). When that file is present, every id is mapped.
    const evals = "scripts/orchestrator/ask-evals.json";
    if (existsSync(evals)) for (const question of JSON.parse(readFileSync(evals, "utf8")).questions) expect(ids, question.id).toContain(question.id);
  });

  it("gives every goal somewhere to go", () => {
    for (const goal of GOAL_IDS) expect(routesFor(goal).length, goal).toBeGreaterThan(0);
  });

  it("finds the nearest listed page, and tags library items by pattern", () => {
    expect(goalsFor("/minnesota-communities/somali", "dsd")).toContain("equity-goal-2");
    expect(goalsFor("/practice/plain-language/")).toEqual(["equity-goal-6"]);
    expect(goalsFor("/library/ja-procurement-contract-equity")).toEqual(["equity-goal-5"]);
    expect(goalsFor("/r/ja-report-back")).toEqual(["equity-goal-2"]);
    expect(goalsForSlug("pn-stay-interviews-and-retention")).toEqual(["equity-goal-3"]);
    expect(goalsFor("/")).toEqual(["general"]);
    expect(goalsFor("/no-such-page")).toEqual([]);
    expect(goalsForFeedback("resource", "ja-procurement-contract-equity")).toEqual(["equity-goal-5"]);
    expect(goalsForFeedback("ask", "ask")).toEqual(["general"]);
  });
});

describe("the owner's By goal totals", () => {
  it("sums visits and helpful feedback by goal, counting a page toward each of its goals", () => {
    const rows = totalsByGoal(
      [
        { unit: "dsd", target: "/practice/plain-language", this_month: 12, last_month: 3 },
        { unit: "dsd", target: "/calendar", this_month: 5, last_month: 0 },
        { unit: "dhs", target: "/no-such-page", this_month: 4, last_month: 1 },
      ],
      [
        { unit: "dsd", context: "page", target: "/practice/plain-language", category: "helpful", submissions: 7 },
        { unit: "dsd", context: "page", target: "/practice/plain-language", category: "unclear", submissions: 9 },
        { unit: "dsd", context: "resource", target: "ja-procurement-contract-equity", category: "helpful", submissions: 2 },
      ],
    );
    const by = Object.fromEntries(rows.map((row) => [row.tag, row]));
    expect(by["equity-goal-6"]).toMatchObject({ thisMonth: 17, lastMonth: 3, helpful: 7 });
    expect(by.growth).toMatchObject({ thisMonth: 5, lastMonth: 0, helpful: 0 });
    expect(by["equity-goal-5"]).toMatchObject({ helpful: 2 });
    expect(by.unmapped).toMatchObject({ thisMonth: 4, lastMonth: 1 });
    expect(rows.map((row) => row.tag)).toEqual([...TAGS, "unmapped"]);
  });

  it("is shown only on the owner's quality page, with small totals hidden", () => {
    const page = readFileSync("app/manage/quality/page.tsx", "utf8");
    expect(page).toContain('id="by-goal"');
    expect(page).toContain("totalsByGoal(");
    expect(page).toMatch(/shown\(row\.thisMonth\)[\s\S]*shown\(row\.lastMonth\)[\s\S]*shown\(row\.helpful\)/);
    expect(page).toContain("if(!await currentOwner())redirect('/manage/login')");
  });

  it("never reaches staff-facing code: only the landing band and the owner report read the map", () => {
    const readers: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const file = join(dir, name);
        if (statSync(file).isDirectory()) walk(file);
        else if (/\.(ts|tsx|mjs|js)$/.test(name) && /goal-map/.test(readFileSync(file, "utf8"))) readers.push(file);
      }
    };
    for (const dir of ["app", "components", "lib"]) walk(dir);
    expect(readers.sort()).toEqual(["app/manage/quality/page.tsx", "lib/essentials/goals-band.ts", "lib/program/goal-map.ts"]);
    // The band uses only titles and the "in your work" line; no route or tag reaches a staff page.
    expect(readFileSync("lib/essentials/goals-band.ts", "utf8")).not.toMatch(/goalsFor|routesFor|totalsByGoal/);
  });
});
