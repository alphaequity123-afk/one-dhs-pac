import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import HcbsFrontDoor from "@/app/hcbs/page";
import WaiverReimagine from "@/app/hcbs/waiver-reimagine/page";
import EquityQuestions from "@/app/hcbs/equity-questions/page";
import { EQUITY_QUESTIONS, FRONT_DOOR, HCBS_PAGES, POLICY_TOOLS, WAIVER_REIMAGINE, hcbsExternalLinks, hcbsInternalLinks, hcbsPageHref } from "@/lib/hcbs/pages";
import { render } from "@/lib/essentials/render";
import { hubs } from "@/lib/essentials/content";
import { siteMapGroups } from "@/lib/site-map";

vi.mock("next/image", () => ({ default: () => null }));

const pages = { front: renderToStaticMarkup(createElement(HcbsFrontDoor)), reimagine: renderToStaticMarkup(createElement(WaiverReimagine)), questions: renderToStaticMarkup(createElement(EquityQuestions)) };
const everything = Object.values(pages).join("\n") + JSON.stringify({ FRONT_DOOR, WAIVER_REIMAGINE, EQUITY_QUESTIONS });

/**
 * Every internal address the pages link to, checked on both live sites on December 21, 2026 (HTTP 200 with the page's
 * own title), plus the three pages added here. A new link must be checked the same way before it is added to this list.
 */
const CHECKED = new Set([
  "/ask", "/equity-review", "/hcbs", "/hcbs/equity-questions", "/hcbs/waiver-reimagine", "/learn/equity-toolkit/practice", "/learn/equity-toolkit/resources",
  "/one-dsd/amplify", "/one-dsd/team", POLICY_TOOLS, ...["options", "continuity", "burden", "funnel", "readiness", "accountability"].map(id => `${POLICY_TOOLS}?tool=${id}`),
  "/practice/analysis-toolkit?tool=equitydash", "/practice/clas", "/practice/disability/community-living", "/practice/disability/data", "/practice/disability/employment-first",
  "/practice/disability/outreach", "/practice/disability/person-centered", "/practice/manual-companion", "/practice/plain-language",
  ...[
    "42-cfr-441-301-c-person-centered-service-plans-and-home-and-community-based-sett", "community-access-for-disability-inclusion-waiver-policy-summary", "community-alternative-care-waiver-policy-summary",
    "community-based-services-manual-appeals-policy-summary", "community-based-services-manual-assessment-applicability-and-timelines-policy-su", "community-based-services-manual-brain-injury-waiver-policy-summary",
    "community-based-services-manual-employment-overview-employment-first-policy-summ", "community-based-services-manual-mnchoices-assessment-process-policy-summary", "community-based-services-manual-mnchoices-policy-summary",
    "community-based-services-manual-notice-of-action-policy-summary", "community-based-services-manual-state-and-lead-agency-oversight-responsibilities", "community-based-services-manual-tribal-administration-and-management-of-home-and",
    "community-based-services-manual-waiver-and-alternative-care-programs-overview-po", "consumer-directed-community-supports-policy-manual-policy-summary", "consumer-directed-community-supports-policy-summary",
    "crosswalk-for-waiver-reimagine-streamlined-services-policy-summary", "dc-i59-culturally-responsive-person-centered-planning-i", "dc-l22-equity-in-waiver-and-hcbs-program-design",
    "dc-s10-where-to-get-help-with-equity-questions", "dc-s25-employment-first-for-staff", "dc-s28-supported-decision-making-basics", "dc-s29-culturally-responsive-person-centered-planning",
    "dc-s94-understanding-disparities-in-hcbs-access", "developmental-disabilities-waiver-policy-summary", "developmental-disabilities-waiver-waiting-list-guide-policy-summary",
    "dhs-equity-analysis-toolkit", "disability-waiver-program-october-2026-update-waiver-reimagine-policy-summary", "dsd-leading-system-change", "dsd-positive-supports",
    "employment-service-access-for-people-on-disability-waivers-age-14-to-21-fiscal-y-3", "home-and-community-based-services-lead-agency-review-frequently-asked-questions",
    "home-and-community-based-settings-final-rule-cms-2249-f-and-cms-2296-f-79-fr-294", "language-access-checklist", "manual-companion-backup", "manual-companion-cm", "manual-companion-noa",
    "manual-companion-pcpf", "manual-companion-protocol", "manual-companion-risk", "manual-companion-sp", "minnesota-statutes-256-045-administrative-and-judicial-review-of-human-services",
    "minnesota-statutes-chapter-245d-home-and-community-based-services-standards-poli", "minnesota-statutes-section-256b-4907-advisory-task-force-on-waiver-reimagine-pol",
    "overview-of-medicaid-home-and-community-based-waiver-services-minnesota-house-re", "paying-relatives-and-legally-responsible-individuals-policy-summary",
    "person-centered-informed-choice-and-transition-protocol-policy-summary", "temporary-moratorium-on-245d-home-and-community-based-services-licenses-january",
    "waiver-reimagine-launch-of-the-new-disability-waiver-program-delayed-past-januar", "waiver-reimagine-phase-1-service-streamline-and-phase-2-recommendations-for-resh",
    "waiver-reimagine-update-what-2026-legislative-changes-mean-for-the-new-disabilit",
  ].map(slug => `/r/${slug}`),
]);

