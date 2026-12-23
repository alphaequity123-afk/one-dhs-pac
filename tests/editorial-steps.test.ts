/**
 * Review and approval dates are for the owner's quality page only (owner rule: nothing staff see may say when something
 * was reviewed). This runs the real migration and the real owner actions against an in-memory PostgreSQL, and reads the
 * application's source to show that no staff page, export, Ask answer, search result or public address can reach them.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";

const mocks = vi.hoisted(() => ({ owner: vi.fn(), query: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ currentOwner: mocks.owner }));
vi.mock("@/lib/db", () => ({ sql: () => mocks.query, databaseConfigured: () => true }));
vi.mock("@/lib/quality/service", () => ({ runQualityChecks: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error("REDIRECT " + decodeURIComponent(url)); } }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
import QualityPage from "../app/manage/quality/page";
import { askForReview, recordApproval, recordReview, takeBackStep } from "../app/manage/quality/actions";
import { daysBetween, editorialWaits, itemPage, middle, stepDate, type EditorialStep } from "../lib/quality/editorial-steps";

const MIGRATION = "0025_editorial_steps.sql";
const migration = readFileSync(join("supabase/migrations", MIGRATION), "utf8");
const statements = migration.replace(/--[^\n]*/g, "");

let db: PGlite;
/** The table's own queries run on the test database. Every other query on the page answers with no rows. */
async function answer(parts: TemplateStringsArray, ...values: unknown[]): Promise<unknown[]> {
  const text = parts.reduce((all, part, i) => all + part + (i < values.length ? `$${i + 1}` : ""), "");
  return text.includes("editorial_steps") ? (await db.query(text, values)).rows : [];
}
const form = (fields: Record<string, string>) => { const data = new FormData(); for (const [name, value] of Object.entries(fields)) data.set(name, value); return data; };
const rows = async () => (await db.query<{ id: string; title: string; page: string | null; reviewed_on: string | null; needed_changes: boolean | null; approved_on: string | null }>(
  "select id,title,page,reviewed_on::text as reviewed_on,needed_changes,approved_on::text as approved_on from editorial_steps order by title")).rows;
const page = async () => renderToStaticMarkup(await QualityPage({ searchParams: Promise.resolve({}) }));

beforeAll(async () => {
  db = new PGlite();
  await db.exec("create table resources(id uuid primary key default gen_random_uuid(),slug text unique,status text,published_at timestamptz)");
}, 30000);
afterAll(async () => { await db?.close(); });
beforeEach(() => {
  vi.clearAllMocks();
  mocks.owner.mockResolvedValue("Owner");
  mocks.query.mockImplementation(answer);
});

