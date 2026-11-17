import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
vi.mock("@/lib/auth", () => ({ currentOwner: async () => "Accessibility test reviewer" }));
vi.mock("@/lib/db", () => ({ databaseConfigured: () => true, sql: () => async () => [{ status: "published", count: 1 }] }));
vi.mock("@/app/manage/actions", () => ({ saveEdit: async () => {}, setStatus: async () => {}, signOut: async () => {} }));
vi.mock("@/lib/kb/resources", () => ({
  browse: async () => [{ id: "11111111-1111-1111-1111-111111111111", title: "A fictional resource for an interface check", kind: "course", tier: "foundational", updated_at: new Date("2026-11-16T00:00:00Z") }],
  getResourceById: async () => ({ id: "11111111-1111-1111-1111-111111111111", slug: "fixture", title: "A fictional resource for an interface check", kind: "course", status: "published", summary: "This is test content.", body: "A sample reading.", tier: "foundational", outcome_area_id: "communication", source_url: "https://example.com/source" }),
  outcomeAreas: async () => [{ id: "communication", title: "Communication" }], dependents: async () => [], recentEvents: async () => [],
}));
import ManagePage from "../app/manage/page";
import ManageResourcePage from "../app/manage/[id]/page";

function receipt(name: string, markup: string) {
  const destination=process.env.ACCESSIBILITY_RENDER_DIR;
  if (destination) { mkdirSync(destination,{recursive:true});writeFileSync(join(destination,name), '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Management interface fixture</title></head><body><main>'+markup+'</main></body></html>'); }
}
describe("management accessibility with mocked authorization and data", () => {
  it("labels edit fields and keeps action forms outside paragraphs", async () => {
    const html=renderToStaticMarkup(await ManageResourcePage({params:Promise.resolve({id:"11111111-1111-1111-1111-111111111111"}),searchParams:Promise.resolve({error:"A test recovery message."})}));
    for (const id of ["title","summary","body","tier","outcome","source_url","note"]) expect(html).toContain(`for="${id}"`);
    expect(html).toContain('role="alert"');
    expect(html).toContain('type="url"');
    expect(html).not.toMatch(/<p[^>]*>\s*<form/);
    receipt("management-edit-fixture.html",html);
  });
  it("provides table headers and a caption for management results", async () => {
    const html=renderToStaticMarkup(await ManagePage({searchParams:Promise.resolve({status:"published"})}));
    expect(html).toContain("<caption>Resources matching the selected status and title search</caption>");
    expect(html.match(/scope="col"/g)).toHaveLength(4);
    receipt("management-list-fixture.html",html);
  });
});