/** Outside addresses, each checked on December 21, 2026. */
const CHECKED_OUTSIDE = new Set([
  "https://disabilityhubmn.org/get-involved/virtual-insight-panel-vip/join-the-vip/", "https://edocs.dhs.state.mn.us/lfserver/Public/DHS-7841B-ENG",
  "https://mn.gov/dhs/assets/equity-policy_tcm1053-646921.pdf", "https://mn.gov/dhs/disability-aging/home-and-community-services/programs-and-services/hcbs-waivers/",
  "https://mn.gov/dhs/disability-waiver-program/", "https://mn.gov/dhs/disability-waiver-program/background/", "https://mn.gov/dhs/disability-waiver-program/resources/oct-2026-updates.jsp",
  "https://mn.gov/dhs/partners-and-providers/program-overviews/long-term-services-and-supports/person-centered-practices/", "https://mn.gov/oeoa/resources/equity-analysis-toolkit/",
  "https://mndhs.qualtrics.com/jfe/form/SV_204z3rEagMP7c1M", "https://mndhs.qualtrics.com/jfe/form/SV_4SMui2aFuGG7dlA", "https://thinkculturalhealth.hhs.gov/clas",
  "https://www.dhs.state.mn.us/main/idcplg?IdcService=GET_DYNAMIC_CONVERSION&RevisionSelectionMethod=LatestReleased&dDocName=id_000402",
  "https://www.ecfr.gov/current/title-42/part-431/subpart-E", "https://www.ecfr.gov/current/title-42/section-441.304", "https://www.revisor.mn.gov/statutes/cite/10.65",
]);