describe("review and approval on the owner's quality page", () => {
  it("shows the rest of the page, and saves nothing, when the table is not there yet", async () => {
    const html = await page();
    expect(html).toContain("This record is not set up in the database yet");
    expect(html).toContain("Improvement queue");
    expect(html).not.toContain("Record the request");
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(askForReview(form({ title: "A new course", page: "", date: "2026-12-01" }))).rejects.toThrow("The date was not saved");
    vi.restoreAllMocks();
  });

  it("adds one table and nothing else, safely more than once, with roles instead of names", async () => {
    await db.exec(migration);
    await db.exec(migration);
    expect(statements.split(";").map(s => s.trim()).filter(Boolean).map(s => s.split(/\s+/).slice(0, 7).join(" "))).toEqual([
      "create table if not exists editorial_steps (",
      "create unique index if not exists editorial_steps_title",
    ]);
    expect(statements).not.toMatch(/\b(?:alter|drop|delete|update|truncate|references|resources|trigger|function|view)\b/i);
    const columns = await db.query<{ column_name: string }>("select column_name from information_schema.columns where table_name='editorial_steps'");
    expect(columns.rows.map(row => row.column_name).sort()).toEqual(["approval_role", "approved_on", "asked_on", "id", "needed_changes", "page", "review_role", "reviewed_on", "title"]);
    await expect(db.query("insert into editorial_steps(title,asked_on,review_role) values('An item','2026-12-01','A person')")).rejects.toThrow();
    // GET /api/health/index tells anyone the newest migration's name, so the name says nothing about reviews.
    expect(MIGRATION).not.toMatch(/review|approv/i);
    expect(existsSync(join("supabase/migrations", MIGRATION))).toBe(true);
  });

  it("records review and approval as two separate dated steps and shows the middle waits", async () => {
    await db.query("insert into resources(slug,status,published_at) values('first-item','published','2026-12-10T18:00:00Z'),('second-item','draft','2026-12-10T18:00:00Z')");
    await expect(askForReview(form({ title: "First item", page: "https://app.example/r/first-item?ref=mail", date: "2026-12-01" }))).rejects.toThrow("The request for review is recorded.");
    await expect(askForReview(form({ title: "First item again", page: "/r/first-item", date: "2026-12-02" }))).rejects.toThrow("already has a record");
    await expect(askForReview(form({ title: "Second item", page: "/r/second-item", date: "2026-12-01" }))).rejects.toThrow("The request for review is recorded.");
    await expect(askForReview(form({ title: "Third item", page: "", date: "2026-12-03" }))).rejects.toThrow("The request for review is recorded.");
    await expect(askForReview(form({ title: "third ITEM", page: "", date: "2026-12-04" }))).rejects.toThrow("already has a record");
    const [first, second, third] = await rows();
    expect([first.page, second.page, third.page]).toEqual(["/r/first-item", "/r/second-item", null]);

    // Approval cannot be recorded by the review, or before it.
    await expect(recordApproval(form({ id: first.id, date: "2026-12-05" }))).rejects.toThrow("Nothing was changed.");
    await expect(recordReview(form({ id: first.id, date: "2026-11-30", changes: "no" }))).rejects.toThrow("Nothing was changed.");
    await expect(recordReview(form({ id: first.id, date: "2026-12-05", changes: "" }))).rejects.toThrow("whether the item needed changes");
    await expect(recordReview(form({ id: first.id, date: "2026-12-05", changes: "yes" }))).rejects.toThrow("Approval is a separate step.");
    expect((await rows())[0]).toMatchObject({ reviewed_on: "2026-12-05", needed_changes: true, approved_on: null });
    await expect(recordReview(form({ id: second.id, date: "2026-12-03", changes: "no" }))).rejects.toThrow("Approval is a separate step.");
    await expect(recordApproval(form({ id: first.id, date: "2026-12-04" }))).rejects.toThrow("Nothing was changed.");
    await expect(recordApproval(form({ id: first.id, date: "2026-12-15" }))).rejects.toThrow("The approval is recorded.");
    expect((await rows())[0]).toMatchObject({ reviewed_on: "2026-12-05", approved_on: "2026-12-15" });

    const html = await page();
    expect(html).toMatch(/From asking for review to the review<\/th><td>3 days<\/td><td>2 items<\/td><td>1 item<\/td>/);
    expect(html).toMatch(/From the review to approval<\/th><td>10 days<\/td><td>1 item<\/td><td>1 item<\/td>/);
    const section = (from: string, to: string) => html.slice(html.indexOf(from), html.indexOf(to));
    expect(section("Waiting for review</h3>", "Waiting for approval</h3>")).toContain("Third item");
    const forApproval = section("Waiting for approval</h3>", "Approved items (");
    expect(forApproval).toContain("Second item");
    expect(forApproval).not.toContain("First item");
    // The publication date comes from the library, and only for something that is published.
    expect(html).toContain("<td>2026-12-01</td><td>2026-12-05</td><td>Yes</td><td>2026-12-15</td><td>2026-12-10</td>");
    expect(forApproval).not.toContain("Already published");
    expect(html).toContain("does not stop anything from being published");
    for (const id of ["steps-title", "steps-page", "steps-asked", `reviewed-${third.id}`, `changes-${third.id}`, `approved-${second.id}`]) expect(html, id).toContain(`for="${id}"`);
  });

  it("takes back only the latest step, so the dates stay in order", async () => {
    const [first, , third] = await rows();
    await expect(takeBackStep(form({ id: first.id, step: "review" }))).rejects.toThrow("Nothing was changed.");
    await expect(takeBackStep(form({ id: first.id, step: "request" }))).rejects.toThrow("Nothing was changed.");
    await expect(takeBackStep(form({ id: first.id, step: "approval" }))).rejects.toThrow("The step was taken back.");
    await expect(takeBackStep(form({ id: first.id, step: "review" }))).rejects.toThrow("The step was taken back.");
    expect((await rows())[0]).toMatchObject({ reviewed_on: null, needed_changes: null, approved_on: null });
    await expect(takeBackStep(form({ id: third.id, step: "request" }))).rejects.toThrow("The step was taken back.");
    expect(await rows()).toHaveLength(2);
  });

  it("checks dates and addresses, and finds the middle wait", () => {
    expect(stepDate("2026-12-23", "2026-12-23")).toBe("2026-12-23");
    for (const wrong of ["2026-12-24", "2026-02-30", "0026-12-01", "12/01/2026", "", null]) expect(stepDate(wrong, "2026-12-23"), String(wrong)).toBeNull();
    expect(itemPage("https://app.example/learn?q=words#top")).toBe("/learn");
    for (const wrong of ["/manage/quality", "/journal", "javascript:alert(1)", "//elsewhere.example", "https://"]) expect(itemPage(wrong), wrong).toBeNull();
    expect(middle([])).toBeNull();
    expect(middle([9, 1, 4])).toBe(4);
    expect(middle([1, 2, 5, 30])).toBe(3.5);
    // Across the March clock change.
    expect(daysBetween("2026-03-07", "2026-03-09")).toBe(2);
    const step = (over: Partial<EditorialStep>): EditorialStep => ({ id: "x", title: "Item", page: null, asked_on: "2026-12-01", reviewed_on: null, needed_changes: null, approved_on: null, published_on: null, ...over });
    const waits = editorialWaits([step({}), step({ asked_on: "2026-11-01" })], "2026-12-11");
    expect(waits.forReview.map(item => item.waited)).toEqual([40, 10]);
    // Items still waiting are listed, not counted as finished.
    expect(waits.review).toEqual({ middle: null, items: 0 });
  });
});

