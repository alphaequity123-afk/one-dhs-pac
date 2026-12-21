import { renderToStaticMarkup } from "react-dom/server";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ databaseConfigured: () => false, sql: () => { throw new Error("no database in tests"); } }));
import Hub from "@/app/community-outreach/page";
import Policies from "@/app/community-outreach/policies/page";
import CountyAgencies from "@/app/community-outreach/county-agencies/page";
import CountyMapPage from "@/app/community-outreach/county-map/page";
import Organizations from "@/app/community-outreach/organizations/page";
import Organization, { generateStaticParams as organizationParams } from "@/app/community-outreach/organizations/[slug]/page";
import Providers from "@/app/community-outreach/providers/page";
import SystemConnects from "@/app/community-outreach/how-the-system-connects/page";
import Plan from "@/app/community-outreach/plan/page";
import Sources from "@/app/community-outreach/sources/page";
import HbcsWorkGroup from "@/app/areas/[id]/hbcs-work-group/page";
import { catalogLinkCounts, policyHref } from "@/lib/community-outreach/catalog";
import { catalogLinkKeys, type CatalogRecord } from "@/lib/community-outreach/catalog-keys";
import { getCountyAgencies } from "@/lib/community-outreach/county-agencies";
import { counties } from "@/lib/community-outreach/county-data";
import { ORGANIZATIONS } from "@/lib/community-outreach/organizations";
import { getPolicies } from "@/lib/community-outreach/policies";
import { getOfficialProviders } from "@/lib/community-outreach/providers";
import { sourcingEntries } from "@/lib/community-outreach/sourcing";
import { getSystemConnections } from "@/lib/community-outreach/system-connections";
import { FALLBACK_ADDRESSES } from "@/lib/community-outreach/fallback";
import { namesWorkingGroup } from "@/lib/kb/working-group-wording";
import catalogLinks from "@/data/community-outreach/catalog-links.json";

/**
 * Step 8 of docs/ONE-CODEBASE-PLAN.md: the Community Outreach and Engagement pages, moved from the original One DSD
 * application on 2026-12-21. Counts match the original; every item links to its library record; owner rules hold.
 */
afterEach(() => vi.unstubAllEnvs());

type Unit = "dhs" | "dsd";
const html = async (page: ReactElement | Promise<ReactElement>) => renderToStaticMarkup(await page);
const none = () => ({ searchParams: Promise.resolve({}) });

const PAGES: Array<[string, () => Promise<string>]> = [
  ["/community-outreach", () => html(Hub())],
  ["/community-outreach/policies", () => html(Policies(none()))],
  ["/community-outreach/county-agencies", () => html(CountyAgencies(none()))],
  ["/community-outreach/county-map", () => html(CountyMapPage())],
  ["/community-outreach/organizations", () => html(Organizations(none()))],
  ["/community-outreach/organizations/arc-minnesota-arc-greater-twin-cities", async () => html(Organization({ params: Promise.resolve({ slug: ORGANIZATIONS[0].slug }) }))],
  ["/community-outreach/providers", () => html(Providers(none()))],
  ["/community-outreach/how-the-system-connects", () => html(SystemConnects())],
  ["/community-outreach/plan", () => html(Plan())],
  ["/community-outreach/sources", () => html(Sources(none()))],
];


/** True when the 2027 application has a page or route file for the path (dynamic segments match any value). */
function appAnswers(path: string): boolean {
  const parts = path.split("/").filter(Boolean);
  const walk = (dir: string, rest: string[]): boolean => {
    if (!existsSync(dir)) return false;
    if (!rest.length) return existsSync(`${dir}/page.tsx`) || existsSync(`${dir}/route.ts`);
    const entries = readdirSync(dir, { withFileTypes: true }).filter(e => e.isDirectory());
    if (entries.some(e => e.name === rest[0]) && walk(`${dir}/${rest[0]}`, rest.slice(1))) return true;
    for (const e of entries) {
      if (/^\(.+\)$/.test(e.name) && walk(`${dir}/${e.name}`, rest)) return true;
      if (/^\[\[?\.\.\..+\]\]?$/.test(e.name)) return true;
      if (/^\[[^.\]]+\]$/.test(e.name) && walk(`${dir}/${e.name}`, rest.slice(1))) return true;
    }
    return false;
  };
  return walk("app", parts);
}