describe("the HCBS front door and its two pages", () => {
  it("serve at /hcbs, /hcbs/waiver-reimagine and /hcbs/equity-questions", () => {
    expect(HCBS_PAGES.map(page => page.path)).toEqual(["/hcbs", "/hcbs/waiver-reimagine", "/hcbs/equity-questions"]);
    expect(pages.front).toContain("<h1>Home and community-based services</h1>");
    expect(pages.reimagine).toContain("Waiver Reimagine: what is changing, and what to watch for");
    expect(pages.questions).toContain("Equity questions for a waiver or HCBS policy change");
  });

  it("start light: the front door lists tasks that open to their links, all closed", () => {
    expect(FRONT_DOOR.tasks.length).toBeGreaterThanOrEqual(8);
    expect(pages.front).toContain("What are you working on?");
    expect(pages.front).not.toContain("<details open");
    for (const task of FRONT_DOOR.tasks) expect(pages.front).toContain(`<summary>${task.title}</summary>`);
  });

  it("link the HCBS policy tools, the waiver summaries, person-centered resources and both new pages", () => {
    for (const href of [POLICY_TOOLS, "/hcbs/waiver-reimagine", "/hcbs/equity-questions", "/r/community-access-for-disability-inclusion-waiver-policy-summary",
      "/r/developmental-disabilities-waiver-policy-summary", "/r/person-centered-informed-choice-and-transition-protocol-policy-summary", "/r/manual-companion-risk"]) {
      expect(pages.front).toContain(`href="${href}"`);
    }
    expect(pages.questions).toContain(`href="${POLICY_TOOLS}?tool=continuity"`);
    expect(pages.reimagine).toContain('href="/hcbs/equity-questions"');
  });

  it("link only to addresses checked on both live sites, and to outside sources that were checked", () => {
    expect(hcbsInternalLinks().filter(href => !CHECKED.has(href))).toEqual([]);
    expect(hcbsExternalLinks().filter(href => !CHECKED_OUTSIDE.has(href))).toEqual([]);
    // A page proposed but not built is not linked.
    expect(everything).not.toContain("/hcbs/consultation");
  });

  it("follow the owner's wording rules", () => {
    expect(everything).not.toMatch(/\bpilot/i);
    expect(everything).not.toMatch(/case management (?:advisory )?work(?:ing)? ?group/i);
    expect(everything).not.toMatch(/checked on|last checked|sources checked|verified on/i);
    expect(everything).not.toMatch(/digital twin/i);
  });

  it("invite rather than require: the questions are prompts a team can choose to use", () => {
    expect(EQUITY_QUESTIONS.intro[0]).toMatch(/Use the ones that fit your work/);
    expect(WAIVER_REIMAGINE.questions.intro).toMatch(/Use the ones that fit/);
    const voice = [EQUITY_QUESTIONS.lead, ...EQUITY_QUESTIONS.intro, EQUITY_QUESTIONS.depthNote, ...EQUITY_QUESTIONS.kinds.map(kind => kind.start), WAIVER_REIMAGINE.questions.intro].join(" ");
    expect(voice).not.toMatch(/\b(?:must|mandatory|required|requirement|comply|compliance|does not satisfy)\b/i);
  });

  it("state legal requirements plainly and with their citations", () => {
    const amendment = EQUITY_QUESTIONS.specific.find(part => part.title === "Waiver amendments and renewals")!;
    expect(amendment.facts.join(" ")).toMatch(/at least 30 days.*42 CFR 441\.304\(f\)/);
    expect(amendment.facts.join(" ")).toMatch(/federally recognized Tribes/);
    const notices = EQUITY_QUESTIONS.specific.find(part => part.title === "Notices, forms and letters")!;
    expect(notices.facts.join(" ")).toMatch(/42 CFR 431\.210.*at least 10 days.*42 CFR 431\.211/);
  });

  it("number every Waiver Reimagine fact against a listed source", () => {
    const cited = [...WAIVER_REIMAGINE.changes.items, WAIVER_REIMAGINE.changes.after, ...WAIVER_REIMAGINE.status.items, WAIVER_REIMAGINE.status.after, WAIVER_REIMAGINE.why.intro, WAIVER_REIMAGINE.why.goal];
    for (const text of cited) {
      const refs = [...text.matchAll(/\[(\d+)\](?!\()/g)].map(match => Number(match[1]));
      expect(refs.length, text).toBeGreaterThan(0);
      for (const ref of refs) expect(ref).toBeLessThanOrEqual(WAIVER_REIMAGINE.sources.length);
    }
    expect(pages.reimagine).toContain("will not launch on January 1, 2027");
    expect(pages.reimagine).toContain("at least 12 months before launch");
  });

  it("keep the worksheet in the open page, with the privacy note, and add no read-aloud", () => {
    expect(pages.questions).toContain("Your notes stay in this open page until you download them.");
    expect(pages.questions).toContain("Leave out names, PMI numbers");
    expect(pages.questions).toContain("data-private");
    const sources = ["app/hcbs/page.tsx", "app/hcbs/waiver-reimagine/page.tsx", "app/hcbs/equity-questions/page.tsx", "components/hcbs-worksheet.tsx"].map(file => readFileSync(file, "utf8")).join("\n");
    expect(sources).not.toMatch(/fetch\(|localStorage|ReadAloud|voice/i);
  });

  it("open from their library-style slugs, which Ask and search cite", () => {
    expect(hcbsPageHref("hcbs-front-door")).toBe("/hcbs");
    expect(hcbsPageHref("hcbs-equity-questions")).toBe("/hcbs/equity-questions");
    expect(hcbsPageHref("community-access-for-disability-inclusion-waiver-policy-summary")).toBeUndefined();
    expect(readFileSync("app/r/[slug]/page.tsx", "utf8")).toMatch(/hcbsPageHref\(requestedSlug\)[\s\S]{0,80}permanentRedirect\(hcbsPage\)/);
  });
});

describe("ways in to the front door", () => {
  it("Your work (the Act hub) lists it under program areas, not on the landing page or leadership", () => {
    expect(hubs.work.programs?.map(([, href]) => href)).toEqual(["/hcbs"]);
    expect(hubs.home.programs).toBeUndefined();
    expect(hubs.leadership.programs).toBeUndefined();
    const work = render("work");
    expect(work).toContain('id="programs"');
    expect(work).toContain('href="/hcbs"');
    expect(render("home")).not.toContain('id="programs"');
  });

  it("the site map, Tools for your work and the disability practice page link it", () => {
    expect(siteMapGroups("dsd").flatMap(group => group.links.map(([, href]) => href))).toEqual(expect.arrayContaining(["/hcbs", "/hcbs/equity-questions", "/hcbs/waiver-reimagine"]));
    expect(readFileSync("app/learn/tools/page.tsx", "utf8")).toContain('href:"/hcbs"');
    expect(readFileSync("app/practice/disability/page.tsx", "utf8")).toContain('<Link href="/hcbs">');
  });
});