describe("review and approval dates stay with the owner", () => {
  it("asks for the owner's sign-in before reading or changing anything", async () => {
    mocks.owner.mockResolvedValue(undefined);
    await expect(QualityPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("REDIRECT /manage/login");
    for (const action of [askForReview, recordReview, recordApproval, takeBackStep]) await expect(action(new FormData())).rejects.toThrow("REDIRECT /manage/login");
    expect(mocks.query).not.toHaveBeenCalled();
  });

  const OWNER_FILES = ["app/manage/quality/actions.ts", "app/manage/quality/editorial-steps-panel.tsx", "app/manage/quality/page.tsx", "lib/quality/editorial-steps.ts"];
  const CODE = /\.(?:ts|tsx|js|mjs|cjs|json)$/;
  const walk = (path: string): string[] => statSync(path).isDirectory() ? readdirSync(path).flatMap(name => walk(join(path, name))) : CODE.test(path) ? [path] : [];
  // Every folder that staff pages, exports (lib, app/api/downloads), Ask (lib/ask) and search (lib/search, app/api/search) are built from.
  const sources = ["app", "components", "lib", "browser", "scripts", "proxy.ts", "instrumentation.ts", "live-relay.cjs", "next.config.ts"].flatMap(walk).map(path => path.replaceAll("\\", "/"));
  const staff = sources.filter(path => !OWNER_FILES.includes(path));

  it("is read by the owner's quality page and nothing else", () => {
    for (const folder of ["app/api/search/", "app/api/downloads/", "app/api/ask/", "lib/ask/", "app/library/", "app/r/"]) expect(staff.some(path => path.startsWith(folder)), folder).toBe(true);
    expect(sources.filter(path => /editorial[_-]?steps|\b(?:asked_on|reviewed_on|needed_changes|approved_on)\b/i.test(readFileSync(path, "utf8"))).sort()).toEqual(OWNER_FILES);
    expect(staff.filter(path => !path.startsWith("app/manage/") && /["'][^"']*manage\/quality\/(?:actions|page|editorial)/.test(readFileSync(path, "utf8")))).toEqual([]);
  });

  it("puts no review or approval date label in anything staff see", () => {
    // A label followed by a value or a date: "Reviewed on {date}", ">Approved on<", "Approved on: 2026". Ordinary sentences are not labels.
    const label = /\b(?:asked for review|reviewed|approved) on(?=\s*[:<{"'`]|\s*\$\{|\s+\d|\s+(?:january|february|march|april|may|june|july|august|september|october|november|december)\b)/i;
    expect(label.test("<p>Reviewed on {date}</p>")).toBe(true);
    expect(label.test("Approved on 2026-12-01")).toBe(true);
    expect(label.test("The draft will be approved on Friday.")).toBe(false);
    expect(staff.filter(path => !path.startsWith("scripts/") && label.test(readFileSync(path, "utf8")))).toEqual([]);
  });
});