const resourcesFile = "data/kb/resources.jsonl";
const records = (): CatalogRecord[] => readFileSync(resourcesFile, "utf8").split("\n").filter(Boolean).map(line => JSON.parse(line));

function internalLinks(markup: string): string[] {
  return [...markup.matchAll(/\b(?:href|src|poster)="([^"]+)"/g)].map(m => m[1].replace(/&amp;/g, "&"))
    .filter(href => href.startsWith("/") && !href.startsWith("//") && !href.startsWith("/api/downloads/page?"));
}

describe("community outreach data", () => {
  it("has the original's counts: 282 policies, 87 county agencies, 33 providers, 40 system connections, 42 organizations", () => {
    expect(getPolicies()).toHaveLength(282);
    expect(getCountyAgencies().counties).toHaveLength(87);
    expect(counties()).toHaveLength(87);
    expect(getOfficialProviders().categories.reduce((n, c) => n + c.entries.length, 0)).toBe(33);
    const s = getSystemConnections();
    expect(s.structure.length + s.leadAgencyTypes.length + s.divisionRoles.length + s.departmentRoles.length + s.referralPaths.length + 1).toBe(40);
    expect(ORGANIZATIONS).toHaveLength(42);
    expect(sourcingEntries()).toHaveLength(134);
  });

  it("links 492 items to their library records, every one of the 282 policies included", () => {
    // 274 policy summaries came with the export; the other 8 are imported from the policy file (one-codebase step 4).
    expect(catalogLinkCounts()).toEqual({ policies: 282, counties: 87, organizations: 42, providers: 33, connections: 40, sources: 8 });
    expect(getPolicies().filter(p => policyHref(p.id).startsWith("/r/"))).toHaveLength(282);
  });

  it("matches the import file, when it has been built", () => {
    if (!existsSync(resourcesFile)) return;
    const read = (file: string) => JSON.parse(readFileSync(`data/community-outreach/${file}`, "utf8"));
    const { links } = catalogLinkKeys(records(), {
      policies: read("policies.json").policies, counties: read("county-agencies.json").counties, organizations: read("organizations.json").organizations,
      providerCategories: read("providers.json").categories, connections: read("system-connections.json"), sourceCategories: read("sourcing.json").categories,
    });
    expect(links).toEqual(catalogLinks);
  });

  it.each(readdirSync("data/community-outreach"))("%s follows the owner rules", file => {
    const text = readFileSync(`data/community-outreach/${file}`, "utf8");
    expect(namesWorkingGroup(text)).toBe(false);
    expect(text).not.toMatch(/"checked"|"builtOn"|"date":"checked|digital twin|\bpilot\b|fictional|\bKelly\b|\bJohn\b|IT integration|enterprise system/i);
  });
});

describe.each(["dsd", "dhs"] as Unit[])("community outreach pages on %s", unit => {
  it.each(PAGES)("%s renders without banned wording, and every link answers", async (path, render) => {
    vi.stubEnv("PAC_UNIT", unit);
    const markup = await render();
    expect(markup).toMatch(/<h1/);
    const text = markup.replace(/<[^>]+>/g, " ");
    expect(namesWorkingGroup(text)).toBe(false);
    expect(text).not.toMatch(/checked on|facts checked|last checked|as of [A-Z][a-z]+ \d{1,2}, 20\d\d|saves nothing|does not record (?:who|what)|no sign-in|without signing in|\bpilot\b|digital twin|fictional|\bKelly\b|\bJohn\b|IT integration|enterprise system|One DSD/i);
    // The voluntary rule is about using the program; summaries of law keep their legal duties ("case managers must complete…").
    expect(text).not.toMatch(/(?:you|staff) (?:are required|must complete)|completion target/i);
    const slugs = existsSync(resourcesFile) ? new Set(records().filter(r => r.status === "published").map(r => r.slug)) : null;
    for (const link of internalLinks(markup)) {
      const target = link.split("#")[0].split("?")[0];
      if (target.startsWith("/r/")) { if (slugs) expect(slugs.has(decodeURIComponent(target.slice(3))), `${path} -> ${link}`).toBe(true); continue; }
      const knownPolicy = target.startsWith("/community-outreach/policies/") && getPolicies().some(p => `/community-outreach/policies/${p.id}` === target);
      expect(appAnswers(target) || FALLBACK_ADDRESSES.has(target) || knownPolicy, `${path} -> ${link}`).toBe(true);
    }
  });
});

describe("community outreach pages", () => {
  it("builds a page for each of the 42 organizations", () => {
    expect(organizationParams()).toHaveLength(42);
  });

  it("lists policies 12 at a time with a working filter, and opens their library records", async () => {
    const all = await html(Policies(none()));
    expect(all).toContain("Showing 1–12 of 282 policies.");
    expect((all.match(/href="\/r\//g) ?? []).length).toBeGreaterThanOrEqual(10);
    const statutes = await html(Policies({ searchParams: Promise.resolve({ kind: "statute" }) }));
    expect(statutes).toMatch(/of \d+ matching policies \(282 in all\)/);
  });

  it("shows the county agency directory and finds a county on a later page", async () => {
    const page = await html(CountyAgencies({ searchParams: Promise.resolve({ find: "county-27171" }) }));
    expect(page).toContain("All 87 counties");
    expect(page).toContain('id="county-27171"');
    expect(page).toContain("Counties that share one agency (5)");
  });

  it("draws a keyboard-reachable county map with a table alternative", async () => {
    const page = await html(CountyMapPage());
    expect((page.match(/<path[^>]*data-fips=/g) ?? []).length).toBe(87);
    expect((page.match(/<path[^>]*tabindex="0"[^>]*data-fips=/g) ?? []).length).toBe(1);
    expect(page).toMatch(/role="tab"[^>]*>Table</);
    expect(page).toContain("Use the arrow keys to move between counties");
    expect((page.match(/<tr/g) ?? []).length).toBeGreaterThanOrEqual(89);
  });

  it("names the case management working group neutrally on How the system connects", async () => {
    const page = await html(SystemConnects());
    expect(page).toContain("Case management working group (2026 to 2027)");
    expect((page.match(/Open in the library/g) ?? []).length).toBeGreaterThanOrEqual(39);
  });

  it("the HCBS Work Group page opens library records directly; only policy summaries not yet imported keep their old address", async () => {
    vi.stubEnv("PAC_UNIT", "dsd");
    const markup = await html(HbcsWorkGroup({ params: Promise.resolve({ id: "dsd" }) }));
    const outreach = internalLinks(markup).filter(link => link.startsWith("/community-outreach/"));
    const notImported = getPolicies().filter(p => !policyHref(p.id).startsWith("/r/")).map(p => `/community-outreach/policies/${p.id}`);
    for (const link of outreach) expect(appAnswers(link.split(/[?#]/)[0]) || notImported.includes(link), link).toBe(true);
    expect(internalLinks(markup).filter(link => link.startsWith("/courses/"))).toEqual([]);
    if (existsSync(resourcesFile)) {
      const slugs = new Set(records().filter(r => r.status === "published").map(r => r.slug));
      for (const link of internalLinks(markup).filter(l => l.startsWith("/r/"))) expect(slugs.has(link.slice(3).split(/[?#]/)[0]), link).toBe(true);
    }
    expect(namesWorkingGroup(markup.replace(/<[^>]+>/g, " "))).toBe(false);
  });
});
