import { existsSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NextSteps } from "@/components/next-steps";
import { NEXT_STEPS, nextStepFor } from "@/lib/support/next-steps";
import { communityTitle } from "@/lib/community-outreach/communities";
import { getOrganization, organizationsForCommunity } from "@/lib/community-outreach/organizations";
import policyData from "@/data/community-outreach/policies.json";
import rightPerson from "@/data/support/right-person.json";
import tribal from "@/data/reference-pages/support/directory/tribal-relations.json";

const html = (slug: string) => renderToStaticMarkup(createElement(NextSteps, { slug }));
const items = NEXT_STEPS.flatMap(step => step.items ?? []);
/** Everything a reader sees, without the source notes. */
const shown = NEXT_STEPS.flatMap(step => [
  step.heading, step.lead,
  ...(step.items ?? []).flatMap(item => [item.title, item.text]),
  ...(step.comparison ? [step.comparison.caption, step.comparison.note, ...step.comparison.rows.flatMap(row => [row.label, ...row.cells.map(cell => cell.text)])] : []),
]);

/** The Library import that npm run kb:build writes before the tests. */
const records = new Map<string, { source_url?: string | null }>();
const kb = "data/kb/resources.jsonl";
if (existsSync(kb)) for (const line of readFileSync(kb, "utf8").split("\n")) if (line) { const record = JSON.parse(line); records.set(record.slug, record); }

describe("the next step on pages that used to stop short", () => {
  it("covers the five questions staff could not finish", () => {
    expect(NEXT_STEPS.map(step => step.id)).toEqual(["interpreter", "somali-organizations", "waivers-cadi-dd", "tribal-relations", "accommodation"]);
    for (const slug of ["working-with-an-interpreter", "community-somali", "community-access-for-disability-inclusion-waiver-policy-summary", "developmental-disabilities-waiver-policy-summary", "community-tribal-nations", "dc-s83-requesting-a-reasonable-accommodation"]) {
      expect(html(slug), slug).toContain('id="next-step"');
    }
    expect(html("psychological-safety")).toBe("");
  });

  it("gives each page one next step, and names only pages in the Library", () => {
    const slugs = NEXT_STEPS.flatMap(step => step.slugs);
    expect(new Set(slugs).size).toBe(slugs.length);
    if (records.size) for (const slug of slugs) expect(records.has(slug), slug).toBe(true);
  });

  it("opens near the top of the resource page, before the reading", () => {
    const page = readFileSync("app/r/[slug]/page.tsx", "utf8");
    const at = page.indexOf("<NextSteps slug={resource.slug} />");
    expect(at).toBeGreaterThan(page.lastIndexOf("<PageBand title={resource.title}"));
    expect(at).toBeLessThan(page.lastIndexOf("<ResourceSources references={resourceReferences(resource)} />"));
  });

  it("links to pages this application serves and to https pages", () => {
    for (const { href } of items) {
      if (!href.startsWith("/")) { expect(href).toMatch(/^https:\/\//); continue; }
      const path = href.split("?")[0];
      const resource = /^\/r\/(.+)$/.exec(path)?.[1];
      if (resource) { if (records.size) expect(records.has(resource), href).toBe(true); continue; }
      expect(existsSync(`app${path}/page.tsx`) || existsSync(`data/reference-pages${path}.json`), href).toBe(true);
    }
    expect(communityTitle("somali")).toBeTruthy();
    expect(organizationsForCommunity("somali").length).toBeGreaterThan(0);
  });

  it("names areas of work exactly as Find the right person does", () => {
    const labels = rightPerson.areas.map(area => area.label);
    const quoted = items.filter(item => item.href === "/support/right-person").map(item => /“([^”]+)”/.exec(item.text)?.[1] ?? "");
    expect(quoted).toHaveLength(2);
    for (const label of quoted) expect(labels).toContain(label);
  });

  it("gives an organization's own contacts, and agrees with the organization directory", () => {
    const contacts = items.filter(item => item.phone || item.email);
    expect(contacts).toHaveLength(3);
    for (const { phone, email } of contacts) {
      if (phone) expect(phone).toMatch(/^\d{3}-\d{3}-\d{4}$/);
      if (email) expect(email).toMatch(/^info@/);
    }
    const network = contacts.find(item => item.title === "Somali Parents Autism Network");
    expect({ website: network?.href, phone: network?.phone, email: network?.email }).toEqual(getOrganization("somali-parents-autism-network")?.contact);
    const page = html("community-somali");
    expect(page).toContain('href="tel:+16128862731"');
    expect(page).toContain('href="mailto:info@csc-mn.org"');
  });

  it("uses official addresses the application already publishes for Tribal relations and accommodation", () => {
    const office = nextStepFor("community-tribal-nations")!.items!.find(item => item.href.startsWith("https://"));
    expect(JSON.stringify(tribal)).toContain(`"${office?.href}"`);
    const policy = nextStepFor("dc-s83-requesting-a-reasonable-accommodation")!.items!.find(item => item.href.startsWith("https://"));
    const course = records.get("dc-s83-requesting-a-reasonable-accommodation");
    if (course) expect(policy?.href).toBe(course.source_url);
  });
});

describe("CADI and DD side by side", () => {
  const { comparison } = nextStepFor("developmental-disabilities-waiver-policy-summary")!;

  it("takes every line from the published policy summary of its own waiver", () => {
    const text = comparison!.columns.map(column => {
      const policy = policyData.policies.find(entry => entry.id === column.policy)!;
      return [policy.summary, ...policy.requires].join("\n");
    });
    for (const row of comparison!.rows) {
      expect(row.cells, row.label).toHaveLength(2);
      row.cells.forEach((cell, column) => expect(text[column], cell.text).toContain(cell.from));
    }
  });

  it("is a labeled table with a link to both summaries", () => {
    const page = html("developmental-disabilities-waiver-policy-summary");
    expect(page).toContain("<caption>");
    expect(page.match(/scope="col"/g)).toHaveLength(2);
    expect(page.match(/scope="row"/g)).toHaveLength(comparison!.rows.length);
    for (const column of comparison!.columns) expect(page).toContain(`href="/r/${column.slug}"`);
  });
});

describe("how the next steps read", () => {
  it("speaks plainly: no commands, dates of checking or dashes", () => {
    for (const text of shown) {
      expect(text).not.toMatch(/\b(must|mandatory|compliance|last checked|last reviewed|verified|pilot)\b/i);
      expect(text).not.toMatch(/[–—]/);
    }
  });

  it("keeps the source notes out of the page", () => {
    for (const step of NEXT_STEPS) {
      const page = html(step.slugs[0]);
      expect(page).not.toContain("data/");
      for (const item of step.items ?? []) expect(page).not.toContain(item.source);
    }
  });
});
