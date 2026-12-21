import { renderToStaticMarkup } from "react-dom/server";
import { existsSync, readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ databaseConfigured: () => false, sql: () => { throw new Error("no database in tests"); } }));
import WorkingGroup, { metadata } from "@/app/equity-review/working-group-plan/page";
import { namesWorkingGroup, neutralWorkingGroupName } from "@/lib/kb/working-group-wording";

afterEach(() => vi.unstubAllEnvs());

/**
 * Owner rules: the statutory case management working group is never named by its formal name or acronym anywhere a
 * reader sees, the HCBS work is never called a pilot, HCBS pages name roles rather than staff, and no page says when
 * its sources were checked.
 */
const PLAIN_TEXT = [
  "data/hcbs-tools/hcbs-context.json",
  "data/hcbs-tools/hcbs-core.json",
  "app/areas/[id]/hbcs-work-group/page.tsx",
  "app/equity-review/working-group-plan/page.tsx",
  "lib/equity-review/working-group-plan.ts",
  "data/blocks/ref-outreach-directory.json",
];

describe("neutral wording for the case management working group", () => {
  it.each(["dsd", "dhs"] as const)("the working-group plan page on %s does not name the group or date a source check", async unit => {
    vi.stubEnv("PAC_UNIT", unit);
    for (const view of ["complete", undefined]) {
      const text = renderToStaticMarkup(await WorkingGroup({ searchParams: Promise.resolve({ view }) }));
      expect(namesWorkingGroup(text)).toBe(false);
      expect(text).not.toMatch(/Checked on|when checked|2026-11-05/i);
      expect(text).toMatch(/case management working group/);
    }
    expect(namesWorkingGroup(`${metadata.title} ${metadata.description}`)).toBe(false);
  });

  it.each(PLAIN_TEXT)("%s does not name the group", file => {
    expect(namesWorkingGroup(readFileSync(file, "utf8"))).toBe(false);
  });

  it("the HCBS tools data names roles, not staff, and carries no procurement detail or pilot framing", () => {
    const context = readFileSync("data/hcbs-tools/hcbs-context.json", "utf8");
    const data = JSON.parse(context) as { anchors: string[][]; rollout: string[][] };
    for (const [, lead] of data.anchors) expect(lead).toMatch(/lead|manager/i);
    expect(context).not.toMatch(/\$\d{1,3}(?:,\d{3})+\.\d{2}|298,435|PCG|technical proposal|vendor's|Launch Packet/);
    expect(JSON.stringify(data.rollout)).not.toMatch(/pilot|weeks? \d/i);
    expect(`${context}\n${readFileSync("data/hcbs-tools/hcbs-core.json", "utf8")}`).not.toMatch(/HCBS pilot|pilot of the (?:HCBS )?tools/i);
  });

  it("the Practice Companion's visible source titles do not name the group", () => {
    const catalog = JSON.parse(readFileSync("data/manual-companion/catalog.json", "utf8")) as { authoritySources?: Array<{ title: string }> };
    for (const source of catalog.authoritySources ?? []) expect(namesWorkingGroup(source.title)).toBe(false);
  });

  it("imported library records use neutral wording and keep web addresses intact", () => {
    expect(neutralWorkingGroupName("Department of Human Services and lead agencies: Waiver Case Management Advisory Working Group (2026 to 2027)"))
      .toBe("Department of Human Services and lead agencies: Case management working group (2026 to 2027)");
    expect(neutralWorkingGroupName("using the Waiver Case Management Advisory Working Group as the example"))
      .toBe("using the case management working group as the example");
    const address = "https://mn.gov/dhs/partners-and-providers/news-initiatives-reports-workgroups/long-term-services-and-supports/wcmawg/";
    expect(neutralWorkingGroupName(`Read ${address} before the WCMAWG meeting.`)).toBe(`Read ${address} before the case management working group meeting.`);
    expect(namesWorkingGroup("a case management working group")).toBe(false);
  });

  it("the built library has no record naming the group and no dated source check on the toolkit course", () => {
    if (!existsSync("data/kb/resources.jsonl")) return;
    const records = readFileSync("data/kb/resources.jsonl", "utf8").split("\n").filter(Boolean).map(line => JSON.parse(line) as { slug: string; title: string; summary: string; body: string });
    const named = records.filter(r => namesWorkingGroup(`${r.title}\n${r.summary}\n${r.body}`)).map(r => r.slug);
    expect(named).toEqual([]);
    const record = records.find(r => r.slug === "department-of-human-services-and-lead-agencies-waiver-case-management-advisory-w");
    expect(record?.title).toBe("Department of Human Services and lead agencies: Case management working group (2026 to 2027)");
    const toolkit = records.filter(r => r.slug === "dhs-equity-analysis-toolkit" || r.slug.startsWith("dhs-equity-analysis-toolkit--"));
    expect(toolkit.length).toBeGreaterThan(0);
    for (const r of toolkit) expect(r.body).not.toMatch(/when checked|checked on/i);
  });
});
