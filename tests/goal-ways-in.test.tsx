import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import HiringAndBelonging from "@/app/learn/hiring-and-belonging/page";
import ContractsAndGrants from "@/app/work/contracts-and-grants/page";
import { hubs } from "@/lib/essentials/content";
import { render } from "@/lib/essentials/render";
import { DECISION_KINDS } from "@/lib/equity-toolkit/routing";
import { guides } from "@/lib/dsd-practice/guides";
import { carriesOwnerName } from "@/lib/owner-name";
import { CONTRACTS_AND_GRANTS, CONTRACTS_AND_GRANTS_HREF, HIRING_AND_BELONGING, HIRING_AND_BELONGING_HREF, WAYS_IN_PAGES } from "@/lib/program/ways-in";
import { FIT_SENTENCES } from "@/lib/program/where-this-fits";
import { siteMapGroups } from "@/lib/site-map";
import { JOB_FAMILIES } from "@/lib/workforce/matrix";

vi.mock("next/image", () => ({ default: () => null }));
afterEach(() => vi.unstubAllEnvs());

type Unit = "dsd" | "dhs";
const pageHtml = (unit: Unit, page: () => React.ReactElement) => {
  vi.stubEnv("PAC_UNIT", unit);
  return renderToStaticMarkup(createElement(page));
};
const hrefsOf = (html: string) => [...html.matchAll(/href="([^"]*)"/g)].map(m => m[1].replace(/&amp;/g, "&"));

/**
 * Every address the two pages link to, opened on both live sites on December 21, 2026 (HTTP 200, the resource's own
 * title on each host), plus the goals page anchors. A new link must be checked the same way before it is added here.
 */
const CHECKED = new Set([
  "/learn/equity-toolkit/resources#situations", "/learn/equity-toolkit/resources",
  "/", "/learn", "/work", "/onboarding", "/practice/disability/accessible-hiring", "/practice/disability/orientation", "/practice/disability/funding",
  "/trainings/psychological-safety", "/one-dsd/amplify/mentoring", "/one-dsd/amplify/gatherings", "/learn/leadership/team-kits", "/learn/leadership/leading-for-equity",
  "/work?decision=workforce#start-decision", "/work?decision=contracts-grants#start-decision", "/work?decision=provider-rates#start-decision", "/work?family=finance-contracts",
  "/trainings/psychological-safety?version=finance-contracts", "/trainings/assertive-communication?version=finance-contracts", "/trainings/cultural-humility?version=finance-contracts",
  "/learn/equity-toolkit", "/learn/equity-toolkit/goals#equity-goal-3", "/learn/equity-toolkit/goals#equity-goal-5",
  ...[
    "dc-t14-welcoming-new-team-members", "dc-t57-onboarding-new-employees-on-hybrid-teams", "dc-t3-belonging-at-work-what-it-is-and-why-it-matters",
    "dc-t17-belonging-across-race-culture-and-language", "dc-t16-belonging-for-employees-with-disabilities", "dc-s80-belonging-on-hybrid-teams",
    "dc-t93-employee-resource-groups-at-the-state-of-minneso", "mentoring-sponsorship-and-reverse-mentoring-three-different-things",
    "inclusive-hiring-lifecycle-eight-stages-from-role-design-to-outcomes", "sm-hiring-decisions", "dc-l54-inclusive-interview-panels-and-structured-interv",
    "dc-l53-reducing-bias-in-hiring-and-selection", "dc-l52-using-connect-700-to-hire-people-with-disabiliti", "dc-l55-inclusive-onboarding-for-new-employees",
    "onboarding-and-first-90-days", "stay-conversations-learning-why-people-stay-before-they-leave", "stay-and-exit-interviews", "team-climate-action-plan-template",
    "dc-l60-employee-resource-groups-and-leaders-role", "equity-in-contracts-grants-and-procurement-where-the-questions-belong",
    "equity-impact-questions-for-policy-budget-technology-and-procurement", "operational-equity-review-canvas-eight-steps-for-any-decision",
    "planning-with-partners-who-to-involve", "dc-l66-accessible-procurement-of-technology-and-service", "di-inclusive-policy-procurement-technology",
    "dc-l26-equity-in-grants-and-contracting", "dc-l23-equity-in-rate-setting-and-budget-decisions", "equity-in-budgets-rates-contracts-and-procurement",
  ].map(slug => `/r/${slug}`),
]);

const published = new Set(readFileSync("data/kb/resources.jsonl", "utf8").split("\n").filter(Boolean)
  .map(line => JSON.parse(line) as { slug: string; status: string }).filter(r => r.status === "published").map(r => r.slug));

/** True when the app directory has a page for this path, matching [param] folders for dynamic segments. */
function routeExists(path: string, dir = "app"): boolean {
  const [segment, ...rest] = path.split("/").filter(Boolean);
  if (segment === undefined) return ["page.tsx", "route.ts"].some(file => existsSync(join(dir, file)))
    || readdirSync(dir, { withFileTypes: true }).some(entry => entry.isDirectory() && /^\[\[\.\.\.[^\]]+\]\]$/.test(entry.name) && existsSync(join(dir, entry.name, "page.tsx")));
  // An optional catch-all ([[...path]]) answers every address below it.
  if (readdirSync(dir, { withFileTypes: true }).some(entry => entry.isDirectory() && /^\[\[\.\.\.[^\]]+\]\]$/.test(entry.name) && existsSync(join(dir, entry.name, "page.tsx")))
    && !existsSync(join(dir, segment))) return true;
  if (existsSync(join(dir, segment)) && routeExists(rest.join("/"), join(dir, segment))) return true;
  return readdirSync(dir, { withFileTypes: true })
    .some(entry => entry.isDirectory() && /^\[[^.\]]+\]$/.test(entry.name) && routeExists(rest.join("/"), join(dir, entry.name)));
}

/** Dynamic segments and query choices must name real content. */
function contentExists(href: string) {
  const url = new URL(href, "https://example.test");
  const resource = url.pathname.match(/^\/r\/([^/]+)$/);
  if (resource) return published.has(resource[1]);
  const guide = url.pathname.match(/^\/practice\/disability\/([^/]+)$/);
  if (guide) return guides.some(g => g.id === guide[1]);
  const training = url.pathname.match(/^\/trainings\/([^/]+)$/);
  if (training) {
    const built = JSON.parse(readFileSync(`data/trainings/built/${training[1]}.json`, "utf8")) as { simulations: { version: string }[] };
    const version = url.searchParams.get("version");
    return !version || built.simulations.some(s => s.version === version);
  }
  const decision = url.searchParams.get("decision");
  if (decision && !DECISION_KINDS.some(k => k.id === decision)) return false;
  const family = url.searchParams.get("family");
  if (family && !JOB_FAMILIES.some(f => f.id === family)) return false;
  return true;
}

describe("the two new ways in", () => {
  for (const unit of ["dsd", "dhs"] as const) {
    it(`render with a way in for staff and one for leaders on ${unit}`, () => {
      for (const [page, view] of [[HIRING_AND_BELONGING, HiringAndBelonging], [CONTRACTS_AND_GRANTS, ContractsAndGrants]] as const) {
        const html = pageHtml(unit, view);
        expect(html).toContain(`<h1>${page.title}</h1>`);
        expect(html).toContain(page.lead);
        expect(page.ways.map(w => w.id)).toEqual(expect.arrayContaining([expect.stringMatching(/^for-(everyone|staff)$/), "for-leaders"]));
        for (const way of page.ways) {
          expect(html).toContain(`id="${way.id}"`);
          expect(html).toContain(way.audience);
          for (const group of way.groups) expect(html).toContain(`<summary>${group.title}</summary>`);
        }
        // Starts light: every group opens on request.
        expect(html).not.toMatch(/<details[^>]* open/);
        expect(html).toContain(page.authority);
      }
    });

    it(`links only to checked addresses that exist in this application on ${unit}`, () => {
      for (const view of [HiringAndBelonging, ContractsAndGrants]) {
        const hrefs = hrefsOf(pageHtml(unit, view));
        expect(hrefs.length).toBeGreaterThan(15);
        for (const href of hrefs) {
          expect(href, href).toMatch(/^[/#]/);
          if (href.startsWith("#")) continue;
          expect(CHECKED.has(href), `${href} is not in the live-checked list`).toBe(true);
          expect(routeExists(href.split(/[?#]/)[0]), href).toBe(true);
          expect(contentExists(href), href).toBe(true);
        }
      }
    });
  }

  it("keep the division's own Amplify Equity links on One DSD only", () => {
    expect(pageHtml("dsd", HiringAndBelonging)).toContain('href="/one-dsd/amplify/mentoring"');
    expect(pageHtml("dhs", HiringAndBelonging)).not.toContain('href="/one-dsd/amplify/mentoring"');
  });

  it("gather existing content only: every library address is a published record, every note is short", () => {
    for (const page of WAYS_IN_PAGES) for (const way of page.ways) for (const group of way.groups) {
      expect(group.links.length, group.id).toBeGreaterThanOrEqual(3);
      expect(group.links.length, group.id).toBeLessThanOrEqual(7);
      for (const link of group.links) {
        expect(link.note.length, link.title).toBeLessThan(170);
        if (link.href.startsWith("/r/")) expect(published.has(link.href.slice(3)), link.href).toBe(true);
      }
    }
  });

  it("invite rather than require, never name the program owner, and avoid retired material", () => {
    for (const view of [HiringAndBelonging, ContractsAndGrants]) for (const unit of ["dsd", "dhs"] as const) {
      const html = pageHtml(unit, view);
      const text = html.replace(/<[^>]+>/g, " ");
      expect(text).not.toMatch(/\b(required|mandatory|must|compliance|complete|completion|assigned|tracked|digital twin|pilot)\b/i);
      expect(text).not.toMatch(/\b(?:this|the|our) program\b/i);
      expect(html).not.toMatch(/director-toolkit|Equity Director/i);
      expect(carriesOwnerName(html)).toBe(false);
    }
    for (const file of ["lib/program/ways-in.ts", "components/ways-in-page.tsx", "app/learn/hiring-and-belonging/page.tsx", "app/work/contracts-and-grants/page.tsx"]) {
      expect(carriesOwnerName(readFileSync(file, "utf8")), file).toBe(false);
    }
  });

  it("close with the goal each page serves", () => {
    expect(pageHtml("dsd", HiringAndBelonging)).toContain(FIT_SENTENCES["equity-goal-3"]);
    expect(pageHtml("dhs", ContractsAndGrants)).toContain(FIT_SENTENCES["equity-goal-5"]);
  });
});

describe("reaching the new ways in", () => {
  it("are listed under More ways in on the Act, Workplace and Leadership hubs, and nowhere on the landing cards", () => {
    expect(hubs.work.waysIn?.map(([, href]) => href)).toEqual([CONTRACTS_AND_GRANTS_HREF, HIRING_AND_BELONGING_HREF]);
    expect(hubs.workplace.waysIn?.map(([, href]) => href)).toEqual([HIRING_AND_BELONGING_HREF]);
    expect(hubs.leadership.waysIn?.map(([, href]) => href)).toEqual([HIRING_AND_BELONGING_HREF, CONTRACTS_AND_GRANTS_HREF]);
    expect(hubs.home.waysIn).toBeUndefined();
    for (const view of ["work", "workplace", "leadership"] as const) {
      const html = render(view);
      expect(html).toContain('id="ways-in"');
      expect(html).toContain("<h2>More ways in</h2>");
      for (const [, href] of hubs[view].waysIn ?? []) expect(html).toContain(`href="${href}"`);
      // The row follows the section's own cards.
      expect(html.indexOf('id="ways-in"')).toBeGreaterThan(html.indexOf('id="group"'));
    }
    expect(render("home")).not.toContain('id="ways-in"');
    expect(readFileSync("lib/essentials/featured.ts", "utf8")).not.toMatch(/hiring-and-belonging|contracts-and-grants/);
  });

  it("are in both site maps", () => {
    for (const unit of ["dsd", "dhs"] as const) {
      const links = siteMapGroups(unit).flatMap(g => g.links).map(([, href]) => href);
      expect(links).toContain(HIRING_AND_BELONGING_HREF);
      expect(links).toContain(CONTRACTS_AND_GRANTS_HREF);
    }
  });
});
